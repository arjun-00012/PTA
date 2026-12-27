export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';
export const FREE_SHIPPING_THRESHOLD = Number(import.meta.env.VITE_FREE_SHIPPING_THRESHOLD ?? 0);
export const FLAT_SHIPPING_FEE = Number(import.meta.env.VITE_FLAT_SHIPPING_FEE ?? 60);
export const WHATSAPP_NUMBER = '919747196573';
export const STANDARD_WEIGHTS = ['200g', '400g', '500g', '1kg'];

export function normalizeWeightKey(label = '') {
  return String(label)
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace('grams', 'g')
    .replace('gm', 'g');
}

export function weightSortValue(label = '') {
  const clean = normalizeWeightKey(label);
  const kgMatch = clean.match(/^([\d.]+)kg$/);
  if (kgMatch) return parseFloat(kgMatch[1]) * 1000;
  const gMatch = clean.match(/^([\d.]+)g$/);
  if (gMatch) return parseFloat(gMatch[1]);
  return 999999;
}

export function getSortedActiveVariants(product) {
  return (product?.variants || [])
    .filter((v) => v.is_active && Number(v.price) > 0)
    .sort((a, b) => weightSortValue(a.label) - weightSortValue(b.label));
}

export function getDefaultVariant(product) {
  const list = getSortedActiveVariants(product);
  if (!list.length) return null;
  // Always default to the smallest available weight (already sorted ascending by grams).
  return list[0];
}

export function buildWhatsAppChatUrl(
  message = 'Hello PTA Pickles, I would like to enquire about your products.'
) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppProductEnquiryUrl(product, variant = null, quantity = 1) {
  const activeVariant =
    variant ||
    product?.variants?.find((v) => v.is_default && v.is_active) ||
    product?.variants?.[0] ||
    null;
  const weight = activeVariant?.label || product?.weight || '';
  const price = Number(activeVariant?.price ?? product?.price ?? 0);
  const priceText = formatINR(price);
  const lines = [
    'Hello PTA Pickles, I would like to enquire about this product:',
    '',
    `Product: ${product?.name || 'Pickle'}`,
    product?.category_name ? `Category: ${product.category_name}` : null,
    weight ? `Weight: ${weight}` : null,
    price > 0 ? `Price: ${priceText}` : 'Price: Please share latest rate',
    quantity > 1 && price > 0 ? `Quantity: ${quantity} (Est. ${formatINR(price * quantity)})` : null,
    '',
    'Please share availability and ordering details.',
  ].filter(Boolean);
  return buildWhatsAppChatUrl(lines.join('\n'));
}

const ACCESS_TOKEN_KEY = 'pta_access_token';
const REFRESH_TOKEN_KEY = 'pta_refresh_token';

// Use sessionStorage so every browser tab has its own independent login session.
// This lets an Admin stay logged in on one tab while Customers log in on other tabs.
export function getAccessToken() {
  return sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens({ access, refresh }) {
  if (access) sessionStorage.setItem(ACCESS_TOKEN_KEY, access);
  if (refresh) sessionStorage.setItem(REFRESH_TOKEN_KEY, refresh);
  // Clean up any legacy shared localStorage tokens so tabs never collide.
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function clearTokens() {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function resolveMediaUrl(url) {
  if (!url) return '/images/pta-hero.webp';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatProductPrice(product) {
  const min = Number(product.min_price ?? product.price ?? 0);
  if (min <= 0) return 'Price on Enquiry';
  const max = product.display_max_price ?? product.max_price;
  if (max && Number(max) > min) {
    return `${formatINR(min)} – ${formatINR(max)}`;
  }
  return formatINR(min);
}

// Fast in-memory cache for public catalog reads (invalidated immediately on Admin edits).
const CATALOG_CACHE_TTL_MS = 60 * 1000;
const catalogCache = new Map();

export function clearCatalogCache() {
  catalogCache.clear();
}

function cachedCatalogGet(key, fetcher, bypassCache = false) {
  if (!bypassCache) {
    const hit = catalogCache.get(key);
    if (hit && Date.now() - hit.ts < CATALOG_CACHE_TTL_MS) {
      return Promise.resolve(hit.data);
    }
  }
  return fetcher().then((data) => {
    if (!bypassCache) {
      catalogCache.set(key, { data, ts: Date.now() });
    }
    return data;
  });
}

// Prevent parallel requests from racing on token refresh with ROTATE_REFRESH_TOKENS=True
let activeRefreshPromise = null;

async function refreshAccessToken() {
  if (activeRefreshPromise) return activeRefreshPromise;
  const refresh = getRefreshToken();
  if (!refresh) return null;

  activeRefreshPromise = (async () => {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });
      if (!resp.ok) {
        clearTokens();
        return null;
      }
      const data = await resp.json();
      setTokens(data);
      return data.access;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiRequest(path, options = {}) {
  const { auth = false, body, headers = {}, ...rest } = options;
  const isFormData = body instanceof FormData;
  const buildHeaders = (token) => {
    const h = { ...headers };
    if (!isFormData && !h['Content-Type']) {
      h['Content-Type'] = 'application/json';
    }
    if (token) {
      h.Authorization = `Bearer ${token}`;
    }
    return h;
  };

  let token = auth ? getAccessToken() : null;
  let resp = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: buildHeaders(token),
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (auth && resp.status === 401 && getRefreshToken()) {
    token = await refreshAccessToken();
    if (token) {
      resp = await fetch(`${API_BASE_URL}${path}`, {
        ...rest,
        headers: buildHeaders(token),
        body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      });
    }
  }

  const contentType = resp.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await resp.json() : null;

  if (!resp.ok) {
    let message =
      data?.detail ||
      (data && typeof data === 'object' ? Object.values(data).flat().join(' ') : '') ||
      `Request failed (${resp.status})`;
    if (path === '/api/auth/token/' && resp.status === 401) {
      message = 'Invalid username or password. Please try again.';
    }
    const err = new Error(message);
    err.status = resp.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  // Public catalog (cached in-memory for instant navigation across Home/Products)
  getCategories: (params = '') => {
    const path = `/api/categories/${params ? `?${params}` : ''}`;
    const bypass = params.includes('include_inactive=true');
    return cachedCatalogGet(path, () => apiRequest(path), bypass);
  },
  getProducts: (params = '') => {
    const path = `/api/products/${params ? `?${params}` : ''}`;
    const bypass = params.includes('include_inactive=true');
    return cachedCatalogGet(path, () => apiRequest(path), bypass);
  },
  getProductBySlug: (slug) => apiRequest(`/api/products/by-slug/${slug}/`),

  // Auth
  login: async (username, password) => {
    const data = await apiRequest('/api/auth/token/', {
      method: 'POST',
      body: { username, password },
    });
    setTokens(data);
    return data;
  },
  register: async (payload) => {
    const data = await apiRequest('/api/auth/register/', {
      method: 'POST',
      body: payload,
    });
    setTokens({ access: data.access, refresh: data.refresh });
    return data;
  },
  getMe: () => apiRequest('/api/auth/me/', { auth: true }),
  updateMe: (payload) => apiRequest('/api/auth/me/', { method: 'PATCH', body: payload, auth: true }),

  // Customer saved addresses & personal orders
  getAddresses: () => apiRequest('/api/addresses/', { auth: true }),
  createAddress: (payload) =>
    apiRequest('/api/addresses/', { method: 'POST', body: payload, auth: true }),
  updateAddress: (id, payload) =>
    apiRequest(`/api/addresses/${id}/`, { method: 'PATCH', body: payload, auth: true }),
  deleteAddress: (id) =>
    apiRequest(`/api/addresses/${id}/`, { method: 'DELETE', auth: true }),
  getMyOrders: () => apiRequest('/api/orders/my/', { auth: true }),

  // Admin stats & CRUD
  getAdminStats: () => apiRequest('/api/admin/stats/', { auth: true }),
  createCategory: (formData) =>
    apiRequest('/api/categories/', { method: 'POST', body: formData, auth: true }).then((r) => {
      clearCatalogCache();
      return r;
    }),
  updateCategory: (id, formData) =>
    apiRequest(`/api/categories/${id}/`, { method: 'PATCH', body: formData, auth: true }).then((r) => {
      clearCatalogCache();
      return r;
    }),
  deleteCategory: (id) =>
    apiRequest(`/api/categories/${id}/`, { method: 'DELETE', auth: true }).then((r) => {
      clearCatalogCache();
      return r;
    }),

  createProduct: (formData) =>
    apiRequest('/api/products/', { method: 'POST', body: formData, auth: true }).then((r) => {
      clearCatalogCache();
      return r;
    }),
  updateProduct: (id, payload) =>
    apiRequest(`/api/products/${id}/`, { method: 'PATCH', body: payload, auth: true }).then((r) => {
      clearCatalogCache();
      return r;
    }),
  deleteProduct: (id) =>
    apiRequest(`/api/products/${id}/`, { method: 'DELETE', auth: true }).then((r) => {
      clearCatalogCache();
      return r;
    }),

  getOrders: (params = '') =>
    apiRequest(`/api/orders/${params ? `?${params}` : ''}`, { auth: true }),
  updateOrder: (id, payload) =>
    apiRequest(`/api/orders/${id}/`, { method: 'PATCH', body: payload, auth: true }),

  // Razorpay payments
  createRazorpayOrder: (payload) =>
    apiRequest('/api/payments/create-order/', { method: 'POST', body: payload }),
  verifyRazorpayPayment: (payload) =>
    apiRequest('/api/payments/verify/', { method: 'POST', body: payload }),
};
