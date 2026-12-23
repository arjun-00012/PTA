import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import ProductDetailModal from '../components/ProductDetailModal';
import { api } from '../lib/api';

const SORT_OPTIONS = [
  { value: '-is_best_seller,name', label: 'Featured' },
  { value: 'price', label: 'Price: Low to High' },
  { value: '-price', label: 'Price: High to Low' },
  { value: 'name', label: 'Name: A–Z' },
];

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const activeCategory = searchParams.get('category') || '';
  const initialSearch = searchParams.get('search') || '';
  const [searchText, setSearchText] = useState(initialSearch);
  const [sortBy, setSortBy] = useState('-is_best_seller,name');
  const [onlyBestSellers, setOnlyBestSellers] = useState(false);

  useEffect(() => {
    api.getCategories().then((cats) => setCategories(Array.isArray(cats) ? cats : [])).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const qs = new URLSearchParams();
        if (activeCategory) qs.set('category', activeCategory);
        if (searchText.trim()) qs.set('search', searchText.trim());
        if (onlyBestSellers) qs.set('best_seller', 'true');
        if (sortBy) qs.set('ordering', sortBy);
        const data = await api.getProducts(qs.toString());
        setProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message || 'Could not load products.');
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [activeCategory, searchText, sortBy, onlyBestSellers]);

  const setCategoryFilter = (slug) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set('category', slug);
    else next.delete('category');
    setSearchParams(next);
  };

  return (
    <div className="min-h-screen bg-warm pb-20 pt-28 sm:pt-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-gray-200 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="inline-flex rounded-full bg-pta-yellow px-3 py-1 text-[13px] font-bold uppercase tracking-[0.16em] text-charcoal">
              Pure &amp; Tasty · Calicut
            </span>
            <h1 className="mt-2.5 font-display text-3xl font-semibold tracking-tight text-charcoal sm:text-5xl">
              Authentic Pickle Collection
            </h1>
            <div className="mt-2.5 h-1 w-14 rounded-full bg-pta-red" />
            <p className="mt-2.5 max-w-xl text-sm text-charcoal-muted">
              Every jar matches our original Calicut recipes — choose your favorite flavor and jar weight.
            </p>
          </div>
          <div className="text-sm font-medium text-teak-muted">
            Showing <strong className="text-teak">{products.length}</strong>{' '}
            {products.length === 1 ? 'product' : 'products'}
          </div>
        </div>

        {/* Filters toolbar */}
        <div className="mt-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Category pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCategoryFilter('')}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                !activeCategory
                  ? 'bg-pta-green text-white shadow-sm'
                  : 'border border-teak/15 bg-white text-teak hover:border-pta-green'
              }`}
            >
              All Pickles
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.slug)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  activeCategory === cat.slug
                    ? 'bg-pta-green text-white shadow-sm'
                    : 'border border-teak/15 bg-white text-teak hover:border-pta-green'
                }`}
              >
                {cat.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOnlyBestSellers((prev) => !prev)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                onlyBestSellers
                  ? 'bg-pta-red text-white shadow-sm'
                  : 'border border-teak/15 bg-white text-pta-red hover:border-pta-red'
              }`}
            >
              ★ Most Selling
            </button>
          </div>

          {/* Search & Sort */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teak-muted" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search mango, garlic, dates..."
                className="w-full rounded-full border border-teak/15 bg-white py-2.5 pl-10 pr-9 text-sm text-teak placeholder:text-teak-muted/70 focus:border-pta-green focus:outline-none focus:ring-2 focus:ring-pta-green/15"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-teak-muted hover:text-pta-red"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="relative inline-flex items-center">
              <SlidersHorizontal className="pointer-events-none absolute left-3.5 h-4 w-4 text-teak-muted" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full appearance-none rounded-full border border-teak/15 bg-white py-2.5 pl-10 pr-8 text-sm font-medium text-teak focus:border-pta-green focus:outline-none focus:ring-2 focus:ring-pta-green/15 sm:w-auto"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Grid */}
        {error && (
          <div className="mt-8 rounded-2xl border border-pta-red/20 bg-pta-red-light p-4 text-sm text-pta-red">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-96 animate-pulse rounded-3xl bg-white/75" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-dashed border-teak/20 bg-white p-12 text-center">
            <h3 className="font-display text-xl font-semibold text-teak">No pickles matched</h3>
            <p className="mt-2 text-sm text-teak-muted">
              Try clearing your search or switching back to all categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setOnlyBestSellers(false);
                setCategoryFilter('');
              }}
              className="mt-5 rounded-full bg-pta-green px-5 py-2.5 text-sm font-semibold text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                index={idx}
                onQuickView={setSelectedProduct}
              />
            ))}
          </div>
        )}
      </div>

      <ProductDetailModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
}
