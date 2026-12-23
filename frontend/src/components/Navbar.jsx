import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  Factory,
  Home,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export const STORE_MAP_URL = 'https://share.google/HyE7sREaEwFWXmWwL';
export const MANUFACTURING_MAP_URL = 'https://share.google/n9a2Rc6ee1n5XWOBQ';

const NAV_LINKS = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Products', to: '/products', icon: Package },
  { label: 'Our Story', to: '/#story', icon: Sparkles },
  { label: 'Contact', to: '/#footer', icon: Phone },
];

export default function Navbar() {
  const { itemCount, openCart } = useCart();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isHeroPage = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e) => e.key === 'Escape' && setSidebarOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarOpen]);

  const handleLogout = () => {
    logout();
    setSidebarOpen(false);
    navigate('/');
  };

  const solidBar = scrolled || !isHeroPage || sidebarOpen;

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-40">
        {/* Promo announcement strip — Golden Yellow (#F4C400) with Deep Charcoal (#1F2937) */}
        <div className="border-b border-[#D4A900]/30 bg-[#F4C400] text-[#1F2937]">
          <div className="mx-auto flex h-9 max-w-7xl items-center justify-center gap-2 px-4 text-[13px] font-semibold tracking-wide sm:text-sm">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D32027]" />
            <span className="truncate">
              <strong>Pure &amp; Tasty:</strong> Free shipping across India on orders above ₹499
            </span>
          </div>
        </div>

        {/* Main navbar */}
        <div
          className={`transition-all duration-300 ${
            solidBar
              ? 'border-b-2 border-[#D32027]/15 bg-white/95 shadow-sm backdrop-blur-md'
              : 'border-b border-transparent bg-white/80 backdrop-blur-sm'
          }`}
        >
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:px-8">
            {/* Left: Sidebar trigger + Logo */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open connections sidebar"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-[#1F2937] shadow-sm transition hover:border-[#2E8B31] hover:bg-[#EDF7ED] hover:text-[#2E8B31]"
              >
                <Menu className="h-5 w-5" />
              </button>

              <Link to="/" className="group flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[#2E8B31]/25 bg-white p-0.5 shadow-sm sm:h-12 sm:w-12">
                  <img
                    src="/images/pta-logo.png"
                    alt="PTA Food Products"
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="leading-tight">
                  <div className="font-display text-base font-bold tracking-tight text-[#D32027] sm:text-xl">
                    PTA Pickles
                  </div>
                  <div className="text-xs font-bold uppercase tracking-[0.18em] text-[#1D3557] sm:text-xs">
                    Pure &amp; Tasty · Calicut
                  </div>
                </div>
              </Link>
            </div>

            {/* Desktop Nav */}
            <nav className="hidden items-center gap-7 lg:flex">
              {NAV_LINKS.map((link) =>
                link.to.includes('#') ? (
                  <a
                    key={link.label}
                    href={link.to}
                    className="text-[15px] font-semibold text-[#4B5563] transition hover:text-[#D32027]"
                  >
                    {link.label}
                  </a>
                ) : (
                  <NavLink
                    key={link.label}
                    to={link.to}
                    end={link.to === '/'}
                    className={({ isActive }) =>
                      `relative py-1 text-[15px] font-semibold transition ${
                        isActive
                          ? 'text-[#D32027] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:rounded-full after:bg-[#D32027]'
                          : 'text-[#4B5563] hover:text-[#D32027]'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                )
              )}
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              {/* Admin button ONLY when an admin is logged in */}
              {isAdmin && (
                <Link
                  to="/admin"
                  title="Admin Dashboard"
                  className="hidden items-center gap-1.5 rounded-full border border-[#2E8B31]/35 bg-[#EDF7ED] px-3.5 py-1.5 text-sm font-bold text-[#2E8B31] transition hover:bg-[#2E8B31] hover:text-white sm:inline-flex"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}

              {/* Unified Login OR Logged-in user + Logout */}
              {!isAuthenticated ? (
                <Link
                  to="/login"
                  className="hidden items-center gap-1.5 rounded-full border border-[#1F2937]/15 bg-white px-3.5 py-2 text-sm font-bold text-[#1F2937] shadow-sm transition hover:border-[#2E8B31] hover:text-[#2E8B31] sm:inline-flex"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Login
                </Link>
              ) : (
                <div className="hidden items-center gap-1.5 sm:flex">
                  <Link
                    to="/profile"
                    title="My Profile, Addresses & Orders"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FAFAF7] px-3 py-1.5 text-sm font-semibold text-[#1F2937] ring-1 ring-gray-200 transition hover:border-[#2E8B31] hover:bg-[#EDF7ED] hover:text-[#2E8B31]"
                  >
                    <User className="h-3.5 w-3.5 text-[#2E8B31]" />
                    {user?.first_name || user?.username}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Logout"
                    aria-label="Logout"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-[#4B5563] transition hover:border-[#D32027] hover:text-[#D32027]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={openCart}
                aria-label="Open shopping cart"
                className="relative inline-flex items-center gap-2 rounded-full bg-[#D32027] px-3 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#A8161C] sm:px-4"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="hidden sm:inline">Cart</span>
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F4C400] px-1 text-[13px] font-bold text-[#1F2937]">
                  {itemCount}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Responsive Essential Connections Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="absolute inset-0 bg-[#1F2937]/50 backdrop-blur-[2px]"
            />

            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="PTA Pickles Sidebar Menu"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 flex h-full w-[86vw] max-w-sm flex-col bg-white shadow-2xl"
            >
              {/* Brand tri-color top bar */}
              <div className="flex h-1.5 w-full shrink-0">
                <div className="flex-1 bg-[#D32027]" />
                <div className="w-16 bg-[#F4C400]" />
                <div className="flex-1 bg-[#2E8B31]" />
              </div>

              {/* Sidebar Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-[#2E8B31]/25 bg-white p-0.5">
                    <img
                      src="/images/pta-logo.png"
                      alt="PTA Pickles"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-[#D32027]">PTA Pickles</div>
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#1D3557]">
                      Pure &amp; Tasty · Calicut
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close sidebar"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#4B5563] hover:bg-[#FAFAF7] hover:text-[#D32027]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="nice-scroll flex-1 overflow-y-auto px-5 py-5">
                {/* Account block */}
                <div className="mb-5 rounded-2xl border border-gray-100 bg-[#FAFAF7] p-3.5">
                  {!isAuthenticated ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm text-[#4B5563]">
                        <div className="font-bold text-[#1F2937]">Welcome!</div>
                        Sign in to order pickles.
                      </div>
                      <Link
                        to="/login"
                        onClick={() => setSidebarOpen(false)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#D32027] px-4 py-2 text-sm font-bold text-white hover:bg-[#A8161C]"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        Login
                      </Link>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to="/profile"
                        onClick={() => setSidebarOpen(false)}
                        className="flex items-center gap-2.5 group"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDF7ED] text-[#2E8B31]">
                          <User className="h-4 w-4" />
                        </span>
                        <div className="leading-tight">
                          <div className="text-sm font-bold text-[#1F2937] group-hover:text-[#2E8B31]">
                            {user?.first_name || user?.username}
                          </div>
                          <div className="text-[13px] text-[#4B5563]">
                            {isAdmin ? 'Administrator' : 'View Profile & Addresses'}
                          </div>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D32027]/25 bg-white px-3 py-1.5 text-[13px] font-bold text-[#D32027] hover:bg-[#FDECEC]"
                      >
                        <LogOut className="h-3 w-3" />
                        Logout
                      </button>
                    </div>
                  )}
                </div>

                {/* Primary Navigation */}
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#4B5563]">
                  Navigate
                </div>
                <nav className="mt-2 space-y-1">
                  {NAV_LINKS.map(({ label, to, icon: Icon }) =>
                    to.includes('#') ? (
                      <a
                        key={label}
                        href={to}
                        onClick={() => setSidebarOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:bg-[#FFF9DB] hover:text-[#D32027]"
                      >
                        <Icon className="h-4 w-4 text-[#2E8B31]" />
                        {label}
                      </a>
                    ) : (
                      <Link
                        key={label}
                        to={to}
                        onClick={() => setSidebarOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:bg-[#FFF9DB] hover:text-[#D32027]"
                      >
                        <Icon className="h-4 w-4 text-[#2E8B31]" />
                        {label}
                      </Link>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      openCart();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:bg-[#FFF9DB] hover:text-[#D32027]"
                  >
                    <span className="flex items-center gap-3">
                      <ShoppingBag className="h-4 w-4 text-[#D32027]" />
                      My Basket
                    </span>
                    <span className="rounded-full bg-[#F4C400] px-2 py-0.5 text-[13px] font-bold text-[#1F2937]">
                      {itemCount}
                    </span>
                  </button>

                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setSidebarOpen(false)}
                      className="flex items-center gap-3 rounded-xl bg-[#EDF7ED] px-3.5 py-2.5 text-sm font-bold text-[#2E8B31] transition hover:bg-[#2E8B31] hover:text-white"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Admin Dashboard
                    </Link>
                  )}
                </nav>

                {/* Essential Connections */}
                <div className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-[#4B5563]">
                  Essential Connections
                </div>
                <div className="mt-2.5 space-y-2">
                  <a
                    href="tel:+919747196573"
                    className="flex items-center gap-3 rounded-xl border border-gray-100 bg-[#FAFAF7] px-3.5 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:border-[#F4C400]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D32027] text-white">
                      <Phone className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs uppercase tracking-wider text-[#4B5563]">Call Us</div>
                      <div>+91 9747196573</div>
                    </div>
                  </a>

                  <a
                    href="https://wa.me/919747196573"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-gray-100 bg-[#FAFAF7] px-3.5 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:border-[#2E8B31]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2E8B31] text-white">
                      <MessageCircle className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs uppercase tracking-wider text-[#4B5563]">WhatsApp</div>
                      <div>Chat with PTA Pickles</div>
                    </div>
                  </a>

                  <a
                    href="mailto:ptapickles@gmail.com"
                    className="flex items-center gap-3 rounded-xl border border-gray-100 bg-[#FAFAF7] px-3.5 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:border-[#F4C400]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D3557] text-white">
                      <Mail className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs uppercase tracking-wider text-[#4B5563]">Email</div>
                      <div className="truncate">ptapickles@gmail.com</div>
                    </div>
                  </a>
                </div>

                {/* Locations */}
                <div className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-[#4B5563]">
                  Our Locations
                </div>
                <div className="mt-2.5 space-y-2">
                  <a
                    href={STORE_MAP_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#2E8B31]/20 bg-[#EDF7ED]/70 px-3.5 py-2.5 text-sm transition hover:border-[#2E8B31]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Store className="h-4 w-4 shrink-0 text-[#2E8B31]" />
                      <span>
                        <span className="block font-bold text-[#1F2937]">Main Location / Store</span>
                        <span className="text-xs text-[#4B5563]">Open in Google Maps</span>
                      </span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#2E8B31]" />
                  </a>

                  <a
                    href={MANUFACTURING_MAP_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#F4C400]/50 bg-[#FFF9DB]/70 px-3.5 py-2.5 text-sm transition hover:border-[#D4A900]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Factory className="h-4 w-4 shrink-0 text-[#D32027]" />
                      <span>
                        <span className="block font-bold text-[#1F2937]">Manufacturing Unit</span>
                        <span className="text-xs text-[#4B5563]">Production only (Not a retail shop)</span>
                      </span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#D32027]" />
                  </a>
                </div>
              </div>

              {/* Footer note */}
              <div className="border-t border-gray-100 bg-[#FAFAF7] px-5 py-3 text-center text-[13px] font-medium text-[#4B5563]">
                <MapPin className="mr-1 inline h-3 w-3 text-[#D32027]" />
                Calicut (Kozhikode), Kerala
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
