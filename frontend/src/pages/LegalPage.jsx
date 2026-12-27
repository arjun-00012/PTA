import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { buildWhatsAppChatUrl } from '../lib/api';

const BUSINESS_NAME = 'PTA Food Products (operating as PTA Pickles)';
const STORE_MAP_URL = 'https://share.google/HyE7sREaEwFWXmWwL';
const MANUFACTURING_MAP_URL = 'https://share.google/n9a2Rc6ee1n5XWOBQ';

const POLICIES = {
  about: {
    badge: 'About Us',
    title: 'About PTA Pickles',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Who We Are',
        body: `${BUSINESS_NAME} is a Calicut (Kozhikode), Kerala-based food brand with over 30 years of experience in traditional Kerala pickle preparation. Founded by Abdusamad PT, we craft and sell authentic, hygienic vegetarian packaged pickles in sealed jars.`,
      },
      {
        heading: 'Products & Pricing',
        body: 'We sell packaged traditional pickles including Mango, Lemon, Garlic, Dates, and Lemon Dates pickles directly to customers across India. All prices on our website are displayed transparently in Indian Rupees (INR), and each product clearly shows its available jar weights (such as 200g, 400g, 500g, and 1kg) along with a flat ₹60 shipping charge at checkout.',
      },
      {
        heading: 'Quality & Food Hygiene',
        body: 'Every batch is prepared using selected produce, roasted spices, and gingelly oil in our Calicut production facility and packed in sealed, leak-proof containers for nationwide delivery. Always store in a cool, dry place and use a clean, dry spoon.',
      },
    ],
  },
  contact: {
    badge: 'Contact Us',
    title: 'Contact & Grievance Support',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Registered Business & Contact Details',
        body: `Legal / Trading Name: ${BUSINESS_NAME}. Founder & Grievance Officer: Abdusamad PT. Location: Calicut (Kozhikode), Kerala, India. Phone / WhatsApp: +91 9747196573. Email: ptapickles@gmail.com.`,
      },
      {
        heading: 'Support Hours & Response Time',
        body: 'Our customer support team is available Monday to Saturday, 9:00 AM to 7:00 PM IST (excluding public holidays). We aim to respond to all phone, WhatsApp, and email inquiries within 24–48 business hours.',
      },
      {
        heading: 'Order, Payment & Refund Inquiries',
        body: 'For order cancellations, damaged/wrong item claims, shipping status, or payment/refund queries, please include your Order Number (e.g. PTA-XXXXXXXX) and Razorpay Payment ID when contacting us.',
      },
    ],
  },
  privacy: {
    badge: 'Privacy Policy',
    title: 'Privacy Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Business Identity & Scope',
        body: `This Privacy Policy explains how ${BUSINESS_NAME}, located in Calicut, Kerala, India, collects, uses, stores, and protects personal information when you browse or purchase products from our website.`,
      },
      {
        heading: '2. Information We Collect',
        body: 'We collect information you voluntarily provide when creating an account, saving a delivery address, or placing an order: full name, username, email address, phone number, shipping address, city, state, PIN code, and order history. We also use browser session storage to maintain your active login and shopping cart securely per tab.',
      },
      {
        heading: '3. Payment Information & Security',
        body: 'All online payments are processed exclusively through Razorpay, a PCI-DSS compliant payment gateway. We never collect, process, or store your debit/credit card numbers, CVV, expiry date, UPI PIN, or netbanking passwords on our servers. We only store Razorpay order IDs, payment IDs, signatures, and verification status for order reconciliation and refund support.',
      },
      {
        heading: '4. How We Use & Share Information',
        body: 'We use your information strictly to process and deliver orders, share order confirmations and shipping updates (via email, phone, or WhatsApp), handle refunds/support, and comply with applicable Indian laws. We share only necessary delivery details with courier partners and payment details with Razorpay. We never sell, rent, or trade your personal information to marketers or third parties.',
      },
      {
        heading: '5. Data Retention, Rights & Deletion',
        body: 'You may update your profile details and add, edit, or delete saved delivery addresses anytime from your Profile page. Transaction records are retained only as required for tax and accounting compliance under Indian law. To request correction or deletion of your account data, email ptapickles@gmail.com or call +91 9747196573.',
      },
      {
        heading: '6. Policy Updates & Grievance Contact',
        body: 'We may update this Privacy Policy periodically; changes take effect immediately upon posting here. Grievance Officer: Abdusamad PT, PTA Food Products, Calicut, Kerala — ptapickles@gmail.com | +91 9747196573.',
      },
    ],
  },
  refund: {
    badge: 'Cancellation & Refund',
    title: 'Cancellation & Refund Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Order Cancellation Policy',
        body: 'Customers may request cancellation of an order anytime before it is dispatched from our Calicut facility. To cancel, please call or WhatsApp +91 9747196573 or email ptapickles@gmail.com with your Order Number. Once dispatched with the courier, orders cannot be cancelled.',
      },
      {
        heading: '2. Returns Policy (Perishable Food Products)',
        body: 'Because pickles are consumable and perishable food items, opened, tampered, or delivered jars accepted in good condition are not eligible for return or exchange due to hygiene and food-safety regulations.',
      },
      {
        heading: '3. Damaged, Leaked, Missing, or Wrong Items',
        body: 'If you receive a damaged, leaked, expired, missing, or incorrect product, please contact us within 48 hours of delivery via WhatsApp (+91 9747196573) or email (ptapickles@gmail.com) along with clear photos or a short unboxing video and your Order Number. Upon verification, we will offer either a free replacement jar or a full refund for the affected item(s).',
      },
      {
        heading: '4. Failed or Duplicate Payment Deductions',
        body: 'If an amount is debited from your bank/UPI/card account for a failed or duplicate order, it is automatically reversed or refunded by Razorpay after verification.',
      },
      {
        heading: '5. Refund Processing Timeline',
        body: 'Approved refunds are initiated within 2–3 business days back to the original payment method used via Razorpay (no cash refunds for online orders). Depending on your bank or payment provider, funds typically reflect in your account within 5–7 business days from initiation.',
      },
    ],
  },
  shipping: {
    badge: 'Shipping & Delivery',
    title: 'Shipping & Delivery Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Serviceable Locations',
        body: 'PTA Pickles ships across India via reliable domestic courier partners from our facility in Calicut (Kozhikode), Kerala.',
      },
      {
        heading: '2. Order Processing & Dispatch Timeline',
        body: 'Confirmed and paid orders are freshly packed in sealed, leak-proof jars cushioned inside corrugated boxes and typically dispatched within 1–2 business days (excluding Sundays and public holidays).',
      },
      {
        heading: '3. Estimated Delivery Timeline',
        body: 'Within Kerala: typically 2–4 business days after dispatch. Rest of India: typically 4–7 business days after dispatch, depending on destination PIN code and courier serviceability. Occasional delays due to weather, strikes, or remote area conditions may occur.',
      },
      {
        heading: '4. Shipping Charges',
        body: 'A flat shipping charge of ₹60 (INR) applies to all orders across India. There are no hidden handling fees — the exact subtotal, ₹60 shipping fee, and final payable total are always shown clearly before you complete payment on Razorpay.',
      },
      {
        heading: '5. Tracking & Delivery Address Accuracy',
        body: 'Once your order ships, the courier name, tracking number, and tracking link (when available) are updated directly inside your account under Profile → Orders & Payments. Please ensure your shipping address, PIN code, and active phone number are accurate to avoid failed delivery attempts or return-to-origin charges.',
      },
    ],
  },
  terms: {
    badge: 'Terms & Conditions',
    title: 'Terms & Conditions',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Introduction & Acceptance',
        body: `This website is owned and operated by ${BUSINESS_NAME}, Calicut, Kerala, India. By accessing, browsing, registering an account, or purchasing any product on this website, you agree to be bound by these Terms & Conditions and all linked policies (Privacy Policy, Shipping & Delivery Policy, and Cancellation & Refund Policy).`,
      },
      {
        heading: '2. Products, Weights & Pricing',
        body: 'All prices are listed in Indian Rupees (INR). Product photography represents our genuine jars, and minor natural variations in color or spice texture may occur between handcrafted batches. Each product displays only its currently available jar weights (such as 200g, 400g, 500g, or 1kg), with the smallest available weight selected by default. A flat ₹60 shipping charge applies to every order.',
      },
      {
        heading: '3. Orders & Payment Verification',
        body: 'Placing an order constitutes an offer to purchase. An order is accepted and confirmed only after successful online payment verification through Razorpay. We reserve the right to cancel any order due to stock unavailability, pricing errors, or suspected fraudulent activity, in which case any captured amount will be refunded in full via Razorpay.',
      },
      {
        heading: '4. Account Responsibility & Prohibited Use',
        body: 'Customers are responsible for maintaining the confidentiality of their login credentials and providing accurate contact and delivery details. You agree not to misuse the site, attempt unauthorized access, transmit harmful code, or submit false orders.',
      },
      {
        heading: '5. Food Storage & Allergens',
        body: 'Ingredients for each pickle variety are clearly listed on its product page. Please review ingredients for allergies before consumption. Store jars in a cool, dry place away from direct sunlight and always use a clean, dry spoon.',
      },
      {
        heading: '6. Intellectual Property',
        body: 'All brand logos, "PTA Pickles" / "PTA Food Products" marks, product photography, descriptions, and website content are the property of PTA Food Products and may not be copied or reused without written permission.',
      },
      {
        heading: '7. Limitation of Liability',
        body: 'To the fullest extent permitted by Indian law, PTA Food Products shall not be liable for any indirect, incidental, or consequential damages arising from use of this website or courier delays beyond our reasonable control. Our total liability for any order shall not exceed the amount actually paid for that order.',
      },
      {
        heading: '8. Governing Law & Jurisdiction',
        body: 'These Terms & Conditions are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of the competent courts in Kozhikode (Calicut), Kerala, India.',
      },
      {
        heading: '9. Grievance & Contact Information',
        body: 'PTA Food Products (Abdusamad PT), Calicut, Kerala, India · Phone / WhatsApp: +91 9747196573 · Email: ptapickles@gmail.com · Support Hours: Mon–Sat, 9:00 AM – 7:00 PM IST.',
      },
    ],
  },
};

const POLICY_LINKS = [
  { key: 'about', label: 'About Us', to: '/about' },
  { key: 'contact', label: 'Contact Us', to: '/contact' },
  { key: 'privacy', label: 'Privacy Policy', to: '/privacy-policy' },
  { key: 'terms', label: 'Terms & Conditions', to: '/terms' },
  { key: 'refund', label: 'Cancellation & Refund', to: '/refund-policy' },
  { key: 'shipping', label: 'Shipping & Delivery', to: '/shipping-policy' },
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

        {/* Quick switcher tabs between all business & legal policies */}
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

        <article className="mt-5 overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-card">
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
              {BUSINESS_NAME} · Calicut, Kerala, India · Last updated {doc.updated}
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

            {type === 'contact' && (
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <a
                  href={STORE_MAP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#2E8B31]/25 bg-[#EDF7ED]/70 p-4 text-sm transition hover:border-[#2E8B31]"
                >
                  <div>
                    <div className="font-bold text-[#2E8B31]">Main Store Location</div>
                    <div className="mt-0.5 text-[#4B5563]">Calicut (Kozhikode), Kerala</div>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[#2E8B31]" />
                </a>
                <a
                  href={MANUFACTURING_MAP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#F4C400]/60 bg-[#FFF9DB]/70 p-4 text-sm transition hover:border-[#D4A900]"
                >
                  <div>
                    <div className="font-bold text-[#1F2937]">Manufacturing Unit (Not a Retail Shop)</div>
                    <div className="mt-0.5 text-[#4B5563]">Production &amp; packing facility</div>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[#D32027]" />
                </a>
              </div>
            )}

            <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-[#2E8B31]/25 bg-[#EDF7ED] p-5 text-sm text-[#1F2937]">
              <span className="font-bold text-[#2E8B31]">Customer Support:</span>
              <a
                href="tel:+919747196573"
                className="inline-flex items-center gap-1.5 font-semibold hover:text-[#D32027]"
              >
                <Phone className="h-4 w-4" />
                +91 9747196573
              </a>
              <a
                href={buildWhatsAppChatUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#1EBE5D] hover:underline"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
              <a
                href="mailto:ptapickles@gmail.com"
                className="inline-flex items-center gap-1.5 font-semibold hover:text-[#D32027]"
              >
                <Mail className="h-4 w-4" />
                ptapickles@gmail.com
              </a>
              <span className="inline-flex items-center gap-1.5 text-[#4B5563]">
                <Clock className="h-4 w-4" />
                Mon–Sat, 9 AM – 7 PM IST
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#4B5563]">
                <MapPin className="h-4 w-4" />
                Calicut, Kerala
              </span>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
