import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const EMPTY_ADDRESS = {
  label: 'Home',
  full_name: '',
  email: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: 'Calicut',
  state: 'Kerala',
  pincode: '',
  is_primary: true,
};

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('addresses'); // 'addresses' | 'orders' | 'details'
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  // Personal profile form
  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Add/Edit Address modal
  const [addrModal, setAddrModal] = useState(null); // null | { mode: 'create'|'edit', data }

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [me, addrList, orderList] = await Promise.all([
        refreshUser(),
        api.getAddresses(),
        api.getMyOrders(),
      ]);
      setProfileForm({
        first_name: me.first_name || '',
        last_name: me.last_name || '',
        email: me.email || '',
        phone: me.phone || '',
      });
      setAddresses(Array.isArray(addrList) ? addrList : []);
      setOrders(Array.isArray(orderList) ? orderList : []);
    } catch (err) {
      setError(err.message || 'Could not load profile details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    try {
      await api.updateMe(profileForm);
      await refreshUser();
      showToast('Profile details saved!');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSetPrimary = async (addr) => {
    try {
      await api.updateAddress(addr.id, { is_primary: true });
      showToast(`"${addr.label}" set as your primary delivery address.`);
      loadProfileData();
    } catch (err) {
      setError(err.message || 'Could not update primary address.');
    }
  };

  const handleRemoveAddress = async (addr) => {
    if (!window.confirm(`Remove your "${addr.label}" address (${addr.city})?`)) return;
    try {
      await api.deleteAddress(addr.id);
      showToast('Address removed from your profile.');
      loadProfileData();
    } catch (err) {
      setError(err.message || 'Could not remove address.');
    }
  };

  const handleOrderWithAddress = (addr) => {
    navigate('/checkout', { state: { selectedAddressId: addr.id } });
  };

  const primaryAddress = addresses.find((a) => a.is_primary) || addresses[0] || null;

  return (
    <div className="min-h-screen bg-[#FAFAF7] pb-20 pt-28 sm:pt-32">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-[#2E8B31] px-5 py-3 text-sm font-bold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-[#F4C400]" />
          {toast}
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header Card */}
        <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-card">
          <div className="flex h-1.5 w-full">
            <div className="flex-1 bg-[#D32027]" />
            <div className="w-24 bg-[#F4C400]" />
            <div className="flex-1 bg-[#2E8B31]" />
          </div>
          <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#EDF7ED] text-[#2E8B31]">
                <User className="h-8 w-8" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#1F2937] sm:text-3xl">
                  {[user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username}
                </h1>
                <p className="text-sm text-[#4B5563]">
                  @{user?.username} · {user?.email}
                  {profileForm.phone ? ` · ${profileForm.phone}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:border-[#F4C400]"
              >
                <ShoppingBag className="h-4 w-4 text-[#D32027]" />
                Browse Pickles
              </Link>
              <Link
                to="/checkout"
                className="inline-flex items-center gap-2 rounded-full bg-[#D32027] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#A8161C]"
              >
                <CreditCard className="h-4 w-4" />
                Go to Checkout
              </Link>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { id: 'addresses', label: `Saved Addresses (${addresses.length})`, icon: MapPin },
            { id: 'orders', label: `Orders & Payments (${orders.length})`, icon: Package },
            { id: 'details', label: 'Profile Details', icon: User },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition ${
                activeTab === id
                  ? 'bg-[#2E8B31] text-white shadow-sm'
                  : 'border border-gray-200 bg-white text-[#4B5563] hover:text-[#1F2937]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-[#D32027]/25 bg-[#FDECEC] p-4 text-sm text-[#D32027]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-sm text-[#4B5563]">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#2E8B31]" />
            Loading your profile...
          </div>
        ) : (
          <div className="mt-7">
            {/* SAVED ADDRESSES TAB */}
            {activeTab === 'addresses' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-[#1F2937]">
                      Delivery Addresses
                    </h2>
                    <p className="text-sm text-[#4B5563]">
                      Your primary address is auto-selected whenever you order products.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAddrModal({
                        mode: 'create',
                        data: {
                          ...EMPTY_ADDRESS,
                          full_name:
                            [profileForm.first_name, profileForm.last_name]
                              .filter(Boolean)
                              .join(' ') || user?.username || '',
                          email: profileForm.email || '',
                          phone: profileForm.phone || '',
                          is_primary: addresses.length === 0,
                        },
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#D32027] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#A8161C]"
                  >
                    <Plus className="h-4 w-4" />
                    Add New Address
                  </button>
                </div>

                {addresses.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-gray-300 bg-white p-10 text-center">
                    <MapPin className="mx-auto h-10 w-10 text-[#2E8B31]" />
                    <h3 className="mt-3 font-display text-xl font-semibold text-[#1F2937]">
                      No saved address yet
                    </h3>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Save your delivery address here for faster one-tap checkout and Razorpay payment.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className={`flex flex-col rounded-3xl border-2 bg-white p-6 shadow-card transition ${
                          addr.is_primary ? 'border-[#2E8B31]' : 'border-gray-200 hover:border-[#F4C400]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#FAFAF7] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1F2937] ring-1 ring-gray-200">
                              {addr.label}
                            </span>
                            {addr.is_primary && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#2E8B31] px-3 py-1 text-xs font-bold text-white">
                                <Star className="h-3 w-3 fill-[#F4C400] text-[#F4C400]" />
                                Primary Address
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => setAddrModal({ mode: 'edit', data: addr })}
                              aria-label="Edit address"
                              className="rounded-lg p-2 text-[#4B5563] hover:bg-[#FAFAF7] hover:text-[#2E8B31]"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveAddress(addr)}
                              aria-label="Remove address"
                              className="rounded-lg p-2 text-[#4B5563] hover:bg-[#FDECEC] hover:text-[#D32027]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 space-y-1 text-sm text-[#4B5563]">
                          <div className="text-base font-bold text-[#1F2937]">{addr.full_name}</div>
                          <div>
                            {addr.address_line1}
                            {addr.address_line2 ? `, ${addr.address_line2}` : ''}
                          </div>
                          <div>
                            {addr.city}, {addr.state} – <strong className="text-[#1F2937]">{addr.pincode}</strong>
                          </div>
                          <div className="pt-1 font-medium text-[#1F2937]">
                            Phone: {addr.phone} · {addr.email}
                          </div>
                        </div>

                        <div className="mt-auto flex flex-wrap gap-2 pt-5">
                          <button
                            type="button"
                            onClick={() => handleOrderWithAddress(addr)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#D32027] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#A8161C]"
                          >
                            <ShoppingBag className="h-4 w-4" />
                            Order with this Address
                          </button>
                          {!addr.is_primary && (
                            <button
                              type="button"
                              onClick={() => handleSetPrimary(addr)}
                              className="rounded-full border border-[#2E8B31]/40 bg-[#EDF7ED] px-4 py-2.5 text-sm font-bold text-[#2E8B31] transition hover:bg-[#2E8B31] hover:text-white"
                            >
                              Set Primary
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ORDERS & PAYMENTS TAB */}
            {activeTab === 'orders' && (
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#1F2937]">
                  My Orders &amp; Payment History
                </h2>
                {orders.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-gray-300 bg-white p-10 text-center">
                    <Package className="mx-auto h-10 w-10 text-[#4B5563]/60" />
                    <h3 className="mt-3 font-display text-xl font-semibold text-[#1F2937]">
                      No orders placed yet
                    </h3>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Once you order pickles, your order status and Razorpay payment receipts will show here.
                    </p>
                    <Link
                      to="/products"
                      className="mt-5 inline-flex rounded-full bg-[#D32027] px-6 py-2.5 text-sm font-bold text-white"
                    >
                      Shop Pickles
                    </Link>
                  </div>
                ) : (
                  orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-3xl border border-gray-200 bg-white p-6 shadow-card"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-xl font-semibold text-[#1F2937]">
                              {order.order_number}
                            </span>
                            <span
                              className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase ${
                                order.payment_status === 'paid'
                                  ? 'bg-[#EDF7ED] text-[#2E8B31]'
                                  : order.payment_status === 'failed'
                                    ? 'bg-[#FDECEC] text-[#D32027]'
                                    : 'bg-[#FFF9DB] text-[#1F2937]'
                              }`}
                            >
                              Payment: {order.payment_status}
                            </span>
                            <span className="rounded-full bg-[#FAFAF7] px-3 py-0.5 text-xs font-bold uppercase text-[#1D3557] ring-1 ring-gray-200">
                              {order.order_status}
                            </span>
                          </div>
                          <div className="mt-2 text-sm text-[#4B5563]">
                            Deliver to: <strong className="text-[#1F2937]">{order.customer_name}</strong> ·{' '}
                            {order.address_line1}
                            {order.address_line2 ? `, ${order.address_line2}` : ''}, {order.city},{' '}
                            {order.state} – {order.pincode}
                          </div>
                          {(order.razorpay_order_id || order.razorpay_payment_id) && (
                            <div className="mt-1.5 font-mono text-xs text-[#4B5563]">
                              RZP Order: {order.razorpay_order_id || '—'} · Payment ID:{' '}
                              {order.razorpay_payment_id || '—'}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-xl font-bold text-[#D32027]">
                            {formatINR(order.total_amount)}
                          </div>
                          <div className="text-xs text-[#4B5563]">
                            {new Date(order.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                        </div>
                      </div>
                      {order.items?.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                          {order.items.map((it) => (
                            <span
                              key={it.id}
                              className="rounded-full bg-[#FAFAF7] px-3.5 py-1 text-sm font-medium text-[#1F2937] ring-1 ring-gray-200"
                            >
                              {it.product_name} ({it.weight}) × {it.quantity}
                            </span>
                          ))}
                        </div>
                      )}

                      {(order.courier_name || order.tracking_number) && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#2E8B31]/25 bg-[#EDF7ED] px-4 py-3 text-sm text-[#1F2937]">
                          <div>
                            <strong className="text-[#2E8B31]">Shipping Tracking:</strong>{' '}
                            {order.courier_name || 'Courier'} ·{' '}
                            <span className="font-mono font-bold">
                              {order.tracking_number || 'Pending'}
                            </span>
                          </div>
                          {order.tracking_url && (
                            <a
                              href={order.tracking_url}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-full bg-[#2E8B31] px-4 py-1 text-sm font-bold text-white hover:bg-[#226B25]"
                            >
                              Track Parcel →
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* PROFILE DETAILS TAB */}
            {activeTab === 'details' && (
              <form
                onSubmit={handleSaveProfile}
                className="max-w-2xl space-y-5 rounded-3xl border border-gray-200 bg-white p-6 shadow-card sm:p-8"
              >
                <h2 className="font-display text-2xl font-semibold text-[#1F2937]">
                  Personal &amp; Payment Contact Details
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                      First Name
                    </label>
                    <input
                      value={profileForm.first_name}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, first_name: e.target.value }))
                      }
                      className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                      Last Name
                    </label>
                    <input
                      value={profileForm.last_name}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, last_name: e.target.value }))
                      }
                      className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                      className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                      Phone Number (for Razorpay &amp; Delivery)
                    </label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-gray-200 bg-[#FAFAF7] px-4 py-2.5 text-base focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {primaryAddress && (
                  <div className="rounded-2xl border border-[#2E8B31]/25 bg-[#EDF7ED] p-4 text-sm text-[#1F2937]">
                    <div className="font-bold text-[#2E8B31]">Current Primary Delivery Address:</div>
                    <div className="mt-1">
                      {primaryAddress.full_name} — {primaryAddress.address_line1},{' '}
                      {primaryAddress.city}, {primaryAddress.state} – {primaryAddress.pincode}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-full bg-[#2E8B31] px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#226B25] disabled:opacity-60"
                >
                  {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Profile Details
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {addrModal && (
        <AddressFormModal
          modal={addrModal}
          onClose={() => setAddrModal(null)}
          onSaved={(msg) => {
            setAddrModal(null);
            showToast(msg);
            loadProfileData();
          }}
        />
      )}
    </div>
  );
}

function AddressFormModal({ modal, onClose, onSaved }) {
  const editing = modal.mode === 'edit';
  const [form, setForm] = useState(modal.data || EMPTY_ADDRESS);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      if (editing) {
        await api.updateAddress(form.id, form);
        onSaved('Address updated!');
      } else {
        await api.createAddress(form);
        onSaved('New address saved to your profile!');
      }
    } catch (error) {
      setErr(error.message || 'Could not save address.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="nice-scroll relative z-10 max-h-[92vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-7"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl font-semibold text-[#1F2937]">
            {editing ? 'Edit Delivery Address' : 'Add Delivery Address'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 hover:bg-[#FAFAF7]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && <div className="rounded-xl bg-[#FDECEC] p-3 text-sm text-[#D32027]">{err}</div>}

        <div className="flex gap-2">
          {['Home', 'Work', 'Other'].map((lbl) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setForm((p) => ({ ...p, label: lbl }))}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${
                form.label === lbl
                  ? 'bg-[#F4C400] text-[#1F2937]'
                  : 'border border-gray-200 bg-white text-[#4B5563]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            name="full_name"
            value={form.full_name}
            onChange={handleChange}
            placeholder="Full Name *"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm sm:col-span-2"
          />
          <input
            required
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="Email Address *"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm"
          />
          <input
            required
            type="tel"
            name="phone"
            value={form.phone}
            onChange={handleChange}
            placeholder="Phone Number *"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm"
          />
          <input
            required
            name="address_line1"
            value={form.address_line1}
            onChange={handleChange}
            placeholder="House / Flat, Street Name *"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm sm:col-span-2"
          />
          <input
            name="address_line2"
            value={form.address_line2}
            onChange={handleChange}
            placeholder="Landmark / Area (Optional)"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm sm:col-span-2"
          />
          <input
            required
            name="city"
            value={form.city}
            onChange={handleChange}
            placeholder="City *"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm"
          />
          <input
            required
            name="state"
            value={form.state}
            onChange={handleChange}
            placeholder="State *"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm"
          />
          <input
            required
            name="pincode"
            value={form.pincode}
            onChange={handleChange}
            placeholder="PIN Code *"
            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm sm:col-span-2"
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-[#1F2937]">
          <input
            type="checkbox"
            name="is_primary"
            checked={Boolean(form.is_primary)}
            onChange={handleChange}
          />
          Set as my primary delivery address
        </label>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#2E8B31] py-3 text-sm font-bold text-white hover:bg-[#226B25] disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {editing ? 'Update Address' : 'Save Address'}
        </button>
      </form>
    </div>
  );
}
