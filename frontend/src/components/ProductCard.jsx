import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, ShoppingBag, Star } from 'lucide-react';
import {
  buildWhatsAppProductEnquiryUrl,
  formatProductPrice,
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
  const defaultVariant =
    product.variants?.find((v) => v.is_default && v.is_active) || product.variants?.[0] || null;
  const weightBadge = defaultVariant?.label || product.weight || '250g';
  const variantCount = product.variants?.filter((v) => v.is_active).length || 0;
  const inStock = (defaultVariant?.stock ?? product.stock) > 0;
  const hasDiscount =
    defaultVariant?.compare_at_price &&
    Number(defaultVariant.compare_at_price) > Number(defaultVariant.price);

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
          {product.is_best_seller && (
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-pta-red px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
              <Star className="h-3 w-3 fill-pta-yellow text-pta-yellow" />
              Most Selling
            </span>
          )}
          {hasDiscount && !product.is_best_seller && (
            <span className="inline-flex w-fit rounded-full bg-pta-yellow px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-charcoal shadow-sm">
              Pure &amp; Tasty
            </span>
          )}
          <span className="inline-flex w-fit rounded-full border border-pta-green/25 bg-pta-green-light px-2.5 py-1 text-[13px] font-semibold text-pta-green">
            {weightBadge}
            {variantCount > 1 ? ` · +${variantCount - 1} sizes` : ''}
          </span>
        </div>

        {/* Indian Vegetarian mark */}
        <span
          title="100% Pure Vegetarian"
          className="veg-mark absolute bottom-3 right-3 z-10 shadow-sm"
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
        />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col border-t border-gray-100 p-5">
        <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#2E8B31]">
          {product.category_name || 'Pickles'}
        </span>

        <h3
          onClick={() => onQuickView?.(product)}
          className="mt-1.5 cursor-pointer font-display text-lg font-semibold leading-snug text-charcoal transition group-hover:text-pta-red"
        >
          {product.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-charcoal-muted">
          {product.short_description || product.description}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-base font-bold text-charcoal sm:text-lg">
                {formatProductPrice(product)}
              </div>
              {inStock ? (
                <div className="text-[13px] font-semibold text-pta-green">In Stock</div>
              ) : (
                <div className="text-[13px] font-semibold text-pta-red">Out of stock</div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <a
                href={buildWhatsAppProductEnquiryUrl(product, defaultVariant, 1)}
                target="_blank"
                rel="noreferrer"
                title={`WhatsApp enquiry for ${product.name}`}
                aria-label={`WhatsApp enquiry for ${product.name}`}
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
                      JSON.stringify({ product, variant: defaultVariant, quantity: 1 })
                    );
                    navigate('/login', {
                      state: {
                        from: '/checkout',
                        reason: 'Please login or register to buy PTA Pickles.',
                      },
                    });
                    return;
                  }
                  addItem(product, defaultVariant, 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-pta-red px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-pta-red-dark disabled:cursor-not-allowed disabled:opacity-45 sm:py-2.5"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
