import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD, formatINR, resolveMediaUrl } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function CartDrawer() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const {
    items,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
    subtotal,
    shippingFee,
    total,
    remainingForFreeShipping,
  } = useCart();

  const shippingPct = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.aside
            role="dialog"
            aria-label="Shopping cart"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-parchment shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-teak/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-pta-red" />
                <h2 className="font-display text-xl font-semibold text-teak">Your Basket</h2>
              </div>
              <button
                type="button"
                onClick={closeCart}
                aria-label="Close cart"
                className="flex h-9 w-9 items-center justify-center rounded-full text-teak hover:bg-sand"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Free shipping banner */}
            <div className="border-b border-pta-green/15 bg-pta-green-light px-5 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-pta-green-dark">
                <Truck className="h-4 w-4 shrink-0" />
                {remainingForFreeShipping > 0 ? (
                  <span>
                    Add <strong>{formatINR(remainingForFreeShipping)}</strong> more for free shipping across India.
                  </span>
                ) : (
                  <span className="font-semibold">You unlocked FREE shipping across India!</span>
                )}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/80">
                <div
                  className="h-full rounded-full bg-pta-green transition-all duration-300"
                  style={{ width: `${shippingPct}%` }}
                />
              </div>
            </div>

            {/* Items */}
            <div className="nice-scroll flex-1 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-sand text-teak-muted">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-teak">
                    Your pickle basket is empty
                  </h3>
                  <p className="mt-1 max-w-xs text-sm text-teak-muted">
                    Explore handcrafted Mango, Lemon, Garlic, and Dates pickles from Calicut.
                  </p>
                  <Link
                    to="/products"
                    onClick={closeCart}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-pta-green px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-pta-green-dark"
                  >
                    Browse Products
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li
                      key={item.key}
                      className="flex gap-3.5 rounded-2xl border border-teak/10 bg-white p-3 shadow-sm"
                    >
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-sand/50 p-1.5">
                        <img
                          src={resolveMediaUrl(item.image_url)}
                          alt={item.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="flex flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-display text-sm font-semibold text-teak">
                              {item.name}
                            </h4>
                            <span className="text-sm font-medium text-pta-green">{item.weight}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.key)}
                            aria-label={`Remove ${item.name}`}
                            className="text-teak-muted/70 transition hover:text-pta-red"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="inline-flex items-center rounded-full border border-teak/15 bg-parchment px-1 py-0.5">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-sm font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-teak">
                            {formatINR(item.unit_price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer totals */}
            {items.length > 0 && (
              <div className="border-t border-teak/10 bg-white px-5 py-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-teak-muted">
                    <span>Subtotal</span>
                    <span className="font-medium text-teak">{formatINR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-teak-muted">
                    <span>Shipping</span>
                    <span className="font-medium text-pta-green">
                      {shippingFee === 0 ? 'FREE' : formatINR(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-teak/10 pt-2 text-base font-bold text-teak">
                    <span>Total</span>
                    <span>{formatINR(total)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    closeCart();
                    if (!isAuthenticated) {
                      navigate('/login', {
                        state: {
                          from: '/checkout',
                          reason: 'Please login or register to complete your order.',
                        },
                      });
                    } else {
                      navigate('/checkout');
                    }
                  }}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-pta-red px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-pta-red-dark"
                >
                  Proceed to Razorpay Checkout
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
