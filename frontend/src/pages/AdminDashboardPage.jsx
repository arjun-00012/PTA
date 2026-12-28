import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  STANDARD_WEIGHTS,
  api,
  formatINR,
  formatISTDateTime,
  formatProductPrice,
  normalizeWeightKey,
  resolveMediaUrl,
  weightSortValue,
} from '../lib/api';
import { useAuth } from '../context/AuthContext';

const ORDER_STATUS_OPTIONS = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'combos', label: 'Combos', icon: Layers },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
];

const ADMIN_CACHE_KEY = 'pta_admin_snapshot_v1';

function readAdminSnapshot() {
  try {
    const raw = sessionStorage.getItem(ADMIN_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeAdminSnapshot(partial) {
  try {
    const prev = readAdminSnapshot() || {};
    sessionStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify({ ...prev, ...partial, ts: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const initialSnap = readAdminSnapshot();
  const [activeTab, setActiveTab] = useState('products');
  const [stats, setStats] = useState(initialSnap?.stats || null);
  const [categories, setCategories] = useState(Array.isArray(initialSnap?.categories) ? initialSnap.categories : []);
  const [products, setProducts] = useState(Array.isArray(initialSnap?.products) ? initialSnap.products : []);
  const [orders, setOrders] = useState(Array.isArray(initialSnap?.orders) ? initialSnap.orders : []);
  const [loading, setLoading] = useState(!(initialSnap?.products?.length));
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [deletingProductId, setDeletingProductId] = useState(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);

  // Modal state
  const [categoryModal, setCategoryModal] = useState(null); // null | {mode:'create'|'edit', data?}
  const [productModal, setProductModal] = useState(null); // null | {mode:'create'|'edit', data?}
  const [comboModal, setComboModal] = useState(null); // null | {mode:'create'|'edit', data?}

  const pushNotification = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setNotifications((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 3600);
  }, []);

  const dismissNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const showToast = (msg, type = 'success') => pushNotification(msg, type);

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    const snap = readAdminSnapshot();
    const hasCached = Boolean(snap?.products?.length || snap?.categories?.length);
    if (silent || hasCached) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      // Load primary tab data independently so Products renders immediately without waiting for Orders/Stats
      const catsReq = api.getCategories('include_inactive=true').then((c) => {
        const list = Array.isArray(c) ? c : [];
        setCategories(list);
        writeAdminSnapshot({ categories: list });
        return list;
      });
      const prodsReq = api.getProducts('include_inactive=true').then((p) => {
        const list = Array.isArray(p) ? p : [];
        setProducts(list);
        writeAdminSnapshot({ products: list });
        setLoading(false);
        return list;
      });
      const statsReq = api.getAdminStats().then((s) => {
        setStats(s);
        writeAdminSnapshot({ stats: s });
        return s;
      });
      const ordersReq = api.getOrders().then((o) => {
        const list = Array.isArray(o) ? o : [];
        setOrders(list);
        writeAdminSnapshot({ orders: list });
        return list;
      });

      await Promise.all([catsReq, prodsReq, statsReq, ordersReq]);
    } catch (err) {
      const msg = err.message || 'Failed to load admin data.';
      setError(msg);
      pushNotification(msg, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [pushNotification]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // One-click Most Selling toggle (PATCH /api/products/<id>/)
  const toggleBestSeller = async (product) => {
    const nextValue = !product.is_best_seller;
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, is_best_seller: nextValue } : p))
    );
    try {
      const updated = await api.updateProduct(product.id, { is_best_seller: nextValue });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      setStats((prev) =>
        prev
          ? { ...prev, best_sellers_count: prev.best_sellers_count + (nextValue ? 1 : -1) }
          : prev
      );
      showToast(
        nextValue
          ? `${product.name} added to Home Page Most Selling!`
          : `${product.name} removed from Most Selling.`
      );
    } catch (err) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_best_seller: !nextValue } : p))
      );
      const msg = err.message || 'Could not update Most Selling flag.';
      setError(msg);
      pushNotification(msg, 'error');
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" permanently?`)) return;
    setDeletingProductId(product.id);
    try {
      await api.deleteProduct(product.id);
      setProducts((prev) => {
        const next = prev.filter((p) => p.id !== product.id);
        writeAdminSnapshot({ products: next });
        return next;
      });
      setCategories((prev) =>
        prev.map((c) =>
          c.id === product.category
            ? { ...c, product_count: Math.max(0, (c.product_count || 0) - (product.is_active ? 1 : 0)) }
            : c
        )
      );
      setStats((prev) =>
        prev
          ? {
              ...prev,
              total_products: Math.max(0, prev.total_products - 1),
              best_sellers_count: Math.max(
                0,
                prev.best_sellers_count - (product.is_best_seller ? 1 : 0)
              ),
            }
          : prev
      );
      showToast(`Deleted "${product.name}"`, 'success');
    } catch (err) {
      const msg = err.message || 'Delete failed.';
      setError(msg);
      pushNotification(msg, 'error');
    } finally {
      setDeletingProductId(null);
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    setDeletingCategoryId(cat.id);
    try {
      await api.deleteCategory(cat.id);
      setCategories((prev) => {
        const next = prev.filter((c) => c.id !== cat.id);
        writeAdminSnapshot({ categories: next });
        return next;
      });
      setProducts((prev) =>
        prev.map((p) =>
          p.category === cat.id ? { ...p, category: null, category_name: '', category_slug: '' } : p
        )
      );
      setStats((prev) =>
        prev ? { ...prev, total_categories: Math.max(0, prev.total_categories - 1) } : prev
      );
      showToast(`Deleted category "${cat.name}"`, 'success');
    } catch (err) {
      const msg = err.message || 'Delete failed.';
      setError(msg);
      pushNotification(msg, 'error');
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const handleUpdateOrderStatus = async (orderId, order_status) => {
    try {
      const updated = await api.updateOrder(orderId, { order_status });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast(`Order ${updated.order_number} marked as ${order_status}`);
    } catch (err) {
      const msg = err.message || 'Order status update failed.';
      setError(msg);
      pushNotification(msg, 'error');
    }
  };

  const handleSaveTracking = async (orderId, courier_name, tracking_number, tracking_url) => {
    try {
      const updated = await api.updateOrder(orderId, {
        courier_name: courier_name.trim(),
        tracking_number: tracking_number.trim(),
        tracking_url: tracking_url.trim(),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast(`Tracking saved for ${updated.order_number}`);
    } catch (err) {
      const msg = err.message || 'Could not save tracking info.';
      setError(msg);
      pushNotification(msg, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-warm pb-16 pt-24 sm:pt-28">
      {/* Stacked Push/Toast Notifications — always above modals & floating buttons */}
      {notifications.length > 0 && (
        <div
          aria-live="polite"
          className="fixed right-4 top-20 z-[80] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
        >
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-2xl ring-1 ring-black/10 ${
                n.type === 'error'
                  ? 'bg-[#D32027]'
                  : n.type === 'info'
                    ? 'bg-[#1D3557]'
                    : 'bg-[#2E8B31]'
              }`}
            >
              {n.type === 'error' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFF9DB]" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F4C400]" />
              )}
              <span className="flex-1 leading-snug">{n.message}</span>
              <button
                type="button"
                onClick={() => dismissNotification(n.id)}
                aria-label="Dismiss notification"
                className="rounded-full p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top bar */}
        <div className="flex flex-col gap-4 border-b border-teak/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-sm font-bold uppercase tracking-[0.18em] text-pta-green">
              Admin Dashboard · Signed in as {user?.username}
            </span>
            <h1 className="mt-1 font-display text-3xl font-semibold text-teak">
              PTA Pickles Store Control
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => loadAll({ silent: true })}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-teak/15 bg-white px-4 py-2 text-sm font-semibold text-teak hover:border-pta-green hover:text-pta-green disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-teak/15 bg-white px-4 py-2 text-sm font-semibold text-teak hover:border-pta-red hover:text-pta-red"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                activeTab === id
                  ? 'bg-pta-green text-white shadow-sm'
                  : 'border border-teak/15 bg-white text-teak-muted hover:text-teak'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-5 rounded-2xl border border-pta-red/20 bg-pta-red-light px-4 py-3 text-sm text-pta-red">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 rounded-3xl border border-teak/10 bg-white p-5 shadow-card sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div className="h-6 w-40 animate-pulse rounded-lg bg-gray-200" />
              <div className="h-9 w-32 animate-pulse rounded-full bg-[#D32027]/20" />
            </div>
            <div className="space-y-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-[#FAFAF7] p-3"
                >
                  <div className="h-12 w-12 shrink-0 animate-pulse rounded-xl bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-48 animate-pulse rounded bg-gray-200" />
                    <div className="h-3 w-32 animate-pulse rounded bg-gray-100" />
                  </div>
                  <div className="hidden h-5 w-20 animate-pulse rounded bg-gray-200 sm:block" />
                  <div className="h-7 w-20 animate-pulse rounded-full bg-[#2E8B31]/20" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-8">
            {/* OVERVIEW */}
            {activeTab === 'overview' && stats && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      label: 'Paid Revenue',
                      value: formatINR(stats.total_revenue),
                      icon: IndianRupee,
                      accent: 'bg-pta-green-light text-pta-green',
                    },
                    {
                      label: 'Total Orders',
                      value: `${stats.total_orders} (${stats.paid_orders} paid)`,
                      icon: ShoppingBag,
                      accent: 'bg-pta-gold-light text-pta-gold',
                    },
                    {
                      label: 'Catalog Products',
                      value: `${stats.total_products} (${stats.best_sellers_count} best sellers)`,
                      icon: Package,
                      accent: 'bg-pta-red-light text-pta-red',
                    },
                    {
                      label: 'Categories',
                      value: stats.total_categories,
                      icon: FolderKanban,
                      accent: 'bg-sand text-teak',
                    },
                  ].map(({ label, value, icon: Icon, accent }) => (
                    <div
                      key={label}
                      className="rounded-3xl border border-teak/10 bg-white p-5 shadow-card"
                    >
                      <div className={`inline-flex rounded-2xl p-2.5 ${accent}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="mt-4 text-sm font-semibold uppercase tracking-wider text-teak-muted">
                        {label}
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold text-teak">{value}</div>
                    </div>
                  ))}
                </div>

                <div className="rounded-3xl border border-teak/10 bg-white p-6 shadow-card">
                  <h2 className="font-display text-xl font-semibold text-teak">
                    Payment Integration Status
                  </h2>
                  <p className="mt-2 text-sm text-teak-muted">
                    Razorpay Status:{' '}
                    {stats.razorpay_configured ? (
                      <span className="font-semibold text-pta-green">Connected &amp; Ready</span>
                    ) : (
                      <span className="font-semibold text-pta-red">
                        Placeholder keys detected — update backend/.env and frontend/.env to accept live payments.
                      </span>
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* PRODUCTS */}
            {activeTab === 'products' && (
              <div className="rounded-3xl border border-teak/10 bg-white p-5 shadow-card sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-teak">Products</h2>
                    <p className="text-sm text-teak-muted">
                      Toggle <strong>Most Selling</strong> to instantly update the Home Page showcase.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProductModal({ mode: 'create' })}
                    className="inline-flex items-center gap-2 rounded-full bg-pta-red px-4 py-2 text-sm font-semibold text-white hover:bg-pta-red-dark"
                  >
                    <Plus className="h-4 w-4" />
                    Add Product
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-teak/10 text-sm uppercase tracking-wider text-teak-muted">
                        <th className="py-3 pr-3">Product</th>
                        <th className="px-3 py-3">Category</th>
                        <th className="px-3 py-3">Rate / Range</th>
                        <th className="px-3 py-3">Weight</th>
                        <th className="px-3 py-3">Stock</th>
                        <th className="px-3 py-3">Most Selling</th>
                        <th className="py-3 pl-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-teak/10">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-parchment/40">
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={resolveMediaUrl(p.image_url)}
                                alt={p.name}
                                loading="lazy"
                                decoding="async"
                                className="h-12 w-12 rounded-xl bg-sand/50 object-contain p-1"
                              />
                              <div>
                                <div className="flex items-center gap-1.5 font-semibold text-teak">
                                  <span
                                    title={p.is_veg === false ? 'Non-Veg' : 'Veg'}
                                    className={p.is_veg === false ? 'nonveg-mark' : 'veg-mark'}
                                  />
                                  {p.name}
                                  {p.free_shipping && (
                                    <span className="rounded-full bg-[#EDF7ED] px-2 py-0.5 text-[11px] font-bold text-[#2E8B31]">
                                      Free Ship
                                    </span>
                                  )}
                                </div>
                                <div className="text-[13px] text-teak-muted">
                                  WP ID: {p.wp_product_id || '—'} · /{p.slug}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-teak-muted">{p.category_name || '—'}</td>
                          <td className="px-3 py-3 font-semibold text-teak">
                            {Number(p.price) <= 0 && !(p.variants?.some((v) => Number(v.price) > 0)) ? (
                              <span className="rounded-full bg-[#FFF9DB] px-2.5 py-0.5 text-xs font-bold text-[#1F2937]">
                                Enquiry Only
                              </span>
                            ) : (
                              formatProductPrice(p)
                            )}
                          </td>
                          <td className="px-3 py-3 text-sm text-teak-muted">
                            {p.weight}
                            {p.variants?.length > 1 ? ` (+${p.variants.length - 1})` : ''}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                                p.stock <= 10
                                  ? 'bg-pta-red-light text-pta-red'
                                  : 'bg-pta-green-light text-pta-green'
                              }`}
                            >
                              {p.stock}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => toggleBestSeller(p)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                                p.is_best_seller
                                  ? 'bg-pta-red text-white shadow-sm'
                                  : 'border border-teak/15 bg-white text-teak-muted hover:border-pta-red hover:text-pta-red'
                              }`}
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${p.is_best_seller ? 'fill-amber-300 text-amber-300' : ''}`}
                              />
                              {p.is_best_seller ? 'On Home' : 'Off'}
                            </button>
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setProductModal({ mode: 'edit', data: p })}
                                className="rounded-lg p-2 text-teak-muted hover:bg-sand hover:text-pta-green"
                                aria-label="Edit product"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingProductId === p.id}
                                onClick={() => handleDeleteProduct(p)}
                                className="rounded-lg p-2 text-teak-muted hover:bg-pta-red-light hover:text-pta-red disabled:opacity-50"
                                aria-label="Delete product"
                              >
                                {deletingProductId === p.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-pta-red" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* COMBOS */}
            {activeTab === 'combos' && (() => {
              const comboProducts = products.filter((p) => p.is_combo);
              const singleProducts = products.filter((p) => !p.is_combo && p.slug !== 'test-product-1rs');
              return (
                <div className="rounded-3xl border border-teak/10 bg-white p-5 shadow-card sm:p-6">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-teak">
                        Product Combos
                      </h2>
                      <p className="text-sm text-teak-muted">
                        First pick how many products belong in the combo (e.g. 3), select each pickle, and set <strong>200g / 400g / 500g / 1kg</strong> bundle rates. All combos appear inside the first <strong>Combos</strong> category on the Home Page &amp; Products Page.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setComboModal({ mode: 'create' })}
                      className="inline-flex items-center gap-2 rounded-full bg-[#1D3557] px-4 py-2 text-sm font-bold text-[#F4C400] shadow-sm transition hover:bg-[#142640]"
                    >
                      <Plus className="h-4 w-4" />
                      Add Combo
                    </button>
                  </div>

                  {comboProducts.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-300 bg-[#FAFAF7] p-10 text-center text-sm text-teak-muted">
                      No combos added yet. Click <strong>Add Combo</strong> to bundle 2, 3, or more pickles together.
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {comboProducts.map((combo) => (
                        <div
                          key={combo.id}
                          className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-[#FAFAF7]"
                        >
                          <div className="relative h-48 bg-white p-3">
                            <img
                              src={resolveMediaUrl(combo.image_url)}
                              alt={combo.name}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-contain"
                            />
                            <span className="absolute left-3 top-3 rounded-full bg-[#1D3557] px-2.5 py-0.5 text-xs font-bold text-[#F4C400]">
                              Pack of {combo.combo_items?.length || combo.combo_item_count || 0}
                            </span>
                            <span
                              title={combo.is_veg === false ? 'Non-Veg' : 'Veg'}
                              className={`${combo.is_veg === false ? 'nonveg-mark' : 'veg-mark'} absolute bottom-3 right-3`}
                            />
                          </div>
                          <div className="flex flex-1 flex-col p-4">
                            <div className="font-display text-lg font-semibold text-teak">
                              {combo.name}
                            </div>
                            <div className="mt-1 text-sm font-bold text-[#D32027]">
                              {formatProductPrice(combo)}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1">
                              {(combo.combo_items || []).map((ci) => (
                                <span
                                  key={`${combo.id}-${ci.product_id}`}
                                  className="rounded-full bg-[#FFF9DB] px-2 py-0.5 text-xs font-semibold text-[#1F2937] ring-1 ring-[#F4C400]/50"
                                >
                                  {ci.name}
                                </span>
                              ))}
                            </div>
                            {combo.variants?.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-semibold text-[#2E8B31]">
                                {combo.variants.map((v) => (
                                  <span
                                    key={v.id}
                                    className="rounded-lg bg-[#EDF7ED] px-2 py-0.5"
                                  >
                                    {v.label}: {formatINR(v.price)}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="mt-auto flex items-center justify-between gap-2 border-t border-gray-200 pt-3 mt-4">
                              <button
                                type="button"
                                onClick={() => toggleBestSeller(combo)}
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                                  combo.is_best_seller
                                    ? 'bg-pta-red text-white'
                                    : 'border border-gray-300 bg-white text-teak-muted'
                                }`}
                              >
                                <Star className={`h-3 w-3 ${combo.is_best_seller ? 'fill-[#F4C400] text-[#F4C400]' : ''}`} />
                                {combo.is_best_seller ? 'On Home' : 'Off'}
                              </button>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setComboModal({ mode: 'edit', data: combo, singleProducts })}
                                  className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-bold hover:border-pta-green hover:text-pta-green"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingProductId === combo.id}
                                  onClick={() => handleDeleteProduct(combo)}
                                  className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-bold hover:border-pta-red hover:text-pta-red disabled:opacity-50"
                                >
                                  {deletingProductId === combo.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3 w-3" />
                                  )}
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* CATEGORIES */}
            {activeTab === 'categories' && (
              <div className="rounded-3xl border border-teak/10 bg-white p-5 shadow-card sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-semibold text-teak">Categories</h2>
                  <button
                    type="button"
                    onClick={() => setCategoryModal({ mode: 'create' })}
                    className="inline-flex items-center gap-2 rounded-full bg-pta-green px-4 py-2 text-sm font-semibold text-white hover:bg-pta-green-dark"
                  >
                    <Plus className="h-4 w-4" />
                    Add Category
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {categories.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-teak/10 bg-parchment/35"
                    >
                      <div className="relative h-40 bg-sand">
                        {c.image_url && (
                          <img
                            src={resolveMediaUrl(c.image_url)}
                            alt={c.name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        )}
                        <span
                          className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                            c.is_active
                              ? 'bg-pta-green text-white'
                              : 'bg-teak/75 text-white'
                          }`}
                        >
                          {c.is_active ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="font-display text-lg font-semibold text-teak">{c.name}</div>
                        <div className="text-sm text-teak-muted">
                          /{c.slug} · {c.product_count} products
                        </div>
                        <p className="mt-2 line-clamp-2 text-sm text-teak-muted">{c.description}</p>
                        <div className="mt-auto flex justify-end gap-2 pt-3">
                          <button
                            type="button"
                            onClick={() => setCategoryModal({ mode: 'edit', data: c })}
                            className="inline-flex items-center gap-1 rounded-full border border-teak/15 bg-white px-3 py-1.5 text-sm font-semibold hover:border-pta-green hover:text-pta-green"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingCategoryId === c.id}
                            onClick={() => handleDeleteCategory(c)}
                            className="inline-flex items-center gap-1 rounded-full border border-teak/15 bg-white px-3 py-1.5 text-sm font-semibold hover:border-pta-red hover:text-pta-red disabled:opacity-50"
                          >
                            {deletingCategoryId === c.id ? (
                              <Loader2 className="h-3 w-3 animate-spin text-pta-red" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            {deletingCategoryId === c.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ORDERS */}
            {activeTab === 'orders' && (
              <div className="rounded-3xl border border-teak/10 bg-white p-5 shadow-card sm:p-6">
                <h2 className="mb-4 font-display text-xl font-semibold text-teak">
                  Orders &amp; Razorpay Payments
                </h2>
                {orders.length === 0 ? (
                  <p className="py-12 text-center text-sm text-teak-muted">
                    No orders received yet. Completed checkouts will appear here with Razorpay order and payment IDs.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-teak/10 bg-parchment/35 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-lg font-semibold text-teak">
                                {order.order_number}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold uppercase ${
                                  order.payment_status === 'paid'
                                    ? 'bg-pta-green-light text-pta-green'
                                    : order.payment_status === 'failed'
                                      ? 'bg-pta-red-light text-pta-red'
                                      : 'bg-pta-gold-light text-pta-gold'
                                }`}
                              >
                                {order.payment_status}
                              </span>
                              <span className="text-xs font-medium text-teak-muted">
                                {order.created_at_ist || formatISTDateTime(order.created_at)}
                              </span>
                            </div>
                            <div className="mt-1 text-sm text-teak-muted">
                              {order.customer_name} · {order.customer_phone} · {order.customer_email}
                            </div>
                            <div className="mt-0.5 text-sm text-teak-muted">
                              {order.address_line1}
                              {order.address_line2 ? `, ${order.address_line2}` : ''}, {order.city},{' '}
                              {order.state} – {order.pincode}
                            </div>
                            {(order.razorpay_order_id || order.razorpay_payment_id) && (
                              <div className="mt-1.5 font-mono text-[13px] text-teak-muted">
                                RZP Order: {order.razorpay_order_id || '—'} | Payment:{' '}
                                {order.razorpay_payment_id || '—'}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col items-end gap-2">
                            <span className="text-lg font-bold text-pta-red">
                              {formatINR(order.total_amount)}
                            </span>
                            <select
                              value={order.order_status}
                              onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                              className="rounded-full border border-teak/15 bg-white px-3 py-1 text-sm font-semibold capitalize"
                            >
                              {ORDER_STATUS_OPTIONS.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {order.items?.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-teak/10 pt-3">
                            {order.items.map((it) => (
                              <span
                                key={it.id}
                                className="rounded-full bg-white px-3 py-1 text-sm text-teak"
                              >
                                {it.product_name} ({it.weight}) × {it.quantity}
                              </span>
                            ))}
                          </div>
                        )}

                        <OrderTrackingEditor
                          order={order}
                          onSave={handleSaveTracking}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Category Modal */}
      {categoryModal && (
        <CategoryFormModal
          modal={categoryModal}
          onClose={() => setCategoryModal(null)}
          onSaved={(msg, savedCat, isEdit) => {
            setCategoryModal(null);
            if (savedCat) {
              setCategories((prev) =>
                isEdit
                  ? prev.map((c) => (c.id === savedCat.id ? savedCat : c))
                  : [...prev, savedCat].sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
              );
              if (!isEdit) {
                setStats((prev) =>
                  prev ? { ...prev, total_categories: prev.total_categories + 1 } : prev
                );
              }
            }
            showToast(msg, 'success');
          }}
        />
      )}

      {/* Product Modal */}
      {productModal && (
        <ProductFormModal
          modal={productModal}
          categories={categories}
          onClose={() => setProductModal(null)}
          onSaved={(msg, savedProduct, isEdit) => {
            setProductModal(null);
            if (savedProduct) {
              setProducts((prev) => {
                const next = isEdit
                  ? prev.map((p) => (p.id === savedProduct.id ? savedProduct : p))
                  : [savedProduct, ...prev];
                writeAdminSnapshot({ products: next });
                return next;
              });
              if (!isEdit) {
                setStats((prev) =>
                  prev
                    ? {
                        ...prev,
                        total_products: prev.total_products + 1,
                        best_sellers_count:
                          prev.best_sellers_count + (savedProduct.is_best_seller ? 1 : 0),
                      }
                    : prev
                );
                if (savedProduct.category && savedProduct.is_active) {
                  setCategories((prev) =>
                    prev.map((c) =>
                      c.id === savedProduct.category
                        ? { ...c, product_count: (c.product_count || 0) + 1 }
                        : c
                    )
                  );
                }
              }
            }
            showToast(msg, 'success');
          }}
        />
      )}

      {/* Combo Builder Modal */}
      {comboModal && (
        <ComboFormModal
          modal={comboModal}
          categories={categories}
          availableProducts={products.filter((p) => !p.is_combo && p.slug !== 'test-product-1rs')}
          onClose={() => setComboModal(null)}
          onSaved={(msg, savedCombo, isEdit) => {
            setComboModal(null);
            if (savedCombo) {
              setProducts((prev) => {
                const next = isEdit
                  ? prev.map((p) => (p.id === savedCombo.id ? savedCombo : p))
                  : [savedCombo, ...prev];
                writeAdminSnapshot({ products: next });
                return next;
              });
              if (!isEdit) {
                setStats((prev) =>
                  prev
                    ? {
                        ...prev,
                        total_products: prev.total_products + 1,
                        best_sellers_count:
                          prev.best_sellers_count + (savedCombo.is_best_seller ? 1 : 0),
                      }
                    : prev
                );
                if (savedCombo.category && savedCombo.is_active) {
                  setCategories((prev) =>
                    prev.map((c) =>
                      c.id === savedCombo.category
                        ? { ...c, product_count: (c.product_count || 0) + 1 }
                        : c
                    )
                  );
                }
              }
            }
            showToast(msg, 'success');
          }}
        />
      )}
    </div>
  );
}

function OrderTrackingEditor({ order, onSave }) {
  const [courier, setCourier] = useState(order.courier_name || '');
  const [tracking, setTracking] = useState(order.tracking_number || '');
  const [url, setUrl] = useState(order.tracking_url || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(order.id, courier, tracking, url);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 grid gap-2 border-t border-teak/10 pt-3 sm:grid-cols-4"
    >
      <input
        value={courier}
        onChange={(e) => setCourier(e.target.value)}
        placeholder="Courier (e.g. DTDC)"
        className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm text-[#1F2937]"
      />
      <input
        value={tracking}
        onChange={(e) => setTracking(e.target.value)}
        placeholder="Tracking number"
        className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm text-[#1F2937]"
      />
      <input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="Tracking URL (optional)"
        className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm text-[#1F2937]"
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-xl bg-[#2E8B31] px-3 py-1.5 text-sm font-bold text-white transition hover:bg-[#226B25] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Tracking'}
        </button>
        {order.whatsapp_alert_url && (
          <a
            href={order.whatsapp_alert_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center rounded-xl border border-[#2E8B31]/30 bg-[#EDF7ED] px-3 py-1.5 text-sm font-bold text-[#2E8B31] hover:bg-[#2E8B31] hover:text-white"
            title="Open pre-filled WhatsApp summary"
          >
            WA
          </a>
        )}
      </div>
    </form>
  );
}

function CategoryFormModal({ modal, onClose, onSaved }) {
  const editing = modal.mode === 'edit';
  const [name, setName] = useState(modal.data?.name || '');
  const [slug, setSlug] = useState(modal.data?.slug || '');
  const [description, setDescription] = useState(modal.data?.description || '');
  const [displayOrder, setDisplayOrder] = useState(modal.data?.display_order ?? 0);
  const [isActive, setIsActive] = useState(modal.data?.is_active ?? true);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('name', name);
      if (slug) fd.append('slug', slug);
      fd.append('description', description);
      fd.append('display_order', displayOrder);
      fd.append('is_active', isActive ? 'true' : 'false');
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        const saved = await api.updateCategory(modal.data.id, fd);
        onSaved(`Updated category "${name}"`, saved, true);
      } else {
        const saved = await api.createCategory(fd);
        onSaved(`Created category "${name}"`, saved, false);
      }
    } catch (error) {
      setErr(error.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-teak">
            {editing ? 'Edit Category' : 'Add Category'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 hover:bg-sand">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && <div className="rounded-xl bg-pta-red-light p-3 text-sm text-pta-red">{err}</div>}

        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Category name"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="slug (auto-generated if blank)"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />
        <div className="grid grid-cols-2 gap-3">
          <input
            type="number"
            value={displayOrder}
            onChange={(e) => setDisplayOrder(e.target.value)}
            placeholder="Order"
            className="rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
          />
          <label className="flex items-center gap-2 rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Active on storefront
          </label>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-teak-muted">Category Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
            className="w-full text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-pta-green py-3 text-sm font-semibold text-white hover:bg-pta-green-dark disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {editing ? 'Save Changes' : 'Create Category'}
        </button>
      </form>
    </div>
  );
}

function ProductFormModal({ modal, categories, onClose, onSaved }) {
  const editing = modal.mode === 'edit';
  const d = modal.data || {};
  const [name, setName] = useState(d.name || '');
  const [slug, setSlug] = useState(d.slug || '');
  const [categoryId, setCategoryId] = useState(d.category || categories[0]?.id || '');
  const [shortDesc, setShortDesc] = useState(d.short_description || '');
  const [description, setDescription] = useState(d.description || '');
  const [ingredients, setIngredients] = useState(d.ingredients || '');
  const [price, setPrice] = useState(d.price || '');
  const [weight, setWeight] = useState(d.weight || '200g');
  const [stock, setStock] = useState(d.stock ?? 50);
  const [isVeg, setIsVeg] = useState(d.is_veg ?? true);
  const [freeShipping, setFreeShipping] = useState(d.free_shipping ?? false);
  const [enquiryOnly, setEnquiryOnly] = useState(
    editing ? Number(d.price || 0) <= 0 && !(d.variants || []).some((v) => Number(v.price) > 0) : false
  );
  const [isBestSeller, setIsBestSeller] = useState(d.is_best_seller ?? false);
  const [isActive, setIsActive] = useState(d.is_active ?? true);
  const [imageFile, setImageFile] = useState(null);

  // Build dedicated standard weight pricing slots (200g, 400g, 500g, 1kg)
  const existingVars = d.variants || [];
  const [standardPrices, setStandardPrices] = useState(() => {
    const map = {};
    STANDARD_WEIGHTS.forEach((lbl) => {
      const match = existingVars.find(
        (v) => normalizeWeightKey(v.label) === normalizeWeightKey(lbl)
      );
      map[lbl] = {
        price: match ? String(match.price) : '',
        compare_at_price: match?.compare_at_price ? String(match.compare_at_price) : '',
        stock: match ? String(match.stock) : '50',
      };
    });
    return map;
  });

  // Preserve any custom/legacy weights (e.g. 100g, 150g, 250g, 300g) unless admin removes them
  const [customVariants, setCustomVariants] = useState(() =>
    existingVars
      .filter(
        (v) => !STANDARD_WEIGHTS.some((std) => normalizeWeightKey(std) === normalizeWeightKey(v.label))
      )
      .map((v) => ({
        label: v.label,
        price: String(v.price),
        compare_at_price: v.compare_at_price ? String(v.compare_at_price) : '',
        stock: String(v.stock ?? 50),
      }))
  );

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const updateStandardField = (label, field, value) => {
    setStandardPrices((prev) => ({
      ...prev,
      [label]: { ...prev[label], [field]: value },
    }));
  };

  const addCustomVariantRow = () => {
    setCustomVariants((prev) => [
      ...prev,
      { label: '', price: '', compare_at_price: '', stock: '50' },
    ]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      // Collect ONLY weights that have a valid price > 0 (blank price = not offered!)
      const finalVariants = [];
      STANDARD_WEIGHTS.forEach((lbl) => {
        const row = standardPrices[lbl];
        if (row && row.price !== '' && Number(row.price) > 0) {
          finalVariants.push({
            label: lbl,
            price: Number(row.price),
            compare_at_price:
              row.compare_at_price !== '' && Number(row.compare_at_price) > 0
                ? Number(row.compare_at_price)
                : null,
            stock: row.stock !== '' ? Number(row.stock) : 50,
            is_default: lbl === '200g',
            is_active: true,
          });
        }
      });

      customVariants.forEach((row) => {
        if (row.label.trim() && row.price !== '' && Number(row.price) > 0) {
          finalVariants.push({
            label: row.label.trim(),
            price: Number(row.price),
            compare_at_price:
              row.compare_at_price !== '' && Number(row.compare_at_price) > 0
                ? Number(row.compare_at_price)
                : null,
            stock: row.stock !== '' ? Number(row.stock) : 50,
            is_default: false,
            is_active: true,
          });
        }
      });

      // Always sort ascending and mark the smallest available weight as default
      finalVariants.sort((a, b) => weightSortValue(a.label) - weightSortValue(b.label));
      finalVariants.forEach((v, idx) => {
        v.is_default = idx === 0;
      });

      const defaultVar = finalVariants.find((v) => v.is_default) || finalVariants[0];
      const basePrice = enquiryOnly && !defaultVar ? '0.00' : defaultVar ? String(defaultVar.price) : String(price || '').trim();
      const baseWeight = defaultVar ? defaultVar.label : weight || '200g';
      const baseStock = defaultVar ? String(defaultVar.stock) : String(stock ?? 50);

      if (!enquiryOnly && (!basePrice || Number(basePrice) <= 0)) {
        throw new Error('Enter a price for at least one weight (e.g. 200g), or enable "Price on Enquiry".');
      }

      const fd = new FormData();
      fd.append('name', name);
      if (slug) fd.append('slug', slug);
      if (categoryId) fd.append('category', categoryId);
      fd.append('short_description', shortDesc);
      fd.append('description', description);
      fd.append('ingredients', ingredients);
      fd.append('price', basePrice);
      fd.append('weight', baseWeight);
      fd.append('stock', baseStock);
      fd.append('is_veg', isVeg ? 'true' : 'false');
      fd.append('free_shipping', freeShipping ? 'true' : 'false');
      fd.append('is_best_seller', isBestSeller ? 'true' : 'false');
      fd.append('is_active', isActive ? 'true' : 'false');
      fd.append('variants_json', JSON.stringify(enquiryOnly ? [] : finalVariants));
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        const saved = await api.updateProduct(d.id, fd);
        onSaved(`Updated "${name}"`, saved, true);
      } else {
        const saved = await api.createProduct(fd);
        onSaved(`Created "${name}"`, saved, false);
      }
    } catch (error) {
      setErr(error.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="nice-scroll relative z-10 max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-teak">
            {editing ? 'Edit Product' : 'Add Product'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 hover:bg-sand">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && <div className="rounded-xl bg-pta-red-light p-3 text-sm text-pta-red">{err}</div>}

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Product name *"
            className="rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (auto if empty)"
            className="rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm sm:col-span-2"
          />
        </div>

        {/* Dedicated 200g / 400g / 500g / 1kg Weight Pricing Grid */}
        <div className="rounded-2xl border-2 border-[#2E8B31]/25 bg-[#EDF7ED]/40 p-4">
          <div className="mb-3">
            <div className="text-sm font-bold uppercase tracking-wider text-[#1F2937]">
              Pricing by Weight (Smallest Default)
            </div>
            <p className="text-xs text-[#4B5563]">
              Enter prices only for available weights. Leave any weight blank (e.g. 400g) to hide it. The smallest available weight is automatically selected as default on the Home Page.
            </p>
          </div>

          <div className="space-y-2.5">
            {STANDARD_WEIGHTS.map((lbl) => {
              const row = standardPrices[lbl] || { price: '', compare_at_price: '', stock: '50' };
              const isEnabled = row.price !== '' && Number(row.price) > 0;
              return (
                <div
                  key={lbl}
                  className={`grid grid-cols-12 items-center gap-2 rounded-xl border p-2.5 transition ${
                    isEnabled
                      ? 'border-[#2E8B31]/40 bg-white'
                      : 'border-dashed border-gray-300 bg-white/60'
                  }`}
                >
                  <div className="col-span-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-[#1F2937]">{lbl}</span>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.price}
                      onChange={(e) => updateStandardField(lbl, 'price', e.target.value)}
                      placeholder="Price ₹"
                      className="w-full rounded-lg border border-gray-200 bg-[#FAFAF7] px-2.5 py-1.5 text-sm font-semibold text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.compare_at_price}
                      onChange={(e) => updateStandardField(lbl, 'compare_at_price', e.target.value)}
                      placeholder="MRP ₹ (opt)"
                      className="w-full rounded-lg border border-gray-200 bg-[#FAFAF7] px-2.5 py-1.5 text-sm text-[#4B5563] focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      value={row.stock}
                      onChange={(e) => updateStandardField(lbl, 'stock', e.target.value)}
                      placeholder="Stock"
                      className="w-full rounded-lg border border-gray-200 bg-[#FAFAF7] px-2.5 py-1.5 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Optional Custom / Legacy sizes */}
          <div className="mt-4 border-t border-[#2E8B31]/15 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Other / Custom Weights (Optional)
              </span>
              <button
                type="button"
                onClick={addCustomVariantRow}
                className="text-xs font-bold text-[#2E8B31] hover:underline"
              >
                + Add Custom Weight
              </button>
            </div>
            {customVariants.length > 0 && (
              <div className="mt-2 space-y-2">
                {customVariants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      value={v.label}
                      onChange={(e) =>
                        setCustomVariants((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                        )
                      }
                      placeholder="e.g. 100g"
                      className="col-span-3 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={v.price}
                      onChange={(e) =>
                        setCustomVariants((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, price: e.target.value } : row))
                        )
                      }
                      placeholder="Price ₹"
                      className="col-span-3 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                    <input
                      type="number"
                      value={v.stock}
                      onChange={(e) =>
                        setCustomVariants((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, stock: e.target.value } : row))
                        )
                      }
                      placeholder="Stock"
                      className="col-span-3 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-3 rounded-lg border border-[#D32027]/25 bg-white text-xs font-bold text-[#D32027] hover:bg-[#FDECEC]"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <input
          value={shortDesc}
          onChange={(e) => setShortDesc(e.target.value)}
          placeholder="Short description"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Full description"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />
        <input
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
          placeholder="Ingredients (comma-separated)"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={isVeg}
              onChange={(e) => setIsVeg(e.target.checked)}
            />
            Vegetarian (uncheck for Non-Veg)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={freeShipping}
              onChange={(e) => setFreeShipping(e.target.checked)}
            />
            Free Shipping (₹0 delivery)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={enquiryOnly}
              onChange={(e) => setEnquiryOnly(e.target.checked)}
            />
            Price on Enquiry (WhatsApp only)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={isBestSeller}
              onChange={(e) => setIsBestSeller(e.target.checked)}
            />
            Most Selling (Home Page showcase)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Active
          </label>
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-teak-muted">Product Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
            className="w-full text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-pta-red py-3 text-sm font-semibold text-white hover:bg-pta-red-dark disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {editing ? 'Save Product Changes' : 'Create Product'}
        </button>
      </form>
    </div>
  );
}

function ComboFormModal({ modal, categories, availableProducts, onClose, onSaved }) {
  const editing = modal.mode === 'edit';
  const d = modal.data || {};
  const existingComboIds = (d.combo_items || []).map((ci) => String(ci.product_id));
  const defaultComboCategory =
    categories.find((c) => c.slug === 'combos')?.id || d.category || categories[0]?.id || '';

  const [name, setName] = useState(d.name || '');
  const [slug, setSlug] = useState(d.slug || '');
  const [productCount, setProductCount] = useState(
    existingComboIds.length >= 2 ? existingComboIds.length : 3
  );
  const [selectedIds, setSelectedIds] = useState(() => {
    const count = existingComboIds.length >= 2 ? existingComboIds.length : 3;
    const arr = Array.from({ length: count }, (_, idx) => existingComboIds[idx] || '');
    return arr;
  });
  const [shortDesc, setShortDesc] = useState(d.short_description || '');
  const [description, setDescription] = useState(d.description || '');
  const [freeShipping, setFreeShipping] = useState(d.free_shipping ?? false);
  const [isBestSeller, setIsBestSeller] = useState(d.is_best_seller ?? false);
  const [isActive, setIsActive] = useState(d.is_active ?? true);
  const [imageFile, setImageFile] = useState(null);

  const existingVars = d.variants || [];
  const [standardPrices, setStandardPrices] = useState(() => {
    const map = {};
    STANDARD_WEIGHTS.forEach((lbl) => {
      const match = existingVars.find(
        (v) => normalizeWeightKey(v.label) === normalizeWeightKey(lbl)
      );
      map[lbl] = {
        price: match ? String(match.price) : '',
        compare_at_price: match?.compare_at_price ? String(match.compare_at_price) : '',
        stock: match ? String(match.stock) : '30',
      };
    });
    return map;
  });

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleCountChange = (rawVal) => {
    const next = Math.max(2, Math.min(10, Number(rawVal) || 2));
    setProductCount(next);
    setSelectedIds((prev) =>
      Array.from({ length: next }, (_, idx) => prev[idx] || '')
    );
  };

  const updateStandardField = (label, field, value) => {
    setStandardPrices((prev) => ({
      ...prev,
      [label]: { ...prev[label], [field]: value },
    }));
  };

  const getProductById = (idStr) =>
    availableProducts.find((p) => String(p.id) === String(idStr)) || null;

  // Show individual sum per weight so admin immediately sees bundle savings
  const computeIndividualSum = (lbl) => {
    let sum = 0;
    let foundAll = true;
    const chosen = selectedIds.map(getProductById).filter(Boolean);
    if (!chosen.length) return null;
    for (const p of chosen) {
      const v = (p.variants || []).find(
        (vv) => normalizeWeightKey(vv.label) === normalizeWeightKey(lbl) && Number(vv.price) > 0
      );
      if (v) sum += Number(v.price);
      else foundAll = false;
    }
    return foundAll && sum > 0 ? sum : null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      const cleanIds = selectedIds.map((id) => Number(id)).filter(Boolean);
      if (cleanIds.length < productCount) {
        throw new Error(`Please select all ${productCount} products for this combo.`);
      }

      const finalVariants = [];
      STANDARD_WEIGHTS.forEach((lbl) => {
        const row = standardPrices[lbl];
        if (row && row.price !== '' && Number(row.price) > 0) {
          finalVariants.push({
            label: lbl,
            price: Number(row.price),
            compare_at_price:
              row.compare_at_price !== '' && Number(row.compare_at_price) > 0
                ? Number(row.compare_at_price)
                : null,
            stock: row.stock !== '' ? Number(row.stock) : 30,
            is_default: false,
            is_active: true,
          });
        }
      });

      if (!finalVariants.length) {
        throw new Error('Please enter a combo price for at least one weight (e.g. 200g).');
      }

      finalVariants.sort((a, b) => weightSortValue(a.label) - weightSortValue(b.label));
      finalVariants.forEach((v, idx) => {
        v.is_default = idx === 0;
      });

      const chosenProducts = cleanIds.map((id) => getProductById(id)).filter(Boolean);
      const autoNames = chosenProducts.map((p) => p.name).join(' + ');
      const autoShort = `Pack of ${cleanIds.length}: ${autoNames}.`;
      const autoIngredients = chosenProducts
        .map((p) => p.name)
        .join(', ');
      const allVeg = chosenProducts.every((p) => p.is_veg !== false);
      const defaultVar = finalVariants[0];

      const fd = new FormData();
      fd.append('name', name);
      if (slug) fd.append('slug', slug);
      if (defaultComboCategory) fd.append('category', defaultComboCategory);
      fd.append('short_description', shortDesc.trim() || autoShort);
      fd.append(
        'description',
        description.trim() ||
          `${name} combines ${cleanIds.length} authentic PTA Pickles jars: ${autoNames}.`
      );
      fd.append('ingredients', autoIngredients);
      fd.append('price', String(defaultVar.price));
      fd.append('weight', defaultVar.label);
      fd.append('stock', String(defaultVar.stock));
      fd.append('is_veg', allVeg ? 'true' : 'false');
      fd.append('free_shipping', freeShipping ? 'true' : 'false');
      fd.append('is_combo', 'true');
      fd.append('combo_item_count', String(cleanIds.length));
      fd.append('combo_product_ids_json', JSON.stringify(cleanIds));
      fd.append('is_best_seller', isBestSeller ? 'true' : 'false');
      fd.append('is_active', isActive ? 'true' : 'false');
      fd.append('variants_json', JSON.stringify(finalVariants));
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        const saved = await api.updateProduct(d.id, fd);
        onSaved(`Updated combo "${name}"`, saved, true);
      } else {
        const saved = await api.createProduct(fd);
        onSaved(`Created combo "${name}" (${cleanIds.length} products)`, saved, false);
      }
    } catch (error) {
      setErr(error.message || 'Could not save combo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="nice-scroll relative z-10 max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#1D3557]">
              Combo Builder
            </span>
            <h3 className="font-display text-xl font-semibold text-teak">
              {editing ? 'Edit Combo Pack' : 'Create New Combo Pack'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 hover:bg-sand">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && <div className="rounded-xl bg-pta-red-light p-3 text-sm text-pta-red">{err}</div>}

        {/* STEP 1: Number of products in combo */}
        <div className="rounded-2xl border-2 border-[#1D3557]/20 bg-[#F8FAFC] p-4">
          <label className="block text-sm font-bold text-[#1D3557]">
            1. Number of Products in Combo
          </label>
          <p className="mt-0.5 text-xs text-[#4B5563]">
            Pick how many jars belong in this combo — the exact number of product selectors will appear below.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {[2, 3, 4, 5, 6].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => handleCountChange(cnt)}
                className={`h-10 w-12 rounded-xl border text-sm font-bold transition ${
                  productCount === cnt
                    ? 'border-[#1D3557] bg-[#1D3557] text-[#F4C400] shadow-sm'
                    : 'border-gray-300 bg-white text-[#1F2937] hover:border-[#F4C400]'
                }`}
              >
                {cnt}
              </button>
            ))}
            <input
              type="number"
              min="2"
              max="10"
              value={productCount}
              onChange={(e) => handleCountChange(e.target.value)}
              className="ml-auto w-20 rounded-xl border border-gray-300 bg-white px-3 py-2 text-center text-sm font-bold text-[#1F2937]"
              aria-label="Custom product count"
            />
          </div>
        </div>

        {/* STEP 2: Dynamic N product selectors */}
        <div className="space-y-2.5 rounded-2xl border border-gray-200 bg-[#FAFAF7] p-4">
          <div className="text-sm font-bold text-[#1F2937]">
            2. Select {productCount} Products for This Combo
          </div>
          {selectedIds.map((val, idx) => {
            const chosen = getProductById(val);
            return (
              <div key={idx} className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1D3557] text-xs font-bold text-[#F4C400]">
                  {idx + 1}
                </span>
                {chosen && (
                  <img
                    src={resolveMediaUrl(chosen.image_url)}
                    alt={chosen.name}
                    className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-gray-200"
                  />
                )}
                <select
                  required
                  value={val}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSelectedIds((prev) => prev.map((row, i) => (i === idx ? nextVal : row)));
                  }}
                  className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:outline-none"
                >
                  <option value="">-- Choose Product {idx + 1} --</option>
                  {availableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category_name || 'Pickle'})
                      {p.is_veg === false ? ' [Non-Veg]' : ''}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>

        {/* Name & slug */}
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Combo name (e.g. Family Trio Pack) *"
            className="rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
          />
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (auto-generated if blank)"
            className="rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
          />
        </div>

        {/* STEP 3: Combo Pricing for 200g / 400g / 500g / 1kg */}
        <div className="rounded-2xl border-2 border-[#2E8B31]/25 bg-[#EDF7ED]/40 p-4">
          <div className="mb-3">
            <div className="text-sm font-bold uppercase tracking-wider text-[#1F2937]">
              3. Combo Price by Jar Weight (200g / 400g / 500g / 1kg)
            </div>
            <p className="text-xs text-[#4B5563]">
              Leave any weight blank to hide it. Smallest available weight is selected as default automatically.
            </p>
          </div>
          <div className="space-y-2.5">
            {STANDARD_WEIGHTS.map((lbl) => {
              const row = standardPrices[lbl] || { price: '', compare_at_price: '', stock: '30' };
              const indSum = computeIndividualSum(lbl);
              return (
                <div
                  key={lbl}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[#2E8B31]/30 bg-white p-2.5"
                >
                  <div className="col-span-3">
                    <div className="text-sm font-bold text-[#1F2937]">
                      {productCount} × {lbl}
                    </div>
                    {indSum !== null && (
                      <div className="text-[11px] font-medium text-[#4B5563]">
                        Sum: {formatINR(indSum)}
                      </div>
                    )}
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.price}
                      onChange={(e) => updateStandardField(lbl, 'price', e.target.value)}
                      placeholder="Combo ₹"
                      className="w-full rounded-lg border border-gray-200 bg-[#FAFAF7] px-2.5 py-1.5 text-sm font-semibold text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.compare_at_price}
                      onChange={(e) => updateStandardField(lbl, 'compare_at_price', e.target.value)}
                      placeholder={indSum ? `MRP ${indSum}` : 'MRP ₹ (opt)'}
                      className="w-full rounded-lg border border-gray-200 bg-[#FAFAF7] px-2.5 py-1.5 text-sm text-[#4B5563] focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      value={row.stock}
                      onChange={(e) => updateStandardField(lbl, 'stock', e.target.value)}
                      placeholder="Stock"
                      className="w-full rounded-lg border border-gray-200 bg-[#FAFAF7] px-2.5 py-1.5 text-sm text-[#1F2937] focus:border-[#2E8B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <input
          value={shortDesc}
          onChange={(e) => setShortDesc(e.target.value)}
          placeholder="Short description (auto-filled from selected products if blank)"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Full description (optional)"
          className="w-full rounded-xl border border-teak/15 px-3.5 py-2.5 text-sm"
        />

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={isBestSeller}
              onChange={(e) => setIsBestSeller(e.target.checked)}
            />
            Most Selling (Home Page showcase)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={freeShipping}
              onChange={(e) => setFreeShipping(e.target.checked)}
            />
            Free Shipping (₹0 delivery)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Active
          </label>
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-teak-muted">
            Combo Banner Image (optional)
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
            className="w-full text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1D3557] py-3 text-sm font-bold text-[#F4C400] shadow-md transition hover:bg-[#142640] disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {editing ? 'Save Combo Changes' : `Create ${productCount}-Product Combo`}
        </button>
      </form>
    </div>
  );
}
