import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowDown, ArrowRight, Facebook, Instagram } from 'lucide-react';

const FLAVORS = [
  {
    id: 'mango',
    label: 'Mango',
    headlineTop: 'MANGO',
    headlineBottom: 'PICKLES.',
    tag: 'Pure & Tasty.',
    shortCopy: 'Traditional Kerala mango pickle crafted with fresh raw mangoes & heirloom spices.',
    featureTitle: 'REAL FLAVOUR',
    featureSubtitle: '100% Authentic Calicut Mango Pickle',
    featureBody:
      'Hand-selected raw Kerala mangoes blended with red chilli powder, roasted mustard seeds, fenugreek, turmeric, and pure gingelly oil. Hygienically prepared in small batches with zero shortcuts.',
    jarImage: '/images/jar-mango.webp',
    secondaryJarImage: '/images/jar-lemon.webp',
    secondaryLabel: 'Lemon Pickle',
    swatch: '#2E8B31',
    slug: 'mango-pickle',
  },
  {
    id: 'lemon',
    label: 'Lemon',
    headlineTop: 'LEMON',
    headlineBottom: 'PICKLES.',
    tag: 'Zesty & Bold.',
    shortCopy: 'Sun-ripened tangy lemons cured with red chilli, mustard, and pure gingelly oil.',
    featureTitle: 'TANGY KICK',
    featureSubtitle: 'Traditional Kerala-Style Lemon Pickle',
    featureBody:
      'Juicy cut lemons infused with roasted fenugreek, asafoetida, turmeric, and Kashmiri chilli. A bright, lip-smacking side dish for curd rice, dosa, chapati, and biriyani.',
    jarImage: '/images/jar-lemon.webp',
    secondaryJarImage: '/images/jar-garlic.webp',
    secondaryLabel: 'Garlic Pickle',
    swatch: '#F4C400',
    slug: 'lemon-pickle',
  },
  {
    id: 'garlic',
    label: 'Garlic',
    headlineTop: 'GARLIC',
    headlineBottom: 'PICKLES.',
    tag: 'Rich & Spicy.',
    shortCopy: 'Whole garlic cloves slow-simmered in aromatic Malabar masala & gingelly oil.',
    featureTitle: 'BOLD AROMA',
    featureSubtitle: 'Signature Calicut Garlic Pickle',
    featureBody:
      'Plump fresh garlic cloves soaked in spicy red chilli masala, toasted mustard powder, and golden turmeric. Delivers an unmistakable homemade punch with every warm meal.',
    jarImage: '/images/jar-garlic.webp',
    secondaryJarImage: '/images/jar-mango.webp',
    secondaryLabel: 'Mango Pickle',
    swatch: '#1D3557',
    slug: 'garlic-pickle',
  },
  {
    id: 'lemon-dates',
    label: 'Dates',
    headlineTop: 'DATES',
    headlineBottom: 'PICKLES.',
    tag: 'Sweet & Tangy.',
    shortCopy: 'A Malabar wedding-feast favourite balancing sweet dates, fresh lemon & warm spice.',
    featureTitle: 'ROYAL BLEND',
    featureSubtitle: 'Lemon Dates Pickle — Calicut Classic',
    featureBody:
      'Refreshing lemon tanginess married with naturally sweet dates, ginger, fenugreek, and traditional spices. Loved alongside Malabar biriyani, ghee rice, and chapati.',
    jarImage: '/images/jar-lemon-dates.webp',
    secondaryJarImage: '/images/jar-lemon.webp',
    secondaryLabel: 'Lemon Pickle',
    swatch: '#A8161C',
    slug: 'lemon-dates-pickle',
  },
];

function RotatingPtaStamp() {
  return (
    <div className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
      <motion.svg
        viewBox="0 0 120 120"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 16, ease: 'linear' }}
        className="h-full w-full"
      >
        <defs>
          <path
            id="pta-stamp-circle"
            d="M 60, 60 m -42, 0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
          />
        </defs>
        <text
          fill="#1F2937"
          fillOpacity="0.82"
          fontSize="9.8"
          fontWeight="700"
          letterSpacing="2.8"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          <textPath href="#pta-stamp-circle" startOffset="0%">
            • PURE &amp; TASTY • PTA PICKLES
          </textPath>
        </text>
      </motion.svg>
      <svg
        viewBox="0 0 28 28"
        className="absolute h-6 w-6 text-pta-green sm:h-7 sm:w-7"
        fill="currentColor"
      >
        <path d="M22.5 5.2C14.8 4.4 7.7 8.4 6.1 15.8c-.3 1.4-.3 2.9-.1 4.2l-1.8 1.8a1 1 0 1 0 1.4 1.4l1.8-1.8c1.3.3 2.8.3 4.2 0 7.4-1.6 11.4-8.7 10.9-16.2Zm-13 12.1c1.7-3.4 4.7-6.1 8.4-7.4a1 1 0 1 1 .7 1.9c-3.2 1.1-5.8 3.4-7.3 6.4a1 1 0 1 1-1.8-.9Z" />
      </svg>
    </div>
  );
}

export default function PickleBottleHero() {
  const containerRef = useRef(null);
  const [activeFlavorId, setActiveFlavorId] = useState('mango');
  const flavor = FLAVORS.find((f) => f.id === activeFlavorId) || FLAVORS[0];

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 95,
    damping: 24,
    restDelta: 0.0005,
  });

  // Floating Jar Choreography (right -> left -> center)
  const jarX = useTransform(smooth, [0, 0.38, 0.56, 0.82, 1], ['23vw', '-22vw', '-22vw', '0vw', '0vw']);
  const jarY = useTransform(smooth, [0, 0.42, 0.82, 1], ['1vh', '2vh', '1vh', '1vh']);
  const jarRotate = useTransform(smooth, [0, 0.38, 0.56, 0.82, 1], [14, -12, -12, 0, 0]);
  const jarScale = useTransform(smooth, [0, 0.45, 0.82, 1], [0.98, 1.05, 1.07, 1.07]);

  // Mobile Jar full 3-beat choreography (scaled cleanly for phone screens)
  const mobileJarX = useTransform(
    smooth,
    [0, 0.34, 0.56, 0.82, 1],
    ['13vw', '-15vw', '-15vw', '0vw', '0vw']
  );
  const mobileJarY = useTransform(
    smooth,
    [0, 0.34, 0.56, 0.82, 1],
    ['0vh', '4vh', '4vh', '10vh', '10vh']
  );
  const mobileJarRotate = useTransform(
    smooth,
    [0, 0.34, 0.56, 0.82, 1],
    [11, -11, -11, 0, 0]
  );
  const mobileJarScale = useTransform(
    smooth,
    [0, 0.42, 0.82, 1],
    [1.0, 1.04, 1.12, 1.12]
  );

  // Secondary companion jar — fills Beat 1 composition, drifts downward & fades on scroll!
  const mobileSecondaryX = useTransform(smooth, [0, 0.28, 0.46], ['-16vw', '-24vw', '-32vw']);
  const mobileSecondaryY = useTransform(smooth, [0, 0.28, 0.46], ['7vh', '26vh', '50vh']);
  const mobileSecondaryRotate = useTransform(smooth, [0, 0.28, 0.46], [-15, -24, -32]);
  const mobileSecondaryOpacity = useTransform(smooth, [0, 0.22, 0.4], [1, 0.85, 0]);
  const mobileSecondaryScale = useTransform(smooth, [0, 0.4], [1, 0.86]);

  // Subtle companion jar on desktop Beat 1 (drifts downward & fades as main jar glides left)
  const desktopSecondaryX = useTransform(smooth, [0, 0.32], ['12vw', '5vw']);
  const desktopSecondaryY = useTransform(smooth, [0, 0.32], ['10vh', '42vh']);
  const desktopSecondaryRotate = useTransform(smooth, [0, 0.32], [-14, -26]);
  const desktopSecondaryOpacity = useTransform(smooth, [0, 0.16, 0.3], [0.95, 0.7, 0]);

  // Beat 1
  const beat1Opacity = useTransform(smooth, [0, 0.2, 0.32], [1, 1, 0]);
  const beat1Y = useTransform(smooth, [0, 0.32], [0, -70]);

  // Beat 2
  const beat2Opacity = useTransform(smooth, [0.3, 0.42, 0.58, 0.68], [0, 1, 1, 0]);
  const beat2Y = useTransform(smooth, [0.3, 0.42, 0.68], [55, 0, -45]);

  // Beat 3: Brand Golden Yellow wave (#F4C400) rising from bottom
  const waveY = useTransform(smooth, [0.58, 0.86], ['108%', '-12%']);
  const beat3Opacity = useTransform(smooth, [0.74, 0.88, 1], [0, 1, 1]);
  const mobileBeat3Y = useTransform(smooth, [0.72, 0.88, 1], [36, 0, 0]);
  const leftWordX = useTransform(smooth, [0.72, 0.9], [-60, 0]);
  const rightWordX = useTransform(smooth, [0.72, 0.9], [60, 0]);
  const haloScale = useTransform(smooth, [0.68, 0.9], [0.5, 1]);
  const haloOpacity = useTransform(smooth, [0.68, 0.85], [0, 1]);

  return (
    <section
      ref={containerRef}
      aria-label="PTA Pickles Hero Showcase"
      className="relative h-[260vh] w-full bg-white"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#FAFAF7]">
        {/* Vibrant yet clean studio radial backdrop with subtle logo-color warmth */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 74% 44%, rgba(244, 196, 0, 0.24) 0%, rgba(255, 249, 219, 0.65) 30%, #FFFFFF 64%, #FAFAF7 100%)',
          }}
        />
        {/* Subtle decorative corner glow (soft green & red whispers from logo) */}
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: '#2E8B31' }}
        />
        <div
          className="pointer-events-none absolute -right-24 top-16 h-72 w-72 rounded-full opacity-15 blur-3xl"
          style={{ backgroundColor: '#D32027' }}
        />

        {/* BEAT 3: Rising Brand Golden Yellow Wave (#F4C400) */}
        <motion.div
          style={{ y: waveY }}
          className="pointer-events-none absolute inset-x-0 -bottom-[20vh] top-0 z-10 will-change-transform"
        >
          <svg
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            className="block h-28 w-full -translate-y-[98%] sm:h-40"
          >
            <path
              d="M0,90 C240,160 420,10 720,85 C1020,160 1220,25 1440,85 L1440,160 L0,160 Z"
              fill="#F4C400"
            />
          </svg>
          <div className="h-[140vh] w-full" style={{ backgroundColor: '#F4C400' }} />
        </motion.div>

        {/* Center crisp cream halo behind centered jar in Beat 3 */}
        <motion.div
          style={{ scale: haloScale, opacity: haloOpacity }}
          className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[450px] sm:w-[450px]"
        >
          <div className="h-full w-full rounded-full" style={{ backgroundColor: 'rgba(255,249,219,0.88)' }} />
        </motion.div>

        {/* Content stage */}
        <div className="relative z-20 mx-auto flex h-full max-w-7xl flex-col justify-between px-5 pb-4 pt-20 sm:px-8 sm:pb-8 sm:pt-24 lg:px-12">
          <div className="relative flex flex-1 items-end pb-3 md:items-center md:pb-0">
            {/* BEAT 1: Left Hero Headline + Brand Red CTA */}
            <motion.div
              style={{ opacity: beat1Opacity, y: beat1Y }}
              className="relative z-30 w-full max-w-xl will-change-[transform,opacity]"
            >
              {/* Brand Tags */}
              <div className="mb-3 flex flex-wrap items-center gap-2 sm:mb-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4C400] px-3.5 py-1 text-[13px] font-bold uppercase tracking-[0.2em] text-[#1F2937] shadow-sm">
                  Pure &amp; Tasty
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2E8B31]/40 bg-[#EDF7ED] px-3 py-1 text-[13px] font-bold uppercase tracking-[0.14em] text-[#2E8B31]">
                  <span className="veg-mark !h-3.5 !w-3.5" />
                  100% Pure Veg
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.h1
                  key={flavor.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.32 }}
                  className="font-condensed text-[clamp(3rem,10.5vw,7.8rem)] font-bold uppercase leading-[0.88] tracking-[-0.02em] text-[#1F2937]"
                >
                  {flavor.headlineTop}
                  <br />
                  <span className="text-[#D32027]">{flavor.headlineBottom}</span>
                </motion.h1>
              </AnimatePresence>

              {/* Short subtitle directly under headline — zero jar overlap at any screen width! */}
              <p className="mt-4 max-w-md text-sm font-medium leading-relaxed text-[#4B5563] sm:text-sm md:text-base">
                <strong className="text-[#1D3557]">{flavor.tag}</strong> {flavor.shortCopy}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 rounded-full bg-[#D32027] px-7 py-3 text-sm font-bold text-white shadow-lg shadow-[#D32027]/25 transition hover:scale-[1.02] hover:bg-[#A8161C] sm:py-3.5"
                >
                  Shop Now
                  <ArrowRight className="h-4 w-4" />
                </Link>

                {/* Flavor switcher pills */}
                <div className="flex items-center gap-1 rounded-full border border-gray-200 bg-white/95 p-1.5 shadow-sm">
                  {FLAVORS.map((item) => {
                    const active = item.id === activeFlavorId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveFlavorId(item.id)}
                        title={`Switch bottle to ${item.label} Pickle`}
                        className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-bold transition ${
                          active
                            ? 'bg-[#F4C400] text-[#1F2937] shadow-sm'
                            : 'text-[#4B5563] hover:bg-[#FAFAF7] hover:text-[#1F2937]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: item.swatch }}
                        />
                        <span className="hidden sm:inline">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>

            {/* BEAT 2: Right Editorial Copy (Desktop right, Mobile cleanly docked lower-center with frosted card) */}
            <motion.div
              style={{ opacity: beat2Opacity, y: beat2Y }}
              className="pointer-events-none absolute inset-x-0 bottom-14 mx-auto max-w-md rounded-3xl border border-gray-200/70 bg-white/85 p-5 text-left shadow-sm backdrop-blur-sm will-change-[transform,opacity] md:inset-x-auto md:bottom-auto md:right-[2%] md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none lg:right-[4%]"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-pta-green/30 bg-pta-green-light px-3.5 py-1 text-xs font-bold uppercase tracking-[0.18em] text-pta-green sm:text-[13px]">
                Homemade Heritage · 30+ Years
              </span>
              <h2 className="mt-2.5 font-condensed text-4xl font-bold uppercase leading-[0.94] tracking-tight text-[#1F2937] sm:text-6xl lg:text-7xl">
                {flavor.featureTitle}
              </h2>
              <div className="mt-2.5 h-1 w-14 rounded-full bg-[#F4C400]" />
              <p className="mt-2.5 text-sm font-bold text-[#1D3557] sm:text-sm">
                {flavor.featureSubtitle}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563] sm:text-sm">
                {flavor.featureBody}
              </p>
            </motion.div>

            {/* BEAT 3: Flanking Bold Words around Centered Bottle */}
            <motion.div
              style={{ opacity: beat3Opacity }}
              className="pointer-events-none absolute inset-0 hidden items-center justify-between px-2 sm:px-6 md:flex lg:px-10"
            >
              <motion.span
                style={{ x: leftWordX }}
                className="font-condensed text-[clamp(2.4rem,8vw,6.8rem)] font-bold uppercase leading-none tracking-tight text-charcoal"
              >
                FRESH
              </motion.span>
              <motion.span
                style={{ x: rightWordX }}
                className="font-condensed text-[clamp(2.4rem,8vw,6.8rem)] font-bold uppercase leading-none tracking-tight text-pta-red"
              >
                PICKLES
              </motion.span>
            </motion.div>
            <motion.div
              style={{ opacity: beat3Opacity, y: mobileBeat3Y }}
              className="pointer-events-none absolute inset-x-0 bottom-20 text-center md:hidden"
            >
              <div className="flex items-center justify-center gap-3 font-condensed text-[clamp(2.4rem,12vw,3.4rem)] font-bold uppercase leading-none tracking-tight text-[#1F2937]">
                <motion.span style={{ x: leftWordX }}>FRESH</motion.span>
                <motion.span style={{ x: rightWordX }} className="text-[#D32027]">
                  PICKLES
                </motion.span>
              </div>
            </motion.div>

            {/* BEAT 3: Centered bottom action */}
            <motion.div
              style={{ opacity: beat3Opacity }}
              className="absolute bottom-2 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-center sm:bottom-4"
            >
              <div className="rounded-full bg-pta-red px-4 py-1 text-xs font-bold uppercase tracking-[0.24em] text-white shadow-md">
                PTA · Pure &amp; Tasty
              </div>
              <Link
                to={`/products?search=${encodeURIComponent(flavor.label)}`}
                className="pointer-events-auto inline-flex items-center gap-1.5 text-sm font-bold text-charcoal underline decoration-2 underline-offset-4 transition hover:text-pta-red"
              >
                Shop {flavor.label} Pickle
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </motion.div>
          </div>

          {/* Bottom Corners */}
          <div className="relative z-30 flex items-end justify-between">
            <div className="flex items-center gap-3 text-sm font-semibold text-charcoal">
              <span className="hidden sm:inline">Social media</span>
              <a
                href="https://ptapickles.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-charcoal/25 transition hover:border-pta-red hover:bg-pta-red hover:text-white"
              >
                <Instagram className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://ptapickles.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-charcoal/25 transition hover:border-pta-red hover:bg-pta-red hover:text-white"
              >
                <Facebook className="h-3.5 w-3.5" />
              </a>
            </div>

            <a
              href="#categories"
              className="hidden items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.18em] text-charcoal/80 transition hover:text-pta-red md:inline-flex"
            >
              Scroll to explore
              <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
            </a>

            <div className="scale-75 origin-bottom-right sm:scale-100">
              <RotatingPtaStamp />
            </div>
          </div>
        </div>

        {/* Desktop companion jar (Beat 1 depth layer — drifts down & fades on scroll) */}
        <div className="pointer-events-none absolute inset-0 z-[14] hidden items-center justify-center pt-10 md:flex">
          <motion.div
            style={{
              x: desktopSecondaryX,
              y: desktopSecondaryY,
              rotate: desktopSecondaryRotate,
              opacity: desktopSecondaryOpacity,
            }}
            className="will-change-[transform,opacity]"
          >
            <motion.div
              animate={{ y: [0, 8, 0] }}
              transition={{ repeat: Infinity, duration: 5.2, ease: 'easeInOut' }}
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={flavor.secondaryJarImage}
                  src={flavor.secondaryJarImage}
                  alt={`PTA ${flavor.secondaryLabel}`}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.3 }}
                  className="h-[34vh] max-h-[300px] w-auto select-none object-contain drop-shadow-[0_24px_28px_rgba(31,41,55,0.2)]"
                />
              </AnimatePresence>
            </motion.div>
          </motion.div>
        </div>

        {/* FLOATING CHOREOGRAPHED PTA PICKLE JAR (Desktop) */}
        <div className="pointer-events-none absolute inset-0 z-20 hidden items-center justify-center pt-10 md:flex">
          <motion.div
            style={{ x: jarX, y: jarY, rotate: jarRotate, scale: jarScale }}
            className="relative will-change-transform"
          >
            {/* Brand PTA tag attached to the bottle */}
            <div className="absolute -right-5 top-6 z-20 -rotate-6 rounded-xl border-2 border-pta-green bg-white px-3 py-1.5 shadow-lg">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-pta-green">
                Pure &amp; Tasty
              </div>
              <div className="font-condensed text-xl font-bold leading-none text-pta-red">
                PTA
              </div>
            </div>

            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ repeat: Infinity, duration: 4.4, ease: 'easeInOut' }}
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={flavor.jarImage}
                  src={flavor.jarImage}
                  alt={`PTA ${flavor.label} Pickle Jar`}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.28 }}
                  className="h-[52vh] max-h-[465px] w-auto select-none object-contain drop-shadow-[0_30px_34px_rgba(31,41,55,0.22)]"
                />
              </AnimatePresence>
            </motion.div>
            <div className="mx-auto -mt-3 h-5 w-44 rounded-full bg-charcoal/15 blur-lg" />
          </motion.div>
        </div>

        {/* FLOATING DUAL JARS (Mobile & small tablet — hero jar glides across while companion jar drops down!) */}
        <div className="pointer-events-none absolute inset-x-0 top-[14vh] z-[15] flex justify-center md:hidden">
          {/* Secondary Jar (Lower-left, drifts gracefully downward & fades as you scroll) */}
          <motion.div
            style={{
              x: mobileSecondaryX,
              y: mobileSecondaryY,
              rotate: mobileSecondaryRotate,
              opacity: mobileSecondaryOpacity,
              scale: mobileSecondaryScale,
            }}
            className="absolute will-change-[transform,opacity]"
          >
            <motion.div
              animate={{ y: [0, 7, 0] }}
              transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={flavor.secondaryJarImage}
                  src={flavor.secondaryJarImage}
                  alt={`PTA ${flavor.secondaryLabel}`}
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.28 }}
                  className="h-[25vh] max-h-[215px] w-auto select-none object-contain drop-shadow-[0_20px_24px_rgba(31,41,55,0.22)]"
                />
              </AnimatePresence>
            </motion.div>
            <div className="mx-auto -mt-2 h-3.5 w-24 rounded-full bg-[#1F2937]/15 blur-md" />
          </motion.div>

          {/* Primary Hero Jar (Upper-right, sweeps left, tilts opposite, then centers on golden wave) */}
          <motion.div
            style={{
              x: mobileJarX,
              y: mobileJarY,
              rotate: mobileJarRotate,
              scale: mobileJarScale,
            }}
            className="relative z-10 will-change-transform"
          >
            <motion.div
              animate={{ rotate: [-6, -2, -6] }}
              transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
              className="absolute -right-5 top-2 z-20 rounded-lg border-2 border-[#2E8B31] bg-white px-2.5 py-1 shadow-md"
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E8B31]">
                Pure &amp; Tasty
              </div>
              <div className="font-condensed text-sm font-bold leading-none text-[#D32027]">
                PTA
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ repeat: Infinity, duration: 3.8, ease: 'easeInOut' }}
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={flavor.jarImage}
                  src={flavor.jarImage}
                  alt={`PTA ${flavor.label} Pickle Jar`}
                  initial={{ opacity: 0, scale: 0.9, rotate: -6 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.92, rotate: 6 }}
                  transition={{ duration: 0.28 }}
                  className="h-[29vh] max-h-[248px] w-auto select-none object-contain drop-shadow-[0_26px_30px_rgba(31,41,55,0.26)]"
                />
              </AnimatePresence>
            </motion.div>
            <div className="mx-auto -mt-2 h-4 w-32 rounded-full bg-[#1F2937]/15 blur-md" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
