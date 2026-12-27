import React from 'react';
import { useLocation } from 'react-router-dom';
import { buildWhatsAppChatUrl } from '../lib/api';

export function WhatsAppIcon({ className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.02 3C8.85 3 3.04 8.8 3.04 15.96c0 2.29.6 4.52 1.73 6.49L3 29l6.73-1.76a12.96 12.96 0 0 0 6.29 1.61h.01c7.16 0 12.97-5.8 12.97-12.96C29 8.8 23.19 3 16.02 3Zm0 23.67h-.01a10.74 10.74 0 0 1-5.47-1.5l-.39-.23-4 1.05 1.07-3.9-.25-.4a10.7 10.7 0 0 1-1.64-5.73c0-5.94 4.84-10.78 10.79-10.78 2.88 0 5.59 1.12 7.62 3.16a10.7 10.7 0 0 1 3.15 7.62c0 5.95-4.84 10.71-10.87 10.71Zm5.92-8.06c-.32-.16-1.92-.95-2.22-1.06-.3-.11-.52-.16-.73.16-.22.33-.84 1.06-1.03 1.28-.19.22-.38.24-.7.08-.33-.16-1.37-.51-2.61-1.61-.96-.86-1.62-1.92-1.81-2.25-.19-.32-.02-.5.14-.66.15-.15.33-.38.49-.57.16-.19.22-.33.33-.54.11-.22.05-.41-.03-.57-.08-.16-.73-1.76-1-2.41-.26-.63-.53-.55-.73-.56h-.62c-.22 0-.57.08-.87.41-.3.32-1.14 1.11-1.14 2.71 0 1.6 1.16 3.15 1.33 3.37.16.22 2.29 3.5 5.55 4.91.77.33 1.38.53 1.85.68.78.25 1.49.21 2.05.13.63-.09 1.92-.78 2.19-1.54.27-.76.27-1.41.19-1.54-.08-.14-.3-.22-.62-.38Z" />
    </svg>
  );
}

export default function FloatingWhatsAppButton() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin')) return null;

  return (
    <a
      href={buildWhatsAppChatUrl()}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with PTA Pickles on WhatsApp"
      title="Chat on WhatsApp (+91 9747196573)"
      className="group fixed bottom-5 right-5 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-[#25D366]/35 ring-2 ring-white transition duration-300 hover:scale-110 hover:bg-[#1EBE5D] sm:bottom-6 sm:right-6 sm:h-14 sm:w-14"
      style={{ width: '54px', height: '54px' }}
    >
      <WhatsAppIcon className="h-7 w-7" />
      <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-full bg-[#1F2937] px-3.5 py-1.5 text-sm font-semibold text-white opacity-0 shadow-md transition group-hover:opacity-100 sm:inline-block">
        Chat on WhatsApp
      </span>
    </a>
  );
}
