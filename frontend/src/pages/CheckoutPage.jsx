import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { RAZORPAY_KEY_ID, api, formatINR, formatISTDateTime, resolveMediaUrl } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const INITIAL_FORM = {
  customer_name: '',
  customer_email: '',
  customer_phone: '',
  address_line1: '',
  address_line2: '',
  city: 'Calicut',
  state: 'Kerala',
  pincode: '',
  notes: '',
};

function addrToForm(addr, notes = '') {
  return {
    customer_name: addr.full_name || '',
    customer_email: addr.email || '',
    customer_phone: addr.phone || '',
    address_line1: addr.address_line1 || '',
    address_line2: addr.address_line2 || '',
    city: addr.city || 'Calicut',
    state: addr.state || 'Kerala',
    pincode: addr.pincode || '',
    notes,
  };
}

export default function CheckoutPage() {
  const { items, subtotal, shippingFee, total, clearCart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null); // number | 'new'
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [makePrimary, setMakePrimary] = useState(true);
  const [addressLabel, setAddressLabel] = useState('Home');
  const [loadingAddresses, setLoadingAddresses] = useState(false);

  const [form, setForm] = useState({
    ...INITIAL_FORM,
    customer_name:
      [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || '',
    customer_email: user?.email || '',
    customer_phone: user?.phone || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [pendingPayment, setPendingPayment] = useState(null); // { order_id, order_number, razorpay_order_id }
  const [checkingStatus, setCheckingStatus] = useState(false);

  const pollTimerRef = useRef(null);
  const rzpInstanceRef = useRef(null);
  const finalizedRef = useRef(false);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const finalizeConfirmedOrder = (order) => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    stopPolling();
    try {
      rzpInstanceRef.current?.close?.();
    } catch {
      // ignore if modal already closed
    }
    rzpInstanceRef.current = null;
    setPendingPayment(null);
    setConfirmedOrder(order);
    clearCart();
    setSubmitting(false);
  };

  const checkStatusOnce = async (target, { manual = false } = {}) => {
    if (!target?.order_id || !target?.razorpay_order_id || finalizedRef.current) return false;
    if (manual) {
      setCheckingStatus(true);
      setError('');
    }
    try {
      const res = await api.getPaymentStatus(target.order_id, target.razorpay_order_id);
      if (res?.paid && res?.order) {
        finalizeConfirmedOrder(res.order);
        return true;
      }
      if (manual) {
        setNotice(
          res?.payment_status === 'authorized'
            ? `Payment authorized for ${target.order_number} and awaiting capture. Please tap Check Status again in a few seconds.`
            : `We have not received payment confirmation for ${target.order_number} yet. If money was debited, wait 10–15 seconds and tap Check Payment Status again.`
        );
      }
    } catch {
      if (manual) {
        setError('Could not verify payment status right now. Please try again in a moment.');
      }
    } finally {
      if (manual) setCheckingStatus(false);
    }
    return false;
  };

  const startPolling = (target) => {
    stopPolling();
    let attempts = 0;
    const MAX_ATTEMPTS = 120; // 6 minutes max (120 × 3s) so abandoned tabs never poll forever
    pollTimerRef.current = window.setInterval(() => {
      attempts += 1;
      if (attempts > MAX_ATTEMPTS) {
        stopPolling();
        return;
      }
      checkStatusOnce(target);
    }, 3000);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    async function fetchAddresses() {
      setLoadingAddresses(true);
      try {
        const list = await api.getAddresses();
        if (!active) return;
        const rows = Array.isArray(list) ? list : [];
        setSavedAddresses(rows);
        if (rows.length > 0) {
          const requestedId = location.state?.selectedAddressId;
          const chosen =
            rows.find((a) => a.id === requestedId) ||
            rows.find((a) => a.is_primary) ||
            rows[0];
          setSelectedAddressId(chosen.id);
          setForm((prev) => addrToForm(chosen, prev.notes));
          setMakePrimary(false);
        } else {
          setSelectedAddressId('new');
          setMakePrimary(true);
        }
      } catch {
        if (active) setSelectedAddressId('new');
      } finally {
        if (active) setLoadingAddresses(false);
      }
    }
    fetchAddresses();
    return () => {
      active = false;
    };
  }, [isAuthenticated, location.state?.selectedAddressId]);

  const handleSelectAddress = (addr) => {
    setSelectedAddressId(addr.id);
    setForm((prev) => addrToForm(addr, prev.notes));
    setError('');
  };

  const handleUseNewAddress = () => {
    setSelectedAddressId('new');
    setForm({
      ...INITIAL_FORM,
      customer_name:
        [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || '',
      customer_email: user?.email || '',
      customer_phone: user?.phone || '',
    });
    setMakePrimary(savedAddresses.length === 0);
  };

  const handleRemoveAddress = async (e, addr) => {
    e.stopPropagation();
    if (!window.confirm(`Remove saved address "${addr.label}" (${addr.city})?`)) return;
    try {
      await api.deleteAddress(addr.id);
      const updated = await api.getAddresses();
      const rows = Array.isArray(updated) ? updated : [];
      setSavedAddresses(rows);
      if (rows.length > 0) {
        const nextPrimary = rows.find((a) => a.is_primary) || rows[0];
        setSelectedAddressId(nextPrimary.id);
        setForm((prev) => addrToForm(nextPrimary, prev.notes));
      } else {
        handleUseNewAddress();
      }
    } catch (err) {
      setError(err.message || 'Could not remove address.');
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      // Save new address to user's profile when opted in
      if (isAuthenticated && selectedAddressId === 'new' && saveNewAddress) {
        try {
          const created = await api.createAddress({
            label: addressLabel,
            full_name: form.customer_name,
            email: form.customer_email,
            phone: form.customer_phone,
            address_line1: form.address_line1,
            address_line2: form.address_line2,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
            is_primary: makePrimary,
          });
          setSavedAddresses((prev) => [
            created,
            ...prev.map((a) => (created.is_primary ? { ...a, is_primary: false } : a)),
          ]);
          setSelectedAddressId(created.id);
        } catch {
          // Do not block checkout if optional address bookmark fails
        }
      }

      const orderPayload = {
        ...form,
        items: items.map((it) => ({
          product_id: it.product_id,
          variant_id: it.variant_id,
          quantity: it.quantity,
        })),
      };

      const orderData = await api.createRazorpayOrder(orderPayload);
      finalizedRef.current = false;
      const target = {
        order_id: orderData.order_id,
        order_number: orderData.order_number,
        razorpay_order_id: orderData.razorpay_order_id,
      };
      setPendingPayment(target);

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Could not load Razorpay Checkout script. Please check your connection.');
      }

      const keyToUse = RAZORPAY_KEY_ID || orderData.razorpay_key_id;
      const rzp = new window.Razorpay({
        key: keyToUse,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'PTA Pickles',
        description: `Order ${orderData.order_number}`,
        image: '/images/pta-logo.webp',
        order_id: orderData.razorpay_order_id,
        prefill: {
          name: form.customer_name,
          email: form.customer_email,
          contact: form.customer_phone,
        },
        notes: {
          order_number: orderData.order_number,
        },
        theme: {
          color: '#D32027',
        },
        handler: async (response) => {
          try {
            const verification = await api.verifyRazorpayPayment({
              order_id: orderData.order_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            finalizeConfirmedOrder(verification.order);
          } catch (verifyErr) {
            // Fall back to checking server status in case webhook already finalized it
            const ok = await checkStatusOnce(target);
            if (!ok) {
              setError(verifyErr.message || 'Payment verification failed.');
              setSubmitting(false);
            }
          }
        },
        modal: {
          ondismiss: () => {
            if (finalizedRef.current) return;
            setSubmitting(false);
            setNotice(
              `If you already completed UPI payment for order ${orderData.order_number}, keep this page open — we are checking automatically, or tap "Check Payment Status" below.`
            );
            // Keep polling for a bit in case the user just scanned the QR before closing the popup
            checkStatusOnce(target);
          },
        },
      });

      rzpInstanceRef.current = rzp;

      rzp.on('payment.failed', (failure) => {
        stopPolling();
        setError(failure.error?.description || 'Razorpay payment failed. Please try again.');
        setSubmitting(false);
      });

      // Start polling immediately so desktop UPI QR scans confirm automatically even if JS handler lags
      startPolling(target);
      rzp.open();
    } catch (err) {
      if (err.status === 503 && err.data?.razorpay_configured === false) {
        setNotice(
          `Order #${err.data.order_number} was saved in Django, but Razorpay test/live keys are still placeholders. ${err.data.detail}`
        );
      } else {
        setError(err.message || 'Unable to start checkout.');
      }
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="min-h-screen bg-[#FAFAF7] px-4 pb-20 pt-28">
        <div className="mx-auto max-w-xl rounded-3xl border border-[#2E8B31]/25 bg-white p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EDF7ED] text-[#2E8B31]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-5 font-display text-3xl font-semibold text-[#1F2937]">
            Order Confirmed!
          </h1>
          <p className="mt-2 text-base text-[#4B5563]">
            Thank you, <strong>{confirmedOrder.customer_name}</strong>. Your PTA Pickles order is being freshly packed in Calicut.
          </p>
          <div className="mt-6 rounded-2xl bg-[#FAFAF7] p-4 text-left text-sm">
            <div className="flex justify-between py-1">
              <span className="text-[#4B5563]">Order Number</span>
              <span className="font-bold text-[#1F2937]">{confirmedOrder.order_number}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#4B5563]">Order Time (IST)</span>
              <span className="font-medium text-[#1F2937]">
                {confirmedOrder.created_at_ist || formatISTDateTime(confirmedOrder.created_at)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#4B5563]">Payment ID</span>
              <span className="font-mono text-sm text-[#2E8B31]">
                {confirmedOrder.razorpay_payment_id}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#4B5563]">Total Paid</span>
              <span className="font-bold text-[#D32027]">
                {formatINR(confirmedOrder.total_amount)}
              </span>
            </div>
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-full border border-[#2E8B31]/40 bg-[#EDF7ED] px-6 py-3 text-sm font-bold text-[#2E8B31]"
            >
              View Order in Profile
            </Link>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 rounded-full bg-[#2E8B31] px-6 py-3 text-sm font-bold text-white hover:bg-[#226B25]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] pb-20 pt-24 sm:pt-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4B5563] hover:text-[#D32027]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>

        <h1 className="mt-3 font-display text-3xl font-semibold text-[#1F2937] sm:text-4xl">
          Checkout &amp; Razorpay Payment
        </h1>

        {items.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-gray-300 bg-white p-12 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-[#4B5563]/60" />
            <h2 className="mt-4 font-display text-xl font-semibold text-[#1F2937]">
              Your cart is empty
            </h2>
            <p className="mt-1 text-sm text-[#4B5563]">Add a jar or two before checking out.</p>
            <Link
              to="/products"
              className="mt-5 inline-flex rounded-full bg-[#2E8B31] px-6 py-2.5 text-sm font-bold text-white"
            >
              Shop Pickles
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Delivery & Address Section */}
            <form
              onSubmit={handleCheckout}
              className="space-y-6 rounded-3xl border border-gray-200 bg-white p-6 shadow-card sm:p-8 lg:col-span-7"
            >
              {/* Saved Addresses Selector (Primary pre-selected!) */}
              {isAuthenticated && (
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-[#1F2937]">
                      Select Delivery Address
                    </h2>
                    <Link
                      to="/profile"
                      className="text-sm font-semibold text-[#2E8B31] hover:underline"
                    >
                      Manage in Profile
                    </Link>
                  </div>

                  {loadingAddresses ? (
                    <div className="py-4 text-sm text-[#4B5563]">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                      Loading saved addresses...
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {savedAddresses.map((addr) => {
                        const active = selectedAddressId === addr.id;
                        return (
                          <div
                            key={addr.id}
                            onClick={() => handleSelectAddress(addr)}
                            className={`relative cursor-pointer rounded-2xl border-2 p-4 transition ${
                              active
                                ? 'border-[#2E8B31] bg-[#EDF7ED]/50'
                                : 'border-gray-200 bg-[#FAFAF7] hover:border-[#F4C400]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#1F2937] ring-1 ring-gray-200">
                                  {addr.label}
                                </span>
                                {addr.is_primary && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2E8B31] px-2.5 py-0.5 text-xs font-bold text-white">
                                    <Star className="h-3 w-3 fill-[#F4C400] text-[#F4C400]" />
                                    Primary
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={(e) => handleRemoveAddress(e, addr)}
                                aria-label="Remove saved address"
                                className="rounded-lg p-1 text-[#4B5563] hover:bg-[#FDECEC] hover:text-[#D32027]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="mt-2 text-sm font-bold text-[#1F2937]">
                              {addr.full_name}
                            </div>
                            <div className="mt-0.5 text-sm leading-snug text-[#4B5563]">
                              {addr.address_line1}, {addr.city} – {addr.pincode}
                            </div>
                            <div className="mt-1 text-xs font-medium text-[#1F2937]">
                              {addr.phone}
                            </div>
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={handleUseNewAddress}
                        className={`flex min-h-[112px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-4 text-sm font-bold transition ${
                          selectedAddressId === 'new'
                            ? 'border-[#D32027] bg-[#FDECEC]/60 text-[#D32027]'
                            : 'border-gray-300 bg-white text-[#4B5563] hover:border-[#2E8B31] hover:text-[#2E8B31]'
                        }`}
                      >
                        <Plus className="h-5 w-5" />
                        Add / Use New Address
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 border-t border-gray-100 pt-5">
                <MapPin className="h-5 w-5 text-[#D32027]" />
                <h2 className="font-display text-xl font-semibold text-[#1F2937]">
                  {selectedAddressId === 'new' ? 'New Delivery Details' : 'Confirm Delivery Details'}
                </h2>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#D32027]/25 bg-[#FDECEC] p-3.5 text-sm text-[#D32027]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="space-y-3 rounded-2xl border border-[#F4C400]/60 bg-[#FFF9DB] p-4 text-sm text-[#1F2937]">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D4A900]" />
                    <span>{notice}</span>
                  </div>
                  {pendingPayment && (
                    <button
                      type="button"
                      disabled={checkingStatus}
                      onClick={() => checkStatusOnce(pendingPayment, { manual: true })}
                      className="inline-flex items-center gap-2 rounded-full bg-[#2E8B31] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#226B25] disabled:opacity-60"
                    >
                      {checkingStatus && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {checkingStatus ? 'Checking Razorpay...' : "I've Paid — Check Payment Status"}
                    </button>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Full Name *
                  </label>
                  <input
                    required
                    name="customer_name"
                    value={form.customer_name}
                    onChange={handleChange}
                    placeholder="e.g. Arun Kumar"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Email *
                  </label>
                  <input
                    required
                    type="email"
                    name="customer_email"
                    value={form.customer_email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Phone Number *
                  </label>
                  <input
                    required
                    type="tel"
                    name="customer_phone"
                    value={form.customer_phone}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Address Line 1 *
                  </label>
                  <input
                    required
                    name="address_line1"
                    value={form.address_line1}
                    onChange={handleChange}
                    placeholder="House / Flat, Street Name"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Address Line 2 (Optional)
                  </label>
                  <input
                    name="address_line2"
                    value={form.address_line2}
                    onChange={handleChange}
                    placeholder="Landmark, Area"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    City *
                  </label>
                  <input
                    required
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    State *
                  </label>
                  <input
                    required
                    name="state"
                    value={form.state}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    PIN Code *
                  </label>
                  <input
                    required
                    name="pincode"
                    value={form.pincode}
                    onChange={handleChange}
                    placeholder="673001"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Order Notes
                  </label>
                  <input
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    placeholder="Gift wrap / delivery note"
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8B31]/20"
                  />
                </div>
              </div>

              {/* Save new address option */}
              {isAuthenticated && selectedAddressId === 'new' && (
                <div className="space-y-3 rounded-2xl border border-[#2E8B31]/20 bg-[#EDF7ED]/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#1F2937]">
                      <input
                        type="checkbox"
                        checked={saveNewAddress}
                        onChange={(e) => setSaveNewAddress(e.target.checked)}
                      />
                      Save this address to my profile
                    </label>
                    {saveNewAddress && (
                      <div className="flex gap-1.5">
                        {['Home', 'Work', 'Other'].map((lbl) => (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setAddressLabel(lbl)}
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              addressLabel === lbl
                                ? 'bg-[#F4C400] text-[#1F2937]'
                                : 'bg-white text-[#4B5563]'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {saveNewAddress && (
                    <label className="flex items-center gap-2 text-sm text-[#4B5563]">
                      <input
                        type="checkbox"
                        checked={makePrimary}
                        onChange={(e) => setMakePrimary(e.target.checked)}
                      />
                      Set as my primary address for future orders
                    </label>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#D32027] px-6 py-4 text-base font-bold text-white shadow-md transition hover:bg-[#A8161C] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Connecting to Razorpay...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-5 w-5" />
                    Pay {formatINR(total)} with Razorpay
                  </>
                )}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-sm text-[#4B5563]">
                <Lock className="h-4 w-4 text-[#2E8B31]" />
                256-bit encrypted · Signature verified server-side via Django
              </p>
            </form>

            {/* Summary */}
            <aside className="lg:col-span-5">
              <div className="sticky top-32 rounded-3xl border border-gray-200 bg-white p-6 shadow-card">
                <h2 className="font-display text-xl font-semibold text-[#1F2937]">Order Summary</h2>
                <ul className="mt-4 divide-y divide-gray-100">
                  {items.map((item) => (
                    <li key={item.key} className="flex items-center gap-3 py-3">
                      <img
                        src={resolveMediaUrl(item.image_url)}
                        alt={item.name}
                        className="h-14 w-14 rounded-xl bg-[#FAFAF7] object-contain p-1"
                      />
                      <div className="flex-1 text-sm">
                        <div className="font-semibold text-[#1F2937]">{item.name}</div>
                        <div className="text-sm text-[#4B5563]">
                          {item.weight} × {item.quantity}
                        </div>
                      </div>
                      <div className="text-sm font-bold text-[#1F2937]">
                        {formatINR(item.unit_price * item.quantity)}
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-2 border-t border-gray-100 pt-4 text-sm">
                  <div className="flex justify-between text-[#4B5563]">
                    <span>Subtotal</span>
                    <span className="font-medium text-[#1F2937]">{formatINR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#4B5563]">
                    <span>Shipping</span>
                    <span className="font-medium text-[#2E8B31]">
                      {shippingFee === 0 ? 'FREE' : formatINR(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-gray-100 pt-3 text-lg font-bold text-[#1F2937]">
                    <span>Total Payable</span>
                    <span className="text-[#D32027]">{formatINR(total)}</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
