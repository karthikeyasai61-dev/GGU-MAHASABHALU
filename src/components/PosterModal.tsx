"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { EVENT_CONFIG } from "../../event.config";
import { useLanguage } from "./LanguageProvider";

export function PosterModal() {
  const [open, setOpen] = useState(true);
  const { lang } = useLanguage();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${EVENT_CONFIG.englishTitle} Poster`}
    >
      <div className="relative w-full max-w-lg max-h-[92vh] flex flex-col items-center animate-fade-up">
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close poster"
          className="absolute -top-2 -right-2 sm:top-2 sm:right-2 z-10 w-11 h-11 rounded-full bg-[#B3202A] text-white border-2 border-[#F6C21C] shadow-lg flex items-center justify-center hover:bg-[#7A1424] cursor-pointer"
        >
          <X className="w-6 h-6" />
        </button>

        <picture className="w-full flex justify-center">
          <source media="(max-width: 640px)" srcSet={EVENT_CONFIG.poster.mobile} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={EVENT_CONFIG.poster.desktop}
            alt={`${EVENT_CONFIG.teluguTitle} — ${EVENT_CONFIG.englishTitle}`}
            className="max-h-[78vh] w-auto rounded-2xl border-2 border-[#F6C21C] shadow-2xl object-contain"
          />
        </picture>

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mt-4 w-full max-w-xs min-h-12 px-6 py-3 rounded-xl bg-[#F6C21C] text-[#7A1424] font-bold text-base border-2 border-[#C8962E] shadow-lg hover:bg-[#eab308] cursor-pointer font-telugu"
        >
          {lang === "te" ? "నమోదుకు కొనసాగండి" : "Continue to Portal"}
        </button>
      </div>
    </div>
  );
}
