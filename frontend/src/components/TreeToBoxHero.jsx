import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowDown, ArrowRight, Sparkles } from 'lucide-react';

/**
 * Modular stage configuration for the scroll-driven "Tree-to-Box" hero sequence.
 * Swap any `image` path, pass an `imageSequence` array for multi-frame playback,
 * or provide a custom `svgSlot` render function to plug in bespoke art/frames later.
 */
export const TREE_TO_BOX_STAGES = [
  {
    id: 'pluck',
    step: '01',
    tag: 'From Malabar Orchards',
    title: 'Raw Mango Plucked Fresh',
    caption:
      'Every jar begins at dawn in Calicut, where crisp, tender green mangoes are hand-selected right off the branch.',
    accent: '#1D5C2E',
    image: '/images/story/01-pluck.webp',
    imageAlt: 'Hand plucking a fresh dewy green raw Kerala mango from a tree',
    imageSequence: null,
    svgSlot: null,
  },
  {
    id: 'slice',
    step: '02',
    tag: 'Traditional Spice Craft',
    title: 'Sliced & Dressed with Spices',
    caption:
      'Uniform mango cubes meet sun-dried Kashmiri chilli, golden turmeric, roasted mustard, fenugreek, and fragrant curry leaves.',
    accent: '#C98A1C',
    image: '/images/story/02-slice.webp',
    imageAlt: 'Raw green mango cubes on a teak board surrounded by Kerala spices in brass bowls',
    imageSequence: null,
    svgSlot: null,
  },
  {
    id: 'cook',
    step: '03',
    tag: '30+ Years Recipe',
    title: 'Slow-Blended in a Traditional Pot',
    caption:
      'Simmered gently in a dark bronze uruli with pure gingelly oil and garlic until every wedge absorbs deep heirloom warmth.',
    accent: '#B8221A',
    image: '/images/story/03-cook.webp',
    imageAlt: 'Richly spiced mango pickle stirred with a wooden ladle inside a traditional clay pot',
    imageSequence: null,
    svgSlot: null,
  },
  {
    id: 'jar',
    step: '04',
    tag: 'Hygienically Packed',
    title: 'Filled & Sealed in Glass Jars',
    caption:
      'Spooned warm into spotless glass jars and capped tightly with our signature red lid to lock in aroma and tang.',
    accent: '#901912',
    image: '/images/story/04-jar.webp',
    imageAlt: 'Glass jar being filled with glistening mango pickle beside a sealed red-lid jar',
    imageSequence: null,
    svgSlot: null,
  },
  {
    id: 'box',
    step: '05',
    tag: 'Delivered Across India',
    title: 'Packed & Tagged PTA Pickles',
    caption:
      'Cushioned carefully inside corrugated kraft boxes and tagged PTA Pickles — ready to travel from our Calicut kitchen to your table.',
    accent: '#144220',
    image: '/images/story/05-box.webp',
    imageAlt: 'Shipping box packed with two red-lid pickle jars tagged PTA Pickles',
    imageSequence: null,
    svgSlot: null,
  },
];

function StageVisual({ stage, progress, index, total }) {
  const start = index / total;
  const end = (index + 1) / total;
  const fadeInStart = index === 0 ? -0.1 : Math.max(0, start - 0.08);
  const fadeOutEnd = index === total - 1 ? 1.1 : Math.min(1, end + 0.06);

  const opacity = useTransform(
    progress,
    index === 0
      ? [0, Math.max(0.01, end - 0.06), fadeOutEnd]
      : index === total - 1
        ? [fadeInStart, start + 0.04, 1]
        : [fadeInStart, start + 0.04, Math.max(start + 0.05, end - 0.06), fadeOutEnd],
    index === 0 ? [1, 1, 0] : index === total - 1 ? [0, 1, 1] : [0, 1, 1, 0]
  );

  const scale = useTransform(progress, [fadeInStart, fadeOutEnd], [1.08, 1.0]);
  const y = useTransform(progress, [fadeInStart, fadeOutEnd], ['2%', '-2%']);

  return (
    <motion.div
      style={{ opacity }}
      className="absolute inset-0 overflow-hidden will-change-[opacity,transform]"
    >
      {stage.svgSlot ? (
        <div className="h-full w-full">{stage.svgSlot(progress)}</div>
      ) : (
        <motion.img
          src={stage.image}
          alt={stage.imageAlt}
          style={{ scale, y }}
          className="h-full w-full object-cover will-change-transform"
          loading={index === 0 ? 'eager' : 'lazy'}
        />
      )}
      {/* Editorial gradient scrim for crisp text legibility on any photo */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#160F09]/85 via-[#160F09]/30 to-[#160F09]/35" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#160F09]/70 via-transparent to-transparent" />
    </motion.div>
  );
}

export default function TreeToBoxHero({ stages = TREE_TO_BOX_STAGES }) {
  const containerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  const railWidth = useTransform(smoothProgress, [0, 1], ['0%', '100%']);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const idx = Math.min(stages.length - 1, Math.max(0, Math.floor(latest * stages.length)));
    setActiveIndex(idx);
  });

  const jumpToStage = (idx) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const docTop = window.scrollY + rect.top;
    const scrollable = containerRef.current.offsetHeight - window.innerHeight;
    const targetY = docTop + scrollable * ((idx + 0.35) / stages.length);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  const activeStage = stages[activeIndex];

  return (
    <section
      ref={containerRef}
      aria-label="Tree to Box Story"
      className="relative h-[420vh] w-full bg-[#160F09]"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Stacked crossfading stage visuals */}
        {stages.map((stage, idx) => (
          <StageVisual
            key={stage.id}
            stage={stage}
            progress={smoothProgress}
            index={idx}
            total={stages.length}
          />
        ))}

        {/* Top hairline progress rail */}
        <div className="absolute left-0 right-0 top-0 z-20 h-1 bg-white/15">
          <motion.div
            style={{ width: railWidth }}
            className="h-full bg-gradient-to-r from-pta-green via-pta-gold to-pta-red"
          />
        </div>

        {/* Hero overlay content */}
        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-between px-4 pb-8 pt-24 sm:px-6 sm:pb-12 lg:px-8">
          {/* Top badge */}
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/35 px-4 py-1.5 text-sm font-semibold uppercase tracking-[0.16em] text-amber-100 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Calicut, Kerala · Est. 30+ Years
            </div>
            <a
              href="#categories"
              className="hidden items-center gap-1.5 rounded-full border border-white/25 bg-black/30 px-3.5 py-1.5 text-sm font-medium text-white/90 backdrop-blur-md transition hover:bg-white/20 sm:inline-flex"
            >
              Skip Story
              <ArrowDown className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Center-bottom narrative block */}
          <div className="grid items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStage.id}
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="mb-3 flex items-center gap-3">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white shadow-lg"
                      style={{ backgroundColor: activeStage.accent }}
                    >
                      {activeStage.step}
                    </span>
                    <span className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-200">
                      {activeStage.tag}
                    </span>
                  </div>
                  <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-6xl">
                    {activeStage.title}
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-amber-50/90 sm:text-base lg:text-lg">
                    {activeStage.caption}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 rounded-full bg-pta-red px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-black/30 transition hover:bg-pta-red-dark"
                >
                  Shop Authentic Pickles
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#best-sellers"
                  className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
                >
                  Most Selling
                </a>
              </div>
            </div>

            {/* Interactive Tree-to-Box Stage Rail */}
            <div className="lg:col-span-5 lg:flex lg:justify-end">
              <div className="rounded-2xl border border-white/20 bg-black/40 p-3 backdrop-blur-md sm:p-4">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/75">
                    Tree-to-Box Journey
                  </span>
                  <span className="text-[13px] font-medium text-amber-200">
                    {activeStage.step} / 0{stages.length}
                  </span>
                </div>
                <div className="flex gap-1.5 sm:flex-col sm:gap-1">
                  {stages.map((stage, idx) => {
                    const isActive = idx === activeIndex;
                    const isDone = idx < activeIndex;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => jumpToStage(idx)}
                        className={`group flex flex-1 items-center gap-2.5 rounded-xl px-2 py-2 text-left transition sm:px-3 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'text-white/65 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                            isActive
                              ? 'bg-pta-red text-white scale-110'
                              : isDone
                                ? 'bg-pta-green text-white'
                                : 'bg-white/15 text-white/75'
                          }`}
                        >
                          {stage.step}
                        </span>
                        <span className="hidden truncate text-sm font-medium sm:inline">
                          {stage.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[13px] text-white/70 sm:hidden">
                  <ArrowDown className="h-3 w-3 animate-bounce" />
                  Scroll to watch the craft unfold
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
