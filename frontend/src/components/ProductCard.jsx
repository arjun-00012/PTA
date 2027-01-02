import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Layers, ShoppingBag, Star } from 'lucide-react';
import {
  buildWhatsAppProductEnquiryUrl,
  formatINR,
  getDefaultVariant,
  getSortedActiveVariants,
  resolveMediaUrl,
} from '../lib/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { PENDING_CART_KEY } from '../pages/LoginPage';
import { WhatsAppIcon } from './FloatingWhatsAppButton';

export default function ProductCard({ product, onQuickView, index = 0 }) {
  const { addItem } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const activeVariants = getSortedActiveVariants(product);
  const initialDefault = getDefaultVariant(product);
  const [selectedVariantId, setSelectedVariantId] = useState(initialDefault?.id ?? null);

  useEffect(() => {
    setSelectedVariantId(getDefaultVariant(product)?.id ?? null);
  }, [product?.id]);

  const selectedVariant =
    activeVariants.find((v) => v.id === selectedVariantId) || initialDefault || null;

  const displayPrice = Number(selectedVariant?.price ?? product.price ?? 0);
  const isEnquiryOnly = displayPrice <= 0;
  const compareAt = Number(selectedVariant?.compare_at_price ?? product.compare_at_price ?? 0);
  const hasDiscount = compareAt > displayPrice && displayPrice > 0;
  const activeWeightLabel = selectedVariant?.label || product.weight || '280g';
  const inStock = (selectedVariant?.stock ?? product.stock) > 0;
  const isVeg = product.is_veg !== false;
  const isCombo = Boolean(product.is_combo || product.combo_items?.length > 0);
  const comboCount = product.combo_items?.length || product.combo_item_count || 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.06, 0.24) }}
      className="group flex flex-col overflow-hidden rounded-3xl border-2 border-gray-100 bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:border-[#F4C400] hover:shadow-jar"
    >
      {/* Clean white/warm studio image backdrop */}
      <div
        onClick={() => onQuickView?.(product)}
        className="relative aspect-square cursor-pointer overflow-hidden bg-gradient-to-b from-white to-warm p-5"
      >
        <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5">
          {product.slug === 'test-product-1rs' && (
            <span className="inline-flex w-fit items-center rounded-full bg-[#1D3557] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
              Admin Only · Test
            </span>
          )}
          {isCombo && (
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#1D3557] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#F4C400] shadow-sm">
              <Layers className="h-3 w-3" />
              Combo{comboCount > 0 ? ` · Pack of ${comboCount}` : ''}
            </span>
          )}
          {product.is_best_seller && (
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-pta-red px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
              <Star className="h-3 w-3 fill-pta-yellow text-pta-yellow" />
              Most Selling
            </span>
          )}
          {hasDiscount && (
            <span className="inline-flex w-fit rounded-full bg-pta-yellow px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-charcoal shadow-sm">
              {Math.round(((compareAt - displayPrice) / compareAt) * 100)}% Off
            </span>
          )}
        </div>

        {/* Indian Veg / Non-Veg mark */}
        <span
          title={isVeg ? '100% Pure Vegetarian' : 'Non-Vegetarian'}
          className={`${isVeg ? 'veg-mark' : 'nonveg-mark'} absolute bottom-3 right-3 z-10 shadow-sm`}
        />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickView?.(product);
          }}
          aria-label={`Quick view ${product.name}`}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white/95 text-charcoal opacity-0 shadow-sm transition group-hover:opacity-100 hover:border-pta-green hover:bg-pta-green hover:text-white"
        >
          <Eye className="h-4 w-4" />
        </button>

        <img
          src={resolveMediaUrl(product.image_url)}
          alt={product.name}
          className="h-full w-full object-contain transition duration-500 group-hover:scale-105"
          loading="lazy"
          decoding="async"
        />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col border-t border-gray-100 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#2E8B31]">
            {product.category_name || 'Pickles'}
          </span>
          {inStock ? (
            <span className="text-xs font-bold text-[#2E8B31]">● In Stock</span>
          ) : (
            <span className="text-xs font-bold text-[#D32027]">● Out of stock</span>
          )}
        </div>

        <h3
          onClick={() => onQuickView?.(product)}
          className="mt-1 cursor-pointer font-display text-lg font-semibold leading-snug text-charcoal transition group-hover:text-pta-red"
        >
          {product.name}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-charcoal-muted">
          {product.short_description || product.description}
        </p>

        {isCombo && product.combo_items?.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {product.combo_items.map((ci) => (
              <span
                key={`${product.id}-ci-${ci.id || ci.product_id}`}
                className="inline-flex items-center rounded-full border border-[#F4C400]/60 bg-[#FFF9DB] px-2 py-0.5 text-[11px] font-semibold text-[#1F2937]"
              >
                {ci.name.replace(/\s+Pickle$/i, '')}
              </span>
            ))}
          </div>
        )}

        {/* Interactive Weight / Size Selector (only priced sizes appear; smallest default) */}
        {activeVariants.length > 0 ? (
          <div className="mt-4">
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
              {isCombo ? 'Each Jar Weight' : 'Select Weight'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeVariants.map((variant) => {
                const isSelected = selectedVariant?.id === variant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedVariantId(variant.id);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition duration-200 sm:text-[13px] ${
                      isSelected
                        ? 'border-[#2E8B31] bg-[#2E8B31] text-white shadow-sm ring-2 ring-[#2E8B31]/20'
                        : 'border-gray-200 bg-[#FAFAF7] text-[#1F2937] hover:border-[#F4C400] hover:bg-[#FFF9DB]'
                    }`}
                  >
                    {variant.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <span className="inline-flex rounded-xl border border-[#2E8B31]/25 bg-[#EDF7ED] px-3 py-1 text-xs font-bold text-[#2E8B31]">
              {activeWeightLabel}
            </span>
          </div>
        )}

        {/* Dynamic Price + Actions */}
        <div className="mt-auto pt-4">
          {isEnquiryOnly ? (
            <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-4">
              <div>
                <div className="text-sm font-extrabold text-[#1D3557]">Price on Enquiry</div>
                <div className="text-xs font-medium text-[#4B5563]">Ask rate via WhatsApp</div>
              </div>
              <a
                href={buildWhatsAppProductEnquiryUrl(product, selectedVariant, 1)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#1EBE5D]"
              >
                <WhatsAppIcon className="h-4 w-4" />
                Enquire
              </a>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-4">
              <div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${product.id}-${selectedVariant?.id || 'base'}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="flex items-baseline gap-2"
                  >
                    <span className="text-xl font-extrabold text-[#1F2937]">
                      {formatINR(displayPrice)}
                    </span>
                    {hasDiscount && (
                      <span className="text-xs font-medium text-[#4B5563] line-through">
                        {formatINR(compareAt)}
                      </span>
                    )}
                  </motion.div>
                </AnimatePresence>
                <div className="text-xs font-medium text-[#4B5563]">
                  {isCombo && comboCount > 0 ? `${comboCount} × ${activeWeightLabel} pack` : `${activeWeightLabel} jar`}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={buildWhatsAppProductEnquiryUrl(product, selectedVariant, 1)}
                  target="_blank"
                  rel="noreferrer"
                  title={`WhatsApp enquiry for ${product.name} (${activeWeightLabel})`}
                  aria-label={`WhatsApp enquiry for ${product.name} (${activeWeightLabel})`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm transition hover:bg-[#1EBE5D]"
                >
                  <WhatsAppIcon className="h-5 w-5" />
                </a>

                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => {
                    if (!isAuthenticated) {
                      sessionStorage.setItem(
                        PENDING_CART_KEY,
                        JSON.stringify({ product, variant: selectedVariant, quantity: 1 })
                      );
                      navigate('/login', {
                        state: {
                          from: '/checkout',
                          reason: 'Please login or register to buy PTA Pickles.',
                        },
                      });
                      return;
                    }
                    addItem(product, selectedVariant, 1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-pta-red px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-pta-red-dark disabled:cursor-not-allowed disabled:opacity-45 sm:py-2.5"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}
