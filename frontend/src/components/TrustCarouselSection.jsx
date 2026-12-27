import React from 'react';
import { Award, Flame, Lock, ShieldCheck, Sparkles, Truck } from 'lucide-react';

const MARQUEE_ITEMS = [
  { icon: ShieldCheck, label: 'Hygienically Prepared in Calicut' },
  { icon: Truck, label: 'All India Shipping · Flat ₹60 Delivery' },
  { icon: Award, label: '30+ Years Traditional Heritage' },
  { icon: Flame, label: 'Authentic Kerala Spices & Gingelly Oil' },
  { icon: Sparkles, label: '100% Pure Vegetarian · Pure & Tasty' },
  { icon: Lock, label: '256-Bit Encrypted Razorpay Checkout' },
];

export default function TrustCarouselSection() {
  // Duplicate the list once so translate3d(-50%) loops seamlessly with zero gap
  const trackItems = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];

  return (
    <section
      aria-label="PTA Pickles Trust Guarantees"
      className="pta-marquee-container relative overflow-hidden border-y-2 border-[#F4C400] bg-[#142D17] py-4 text-white shadow-sm sm:py-5"
    >
      {/* Subtle rich Kerala pickle photography background */}
      <img
        src="/images/story/03-cook.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
      />
      {/* Deep appetizing green-charcoal overlay for crisp contrast */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(16, 40, 20, 0.90) 0%, rgba(20, 48, 24, 0.80) 50%, rgba(16, 40, 20, 0.90) 100%)',
        }}
      />

      {/* Edge fade masks so scrolling items enter & exit smoothly */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 sm:w-20"
        style={{
          background: 'linear-gradient(to right, rgba(16, 40, 20, 0.95), transparent)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 sm:w-20"
        style={{
          background: 'linear-gradient(to left, rgba(16, 40, 20, 0.95), transparent)',
        }}
      />

      {/* Continuous infinite leftward moving track (pauses on mouse hover) */}
      <div className="pta-marquee-track relative z-[5] items-center">
        {trackItems.map(({ icon: Icon, label }, idx) => (
          <div key={`${label}-${idx}`} className="flex items-center whitespace-nowrap">
            <span className="inline-flex items-center gap-2.5 px-5 text-sm font-bold uppercase tracking-[0.14em] text-white sm:px-7 sm:text-[13px]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4C400] text-[#1F2937] shadow-sm">
                <Icon className="h-3.5 w-3.5" />
              </span>
              {label}
            </span>
            <span aria-hidden="true" className="text-sm text-[#F4C400]">
              ✦
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
