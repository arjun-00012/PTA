import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, ShieldCheck } from 'lucide-react';

const POLICIES = {
  privacy: {
    badge: 'Privacy Policy',
    title: 'Privacy Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'When you register an account, save a delivery address, or place an order on PTA Pickles, we collect your name, email address, phone number, and shipping address so we can process and deliver your order.',
      },
      {
        heading: '2. Payment Security',
        body: 'All online payments are processed securely through Razorpay. We never store your card number, CVV, UPI PIN, or netbanking credentials on our servers. We only retain Razorpay order/payment IDs and verification status.',
      },
      {
        heading: '3. How We Use Your Information',
        body: 'We use your information strictly to fulfill orders, share shipping/tracking updates, provide customer support via phone/email/WhatsApp, and maintain your saved address book and order history. We do not sell your personal data to third parties.',
      },
      {
        heading: '4. Data Removal & Contact',
        body: 'You may edit or delete your saved addresses anytime inside your Profile page. To request deletion of your account data, email us at ptapickles@gmail.com or call +91 9747196573.',
      },
    ],
  },
  refund: {
    badge: 'Refund & Cancellation',
    title: 'Refund & Cancellation Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Order Cancellation',
        body: 'You may request an order cancellation before your pickle jars are dispatched from our Calicut facility. Call or WhatsApp +91 9747196573 with your order number for immediate assistance.',
      },
      {
        heading: '2. Food Hygiene & Returns',
        body: 'Because pickles are perishable food products, opened or delivered jars cannot be returned once accepted in good condition.',
      },
      {
        heading: '3. Damaged or Wrong Items',
        body: 'If your jar arrives damaged, leaked, or incorrect, share clear photos/unboxing video on WhatsApp (+91 9747196573) or email (ptapickles@gmail.com) within 48 hours of delivery. We will promptly send a free replacement or initiate a full refund.',
      },
      {
        heading: '4. Refund Timeline',
        body: 'Approved refunds are initiated back to your original payment method via Razorpay within 2–3 business days. Banks typically reflect the credited amount within 5–7 business days.',
      },
    ],
  },
  shipping: {
    badge: 'Shipping Policy',
    title: 'Shipping & Delivery Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Dispatch Timeline',
        body: 'All orders are packed fresh in leak-proof containers inside cushioned corrugated boxes from Calicut, Kerala and usually dispatched within 1–2 business days after payment confirmation.',
      },
      {
        heading: '2. Delivery Coverage & Duration',
        body: 'We ship across India. Delivery within Kerala generally takes 2–4 business days; other Indian states take 4–7 business days depending on courier serviceability.',
      },
      {
        heading: '3. Shipping Charges',
        body: 'A flat shipping charge of ₹60 applies to all orders across India, displayed clearly before payment at checkout.',
      },
      {
        heading: '4. Tracking Your Order',
        body: 'Once dispatched, courier name and tracking number are added directly to your order under Profile → Orders & Payments.',
      },
    ],
  },
  terms: {
    badge: 'Terms & Conditions',
    title: 'Terms & Conditions',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. General',
        body: 'By accessing and placing an order on PTA Pickles (PTA Food Products, Calicut, Kerala), you agree to these terms, our Privacy Policy, Shipping Policy, and Refund & Cancellation Policy.',
      },
      {
        heading: '2. Pricing, Weights & Availability',
        body: 'All prices are listed in Indian Rupees (INR). Each product displays only its currently available jar weights (such as 200g, 400g, 500g, or 1kg), with the smallest available weight selected by default. Flat shipping of ₹60 applies at checkout. We reserve the right to update rates, weights, stock, or offers without prior notice. Orders are confirmed only upon successful payment verification via Razorpay.',
      },
      {
        heading: '3. Product Storage & Allergens',
        body: 'Ingredients are listed on each product page. Store pickles in a cool, dry place and always use a clean, dry spoon to maintain freshness and shelf life.',
      },
      {
        heading: '4. Contact & Governing Law',
        body: 'These terms are governed by the laws of India under the jurisdiction of Kozhikode (Calicut), Kerala. For any queries, reach PTA Food Products at ptapickles@gmail.com or +91 9747196573.',
      },
    ],
  },
};

const POLICY_LINKS = [
  { key: 'privacy', label: 'Privacy Policy', to: '/privacy-policy' },
  { key: 'refund', label: 'Refund & Cancellation', to: '/refund-policy' },
  { key: 'shipping', label: 'Shipping Policy', to: '/shipping-policy' },
  { key: 'terms', label: 'Terms & Conditions', to: '/terms' },
];

export default function LegalPage({ type = 'privacy' }) {
  const doc = POLICIES[type] || POLICIES.privacy;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.title = `${doc.title} — PTA Pickles`;
    return () => {
      document.title = 'PTA Pickles — Authentic Kerala Pickles from Calicut';
    };
  }, [doc.title]);

  return (
    <div className="min-h-screen bg-[#FAFAF7] pb-20 pt-24 sm:pt-28">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4B5563] hover:text-[#D32027]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        {/* Quick switcher tabs between all legal policies */}
        <div className="mt-4 flex flex-wrap gap-2">
          {POLICY_LINKS.map((item) => {
            const active = item.key === type;
            return (
              <Link
                key={item.key}
                to={item.to}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-[#2E8B31] text-white shadow-sm'
                    : 'border border-gray-200 bg-white text-[#4B5563] hover:border-[#F4C400] hover:text-[#1F2937]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <article className="mt-4 overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-card">
          <div className="flex h-1.5 w-full">
            <div className="flex-1 bg-[#D32027]" />
            <div className="w-24 bg-[#F4C400]" />
            <div className="flex-1 bg-[#2E8B31]" />
          </div>

          <div className="p-6 sm:p-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4C400] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1F2937]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {doc.badge}
            </span>
            <h1 className="mt-3 font-display text-3xl font-semibold text-[#1F2937] sm:text-4xl">
              {doc.title}
            </h1>
            <p className="mt-1 text-sm text-[#4B5563]">
              PTA Food Products (Calicut, Kerala) · Last updated {doc.updated}
            </p>

            <div className="mt-8 space-y-6">
              {doc.sections.map((section) => (
                <section key={section.heading}>
                  <h2 className="font-display text-xl font-semibold text-[#1D3557]">
                    {section.heading}
                  </h2>
                  <p className="mt-2 text-base leading-relaxed text-[#4B5563]">{section.body}</p>
                </section>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4 rounded-2xl border border-[#2E8B31]/25 bg-[#EDF7ED] p-5 text-sm text-[#1F2937]">
              <span className="font-bold text-[#2E8B31]">Need Help?</span>
              <a href="tel:+919747196573" className="inline-flex items-center gap-1.5 font-semibold hover:text-[#D32027]">
                <Phone className="h-4 w-4" />
                +91 9747196573
              </a>
              <a href="mailto:ptapickles@gmail.com" className="inline-flex items-center gap-1.5 font-semibold hover:text-[#D32027]">
                <Mail className="h-4 w-4" />
                ptapickles@gmail.com
              </a>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
