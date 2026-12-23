/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Neutral Canvas */
        parchment: '#FFFFFF',
        warm: '#FAFAF7',
        sand: '#FAFAF7',
        /* Primary — Brand Red */
        'pta-red': {
          DEFAULT: '#D32027',
          dark: '#A8161C',
          light: '#FDECEC',
        },
        /* Secondary — Golden Yellow */
        'pta-yellow': {
          DEFAULT: '#F4C400',
          dark: '#D4A900',
          light: '#FFF9DB',
        },
        'pta-gold': {
          DEFAULT: '#F4C400',
          dark: '#D4A900',
          light: '#FFF9DB',
        },
        /* Tertiary — Fresh Green */
        'pta-green': {
          DEFAULT: '#2E8B31',
          dark: '#226B25',
          lime: '#7CB342',
          light: '#EDF7ED',
        },
        /* Optional Navy Accent */
        'pta-navy': {
          DEFAULT: '#1D3557',
          dark: '#142640',
        },
        /* Typography */
        teak: {
          DEFAULT: '#1F2937',
          muted: '#4B5563',
        },
        charcoal: {
          DEFAULT: '#1F2937',
          muted: '#4B5563',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        condensed: ['"Oswald"', '"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        jar: '0 22px 45px -18px rgba(31, 41, 55, 0.24)',
        card: '0 8px 26px -14px rgba(31, 41, 55, 0.14)',
      },
    },
  },
  plugins: [],
};
