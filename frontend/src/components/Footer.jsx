import React from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  Factory,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { buildWhatsAppChatUrl } from '../lib/api';

const STORE_MAP_URL = 'https://share.google/HyE7sREaEwFWXmWwL';
const MANUFACTURING_MAP_URL = 'https://share.google/n9a2Rc6ee1n5XWOBQ';

function MapCard({ href, badge, title, subtitle, icon: Icon, pinColor }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-[#142843] p-4 transition duration-300 hover:-translate-y-0.5 hover:border-[#F4C400]"
    >
      <svg
        viewBox="0 0 320 120"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20 transition duration-500 group-hover:opacity-30"
      >
        <path
          d="M0 28 H320 M0 68 H320 M0 98 H320 M52 0 V120 M140 0 V120 M230 0 V120 M285 0 V120"
          stroke="#93C5FD"
          strokeWidth="1.5"
          fill="none"
        />
        <path d="M0 84 Q110 42 195 62 T320 20" stroke="#F4C400" strokeWidth="3" fill="none" />
        <circle cx="195" cy="62" r="22" fill="#2E8B31" fillOpacity="0.35" />
      </svg>

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md"
            style={{ backgroundColor: pinColor }}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <span className="inline-flex rounded-full bg-[#F4C400] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-[#1F2937]">
              {badge}
            </span>
            <h4 className="mt-1.5 font-display text-base font-semibold text-white">{title}</h4>
            <p className="mt-0.5 text-sm text-slate-200/80">{subtitle}</p>
          </div>
        </div>
        <ExternalLink className="h-4 w-4 shrink-0 text-[#F4C400] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>

      <div className="relative z-10 mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[13px] font-bold text-[#F4C400] backdrop-blur-sm transition group-hover:bg-[#F4C400] group-hover:text-[#1F2937]">
        <MapPin className="h-3.5 w-3.5" />
        Open in Google Maps
      </div>
    </a>
  );
}

export default function Footer() {
  const { isAdmin } = useAuth();

  return (
    <footer id="footer" className="bg-[#1D3557] text-white/90">
      {/* Brand tri-color top framing bar */}
      <div className="flex h-2 w-full">
        <div className="flex-1 bg-[#D32027]" />
        <div className="w-32 bg-[#F4C400]" />
        <div className="flex-1 bg-[#2E8B31]" />
      </div>

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand & Legal Entity */}
          <div className="sm:col-span-2">
            <div className="flex items-center gap-3">
              <div className="h-14 w-14 overflow-hidden rounded-2xl border-2 border-[#7CB342] bg-white p-1">
                <img
                  src="/images/pta-logo.webp"
                  alt="PTA Pickles"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-white">PTA Pickles</div>
                <div className="text-sm font-bold uppercase tracking-[0.14em] text-[#F4C400]">
                  PTA Food Products · Calicut
                </div>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200/85">
              Trusted Kerala pickle brand from Calicut with over 30 years of traditional
              pickle-making experience. Founded by Abdusamad PT. All prices listed in{' '}
              <strong>INR (₹)</strong> with a flat ₹60 shipping charge across India.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#7CB342]/40 bg-[#2E8B31]/25 px-3.5 py-1.5 text-sm font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-[#F4C400]" />
                100% Pure Vegetarian
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-[#F4C400]">
                Secured by Razorpay
              </span>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="font-display text-base font-semibold text-white">Quick Links</h3>
            <div className="mt-2 h-0.5 w-10 rounded-full bg-[#F4C400]" />
            <ul className="mt-4 space-y-2.5 text-sm text-slate-200/85">
              <li>
                <Link to="/" className="transition hover:text-[#F4C400]">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/products" className="transition hover:text-[#F4C400]">
                  All Products
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-[#F4C400]">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition hover:text-[#F4C400]">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition hover:text-[#F4C400]">
                  Login / Register
                </Link>
              </li>
              <li>
                <Link to="/checkout" className="transition hover:text-[#F4C400]">
                  Cart &amp; Checkout
                </Link>
              </li>
              {isAdmin && (
                <li>
                  <Link to="/admin" className="transition hover:text-[#F4C400]">
                    Admin Dashboard
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Policies & Legal (Razorpay Compliance Links) */}
          <div>
            <h3 className="font-display text-base font-semibold text-white">Policies &amp; Legal</h3>
            <div className="mt-2 h-0.5 w-10 rounded-full bg-[#F4C400]" />
            <ul className="mt-4 space-y-2.5 text-sm text-slate-200/85">
              <li>
                <Link to="/privacy-policy" className="transition hover:text-[#F4C400]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="transition hover:text-[#F4C400]">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/refund-policy" className="transition hover:text-[#F4C400]">
                  Cancellation &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link to="/shipping-policy" className="transition hover:text-[#F4C400]">
                  Shipping &amp; Delivery Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-display text-base font-semibold text-white">Get In Touch</h3>
            <div className="mt-2 h-0.5 w-10 rounded-full bg-[#F4C400]" />
            <ul className="mt-4 space-y-3 text-sm text-slate-200/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F4C400]" />
                <span>Calicut (Kozhikode), Kerala, India</span>
              </li>
              <li>
                <a
                  href="tel:+919747196573"
                  className="flex items-center gap-2.5 transition hover:text-[#F4C400]"
                >
                  <Phone className="h-4 w-4 shrink-0 text-[#F4C400]" />
                  +91 9747196573
                </a>
              </li>
              <li>
                <a
                  href={buildWhatsAppChatUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 transition hover:text-[#F4C400]"
                >
                  <MessageCircle className="h-4 w-4 shrink-0 text-[#7CB342]" />
                  WhatsApp Support
                </a>
              </li>
              <li>
                <a
                  href="mailto:ptapickles@gmail.com"
                  className="flex items-center gap-2.5 transition hover:text-[#F4C400]"
                >
                  <Mail className="h-4 w-4 shrink-0 text-[#F4C400]" />
                  ptapickles@gmail.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Interactive Map Location Cards */}
        <div className="mt-12 border-t border-white/15 pt-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Find Us on Google Maps
              </h3>
              <p className="text-sm text-slate-300/80">
                Tap either card below to open directions directly in Google Maps.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <MapCard
              href={MANUFACTURING_MAP_URL}
              badge="Not a Live Shop"
              title="PTA Pickles — Manufacturing Unit"
              subtitle="Production & packing facility only (not open as a retail shop)"
              icon={Factory}
              pinColor="#D32027"
            />
            <MapCard
              href={STORE_MAP_URL}
              badge="Store Location"
              title="PTA Pickles — Main Location"
              subtitle="Calicut, Kerala · Tap for live map directions"
              icon={Store}
              pinColor="#2E8B31"
            />
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-6 text-sm text-slate-300/80 md:flex-row">
          <p>© {new Date().getFullYear()} PTA Food Products (PTA Pickles). All rights reserved.</p>
          <p className="text-center text-slate-300/75">
            Payments processed securely in INR via Razorpay · Mon–Sat, 9 AM–7 PM IST
          </p>
        </div>
      </div>
    </footer>
  );
}
