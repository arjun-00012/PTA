import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Layers, Minus, Plus, ShoppingBag, Star, X } from 'lucide-react';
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

export default function ProductDetailModal({ product, onClose }) {
  const { addItem } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const activeVariants = getSortedActiveVariants(product);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    setSelectedVariant(getDefaultVariant(product));
    setQuantity(1);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  const currentPrice = Number(selectedVariant?.price ?? product?.price ?? 0);
  const isEnquiryOnly = currentPrice <= 0;
  const isVeg = product?.is_veg !== false;
  const isCombo = Boolean(product?.is_combo || product?.combo_items?.length > 0);
  const comboItems = product?.combo_items || [];
  const compareAt = selectedVariant?.compare_at_price ?? product?.compare_at_price;
  const availableStock = selectedVariant?.stock ?? product?.stock ?? 0;
  const ingredientsList = (product?.ingredients || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={product.name}
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 grid max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-3xl bg-parchment shadow-2xl md:grid-cols-2"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product modal"
              className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-teak shadow-sm ring-1 ring-black/10 transition hover:bg-pta-red hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Jar photo */}
            <div className="relative flex items-center justify-center bg-gradient-to-b from-white to-sand/60 p-8 sm:p-10">
              {product.is_best_seller && (
                <span className="absolute left-5 top-5 inline-flex items-center gap-1 rounded-full bg-pta-red px-3 py-1 text-[13px] font-bold uppercase tracking-wider text-white">
                  <Star className="h-3 w-3 fill-pta-yellow text-pta-yellow" />
                  Most Selling
                </span>
              )}
              <span
                title={isVeg ? '100% Pure Vegetarian' : 'Non-Vegetarian'}
                className={`${isVeg ? 'veg-mark' : 'nonveg-mark'} absolute bottom-5 right-5`}
              />
              <img
                src={resolveMediaUrl(product.image_url)}
                alt={product.name}
                decoding="async"
                className="max-h-72 w-full object-contain drop-shadow-xl sm:max-h-96"
              />
            </div>

            {/* Details */}
            <div className="nice-scroll flex max-h-[58vh] flex-col overflow-y-auto bg-white p-6 sm:p-8 md:max-h-[92vh]">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-pta-green-light px-2.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.14em] text-pta-green">
                  {product.category_name || 'Pickles'}
                </span>
                <span className="rounded-full bg-pta-yellow px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-charcoal">
                  Pure &amp; Tasty
                </span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-semibold text-teak sm:text-3xl">
                {product.name}
              </h2>

              <div className="mt-3 flex items-baseline gap-3">
                <span className={`text-2xl font-bold ${isEnquiryOnly ? 'text-[#1D3557]' : 'text-pta-red'}`}>
                  {isEnquiryOnly ? 'Price on Enquiry' : formatINR(currentPrice)}
                </span>
                {!isEnquiryOnly && compareAt && Number(compareAt) > currentPrice && (
                  <span className="text-sm text-teak-muted line-through">
                    {formatINR(compareAt)}
                  </span>
                )}
                <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-pta-green">
                  <Check className="h-3.5 w-3.5" />
                  {availableStock > 0 ? `${availableStock} in stock` : 'Out of stock'}
                </span>
              </div>

              <p className="mt-4 text-base leading-relaxed text-teak-muted">
                {product.description || product.short_description}
              </p>

              {/* Included Combo Items */}
              {isCombo && comboItems.length > 0 && (
                <div className="mt-5 rounded-2xl border border-[#F4C400]/60 bg-[#FFF9DB]/55 p-4">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#1D3557]">
                    <Layers className="h-4 w-4 text-[#D32027]" />
                    Includes {comboItems.length} Jars in This Combo
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {comboItems.map((ci) => (
                      <div
                        key={ci.id || ci.product_id}
                        className="flex items-center gap-2.5 rounded-xl bg-white p-2 shadow-sm ring-1 ring-black/5"
                      >
                        <img
                          src={resolveMediaUrl(ci.image_url)}
                          alt={ci.name}
                          className="h-10 w-10 shrink-0 rounded-lg bg-[#FAFAF7] object-contain p-0.5"
                          loading="lazy"
                          decoding="async"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-[#1F2937]">
                            {ci.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-[#4B5563]">
                            <span
                              className={ci.is_veg === false ? 'nonveg-mark !h-3 !w-3' : 'veg-mark !h-3 !w-3'}
                            />
                            {selectedVariant?.label || product.weight} jar
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Variants */}
              {activeVariants.length > 0 && (
                <div className="mt-6">
                  <div className="text-sm font-semibold uppercase tracking-[0.14em] text-teak">
                    {isCombo ? 'Select Weight for Each Jar' : 'Select Jar Weight'}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {activeVariants.map((v) => {
                      const active = selectedVariant?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariant(v)}
                          className={`rounded-2xl border px-4 py-2.5 text-left text-sm transition ${
                            active
                              ? 'border-pta-red bg-pta-red-light text-pta-red shadow-sm'
                              : 'border-teak/15 bg-white text-teak hover:border-pta-green'
                          }`}
                        >
                          <div className="font-bold">{v.label}</div>
                          <div className="mt-0.5 font-medium opacity-80">{formatINR(v.price)}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Ingredients */}
              {ingredientsList.length > 0 && (
                <div className="mt-6">
                  <div className="text-sm font-semibold uppercase tracking-[0.14em] text-teak">
                    Authentic Ingredients
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ingredientsList.map((ing) => (
                      <span
                        key={ing}
                        className="rounded-full border border-teak/10 bg-white px-2.5 py-1 text-[13px] font-medium text-teak-muted"
                      >
                        {ing}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity + Add (or Enquiry Only CTA) */}
              {isEnquiryOnly ? (
                <div className="mt-7 space-y-2.5">
                  <p className="rounded-xl bg-[#FFF9DB] px-3.5 py-2.5 text-sm font-medium text-[#1F2937]">
                    Rates for this variety are shared directly on WhatsApp. Tap below to get today&apos;s price and availability.
                  </p>
                  <a
                    href={buildWhatsAppProductEnquiryUrl(product, selectedVariant, 1)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#1EBE5D]"
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                    WhatsApp Enquiry for Price
                  </a>
                </div>
              ) : (
                <>
                  <div className="mt-7 flex items-center gap-3 pt-2">
                    <div className="inline-flex items-center rounded-full border border-teak/15 bg-white p-1">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-teak hover:bg-sand"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-bold">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-teak hover:bg-sand"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={availableStock <= 0}
                      onClick={() => {
                        if (!isAuthenticated) {
                          sessionStorage.setItem(
                            PENDING_CART_KEY,
                            JSON.stringify({ product, variant: selectedVariant, quantity })
                          );
                          onClose();
                          navigate('/login', {
                            state: {
                              from: '/checkout',
                              reason: 'Please login or register to buy PTA Pickles.',
                            },
                          });
                          return;
                        }
                        addItem(product, selectedVariant, quantity);
                        onClose();
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-pta-red px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-pta-red-dark disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      Add to Cart · {formatINR(currentPrice * quantity)}
                    </button>
                  </div>

                  <a
                    href={buildWhatsAppProductEnquiryUrl(product, selectedVariant, quantity)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1EBE5D]"
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                    WhatsApp Enquiry ({selectedVariant?.label || product.weight})
                  </a>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
