import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Sparkles,
  Star,
} from 'lucide-react';
import PickleBottleHero from '../components/PickleBottleHero';
import TrustCarouselSection from '../components/TrustCarouselSection';
import { TREE_TO_BOX_STAGES } from '../components/TreeToBoxHero';
import ProductCard from '../components/ProductCard';
import ProductDetailModal from '../components/ProductDetailModal';
import { api, getCachedCatalogSync, resolveMediaUrl } from '../lib/api';

export default function HomePage() {
  const cachedCats = getCachedCatalogSync('/api/categories/');
  const cachedBest = getCachedCatalogSync('/api/products/?best_seller=true');
  const [categories, setCategories] = useState(Array.isArray(cachedCats) ? cachedCats : []);
  const [bestSellers, setBestSellers] = useState(Array.isArray(cachedBest) ? cachedBest : []);
  const [loading, setLoading] = useState(!(Array.isArray(cachedCats) && Array.isArray(cachedBest)));
  const [slowWake, setSlowWake] = useState(false);
  const [error, setError] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);

  useEffect(() => {
    let active = true;
    const slowTimer = window.setTimeout(() => {
      if (active) setSlowWake(true);
    }, 3500);

    async function load() {
      try {
        const [cats, best] = await Promise.all([
          api.getCategories('', {
            onRefresh: (fresh) => {
              if (active && Array.isArray(fresh)) setCategories(fresh);
            },
          }),
          api.getProducts('best_seller=true', {
            onRefresh: (fresh) => {
              if (active && Array.isArray(fresh)) setBestSellers(fresh);
            },
          }),
        ]);
        if (!active) return;
        setCategories(Array.isArray(cats) ? cats : []);
        setBestSellers(Array.isArray(best) ? best : []);
      } catch (err) {
        if (active && categories.length === 0) {
          setError(err.message || 'Unable to load store catalog.');
        }
      } finally {
        window.clearTimeout(slowTimer);
        if (active) {
          setLoading(false);
          setSlowWake(false);
        }
      }
    }
    load();
    return () => {
      active = false;
      window.clearTimeout(slowTimer);
    };
  }, []);

  return (
    <div>
      {/* 1. Kinetic Pickle Bottle Hero (Reference-inspired scroll choreography) */}
      <PickleBottleHero />

      {/* 2. Categories Section — Warm Off-White (#FAFAF7) directly below the hero */}
      <section
        id="categories"
        className="warm-dot-bg scroll-mt-24 border-t-4 border-[#F4C400] bg-[#FAFAF7] py-14 sm:py-20 lg:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-pta-green/25 bg-pta-green-light px-3 py-1 text-[13px] font-bold uppercase tracking-[0.16em] text-pta-green">
                <Sparkles className="h-3.5 w-3.5" />
                Explore by Craft
              </span>
              <h2 className="mt-2.5 font-display text-3xl font-semibold tracking-tight text-charcoal sm:text-4xl">
                Pickle Categories
              </h2>
              <div className="mt-2.5 h-1 w-14 rounded-full bg-pta-yellow" />
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 rounded-full border border-pta-red/25 bg-white px-4 py-2 text-sm font-bold text-pta-red transition hover:bg-pta-red hover:text-white"
            >
              View Full Catalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {error && (
            <div className="mt-6 rounded-2xl border border-pta-red/20 bg-pta-red-light px-4 py-3 text-sm text-pta-red">
              {error} — make sure the Django API server is running at port 8000.
            </div>
          )}

          {loading ? (
            <div className="mt-10 space-y-4">
              {slowWake && (
                <div className="inline-flex items-center gap-2 rounded-full border border-[#F4C400]/50 bg-[#FFF9DB] px-4 py-1.5 text-xs font-semibold text-[#1F2937]">
                  <span className="h-2 w-2 animate-ping rounded-full bg-[#2E8B31]" />
                  Waking store server for fresh pickle stock — just a moment...
                </div>
              )}
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="flex h-72 animate-pulse flex-col justify-end rounded-3xl border border-gray-200/80 bg-gradient-to-b from-white to-[#EFECE4] p-6 sm:h-80"
                  >
                    <div className="h-5 w-20 rounded-full bg-[#F4C400]/40" />
                    <div className="mt-3 h-7 w-44 rounded-lg bg-gray-300/70" />
                    <div className="mt-2 h-4 w-full rounded bg-gray-200/80" />
                    <div className="mt-1 h-4 w-2/3 rounded bg-gray-200/80" />
                  </div>
                ))}
              </div>
            </div>
          ) : categories.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-dashed border-teak/20 bg-white p-10 text-center text-sm text-teak-muted">
              No active categories found. Add categories from the Admin Dashboard.
            </div>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat, idx) => (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                >
                  <Link
                    to={`/products?category=${cat.slug}`}
                    className="group relative flex h-72 flex-col justify-end overflow-hidden rounded-3xl border-2 border-[#2E8B31]/20 bg-[#1F2937] p-6 shadow-card transition duration-300 hover:-translate-y-1 hover:border-[#F4C400] hover:shadow-jar sm:h-80"
                  >
                    <img
                      src={resolveMediaUrl(cat.image_url)}
                      alt={cat.name}
                      className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110"
                      loading="lazy"
                      decoding="async"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(31,41,55,0.92) 0%, rgba(31,41,55,0.42) 55%, rgba(31,41,55,0.08) 100%)',
                      }}
                    />
                    <div className="relative z-10">
                      <span className="inline-flex rounded-full bg-[#F4C400] px-3 py-1 text-[13px] font-bold uppercase tracking-wider text-[#1F2937] shadow-sm">
                        {cat.product_count} {cat.product_count === 1 ? 'Pickle' : 'Pickles'}
                      </span>
                      <h3 className="mt-2.5 font-display text-2xl font-semibold text-white">
                        {cat.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm text-white/85 sm:text-sm">
                        {cat.description}
                      </p>
                      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#F4C400] transition group-hover:gap-2.5">
                        Shop Category
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Most Selling Products Section — Clean White (#FFFFFF) directly beneath categories */}
      <section id="best-sellers" className="scroll-mt-24 border-y border-gray-200/80 bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pta-red px-3 py-1 text-[13px] font-bold uppercase tracking-[0.16em] text-white shadow-sm">
                <Star className="h-3.5 w-3.5 fill-pta-yellow text-pta-yellow" />
                Customer Favourites
              </span>
              <h2 className="mt-2.5 font-display text-3xl font-semibold tracking-tight text-charcoal sm:text-4xl">
                Most Selling Products
              </h2>
              <div className="mt-2.5 h-1 w-14 rounded-full bg-pta-yellow" />
              <p className="mt-2.5 max-w-xl text-sm text-charcoal-muted">
                Handpicked jars loved across Kerala and India. Curated directly from our store admin dashboard.
              </p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 rounded-full bg-pta-red px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-pta-red-dark"
            >
              Shop Now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-card"
                >
                  <div className="aspect-square animate-pulse bg-[#FAFAF7]" />
                  <div className="space-y-3 border-t border-gray-100 p-5">
                    <div className="h-3.5 w-20 animate-pulse rounded bg-[#2E8B31]/20" />
                    <div className="h-5 w-3/4 animate-pulse rounded bg-gray-200" />
                    <div className="flex gap-1.5">
                      <div className="h-7 w-12 animate-pulse rounded-xl bg-gray-100" />
                      <div className="h-7 w-12 animate-pulse rounded-xl bg-gray-100" />
                      <div className="h-7 w-12 animate-pulse rounded-xl bg-gray-100" />
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="h-6 w-16 animate-pulse rounded bg-gray-200" />
                      <div className="h-9 w-20 animate-pulse rounded-full bg-[#D32027]/20" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : bestSellers.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-teak/20 bg-white p-10 text-center">
              <p className="text-sm text-teak-muted">
                No products are currently flagged as Most Selling. Toggle them on from the{' '}
                <Link to="/admin" className="font-semibold text-pta-red underline">
                  Admin Dashboard
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {bestSellers.map((product, idx) => (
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
      </section>

      {/* Trust Promise Carousel with rich pickle background photography */}
      <TrustCarouselSection />

      {/* Heritage / Founder Story — Warm Off-White (#FAFAF7) */}
      <section id="story" className="scroll-mt-24 bg-warm py-16 sm:py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <div className="overflow-hidden rounded-[2rem] shadow-jar ring-1 ring-black/5">
                <img
                  src="/images/pta-brand.webp"
                  alt="PTA Pickles traditional Kerala preparation with lemon pickle jar and spices"
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <span className="text-sm font-bold uppercase tracking-[0.18em] text-pta-red">
              Our Calicut Heritage
            </span>
            <h2 className="mt-2 font-display text-3xl font-semibold leading-tight text-teak sm:text-4xl">
              Three Decades of Authentic Malabar Pickle Craft
            </h2>
            <p className="mt-4 text-base leading-relaxed text-teak-muted">
              PTA Pickles is a trusted pickle brand from Calicut with over 30 years of experience
              in traditional pickle making. Founded by <strong>Abdusamad PT</strong>, every batch
              is crafted personally with careful attention to fresh produce, roasted Kerala spices,
              gingelly oil, and hygienic packing.
            </p>
            <p className="mt-3 text-base leading-relaxed text-teak-muted">
              From bold Mango, tangy Lemon, and aromatic Garlic pickles to signature Dates &amp;
              Lemon Dates blends, we bring true homemade Malabar warmth to every meal.
            </p>
            <div className="mt-7 flex flex-wrap gap-6 border-t border-teak/10 pt-6">
              <div>
                <div className="font-display text-3xl font-bold text-pta-green">30+</div>
                <div className="text-sm font-medium text-teak-muted">Years of Tradition</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold text-pta-red">100%</div>
                <div className="text-sm font-medium text-teak-muted">Hygienically Packed</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold text-pta-gold">5★</div>
                <div className="text-sm font-medium text-teak-muted">Loved Across Kerala</div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Compact Tree-to-Box Craft Strip */}
        <div className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <span className="text-sm font-bold uppercase tracking-[0.18em] text-pta-green">
                From Tree to Box
              </span>
              <h3 className="mt-1 font-display text-2xl font-semibold text-teak">
                How Every PTA Jar Is Crafted
              </h3>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {TREE_TO_BOX_STAGES.map((stage) => (
              <div
                key={stage.id}
                className="group overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:border-pta-yellow"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-white">
                  <img
                    src={stage.image}
                    alt={stage.imageAlt}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="absolute left-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-pta-yellow text-xs font-bold text-charcoal shadow">
                    {stage.step}
                  </span>
                </div>
                <div className="p-3">
                  <div className="font-display text-sm font-semibold text-charcoal">
                    {stage.title}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ProductDetailModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
}
