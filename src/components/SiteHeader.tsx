"use client";

import Link from "next/link";
import { Languages } from "lucide-react";
import { EVENT_CONFIG } from "../../event.config";
import { useLanguage } from "./LanguageProvider";

export function SiteHeader() {
  const { lang, setLang } = useLanguage();

  return (
    <header className="no-print sticky top-0 z-40 bg-[#7A1424] text-[#FBF4E4] border-b-4 border-[#F6C21C] shadow-md">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2 sm:gap-3">
        <Link href="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={EVENT_CONFIG.eventEmblem}
            alt={EVENT_CONFIG.englishTitle}
            className="w-10 h-10 rounded-full shrink-0 border border-[#F6C21C]"
          />
          <div className="min-w-0">
            {lang === "te" ? (
              <>
                <div className="font-telugu-title text-xl sm:text-2xl text-[#F6C21C] leading-tight truncate">
                  {EVENT_CONFIG.teluguTitle}
                </div>
                <div className="text-[11px] sm:text-xs font-medium text-[#FBF4E4]/85 truncate">
                  {EVENT_CONFIG.englishTitle}
                </div>
              </>
            ) : (
              <>
                <div className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F6C21C] leading-tight truncate">
                  {EVENT_CONFIG.englishTitle}
                </div>
                <div className="font-telugu text-xs text-[#FBF4E4]/85 truncate">
                  {EVENT_CONFIG.teluguTitle}
                </div>
              </>
            )}
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 text-xs sm:text-sm font-medium">
          {/* Language Switcher */}
          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex items-center rounded-lg bg-[#2A0E12]/40 border border-[#C8962E]/70 p-0.5"
          >
            <Languages className="w-3.5 h-3.5 text-[#F6C21C] ml-1.5 mr-1 hidden sm:block" />
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                lang === "en"
                  ? "bg-[#F6C21C] text-[#7A1424]"
                  : "text-[#FBF4E4]/80 hover:text-white"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang("te")}
              className={`px-2 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer font-telugu ${
                lang === "te"
                  ? "bg-[#F6C21C] text-[#7A1424]"
                  : "text-[#FBF4E4]/80 hover:text-white"
              }`}
            >
              తెలుగు
            </button>
          </div>

          <Link
            href="/register"
            className="px-2.5 sm:px-3 py-2 rounded-lg bg-[#B3202A] border border-[#F6C21C] text-white hover:bg-[#961922] transition-colors font-telugu"
          >
            {lang === "te" ? "నమోదు" : "Register"}
          </Link>
          <Link
            href="/find-pass"
            className="px-2.5 sm:px-3 py-2 rounded-lg hover:bg-white/10 text-[#FBF4E4] transition-colors font-telugu"
          >
            {lang === "te" ? "పాస్" : "Find Pass"}
          </Link>
          <Link
            href="/scan"
            className="hidden md:inline-block px-2.5 py-2 rounded-lg hover:bg-white/10 text-[#FBF4E4]/80 transition-colors"
          >
            {lang === "te" ? "స్కాన్" : "Scan"}
          </Link>
          <Link
            href="/admin"
            className="hidden md:inline-block px-2.5 py-2 rounded-lg hover:bg-white/10 text-[#FBF4E4]/80 transition-colors"
          >
            {lang === "te" ? "అడ్మిన్" : "Admin"}
          </Link>
        </nav>
      </div>
    </header>
  );
}
