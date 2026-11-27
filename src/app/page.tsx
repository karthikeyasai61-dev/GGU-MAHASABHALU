"use client";

import Link from "next/link";
import { CalendarDays, MapPin, Search, UserPlus, ExternalLink, Phone } from "lucide-react";
import { CATEGORIES, EVENT_CONFIG } from "../../event.config";
import { SiteHeader } from "@/components/SiteHeader";
import { PosterModal } from "@/components/PosterModal";
import { useLanguage } from "@/components/LanguageProvider";

export default function HomePage() {
  const { lang } = useLanguage();
  const isTe = lang === "te";

  return (
    <div className="min-h-screen flex flex-col">
      <PosterModal />
      <SiteHeader />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#7A1424] via-[#961922] to-[#B3202A] text-[#FBF4E4] border-b-4 border-[#F6C21C]">
        {/* Full Rotating Mandala Flower at Center */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] sm:w-[520px] sm:h-[520px] opacity-15"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mandala.png"
            alt=""
            className="w-full h-full object-contain animate-spin-slow"
          />
        </div>

        {/* Rotating Half-Mandala Flowers on Left & Right */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-1/2 -translate-y-1/2 -left-[150px] sm:-left-[210px] w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] opacity-30"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mandala.png"
            alt=""
            className="w-full h-full object-contain animate-spin-slow"
          />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-1/2 -translate-y-1/2 -right-[150px] sm:-right-[210px] w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] opacity-30"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mandala.png"
            alt=""
            className="w-full h-full object-contain animate-spin-slow-reverse"
          />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 py-10 sm:py-16 text-center space-y-6 animate-fade-up">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F6C21C]/15 border border-[#F6C21C] text-[#F6C21C] text-xs sm:text-sm font-semibold font-telugu">
            {isTe
              ? `${EVENT_CONFIG.dates.day1.teluguDateText} & ${EVENT_CONFIG.dates.day2.teluguDateText}`
              : `${EVENT_CONFIG.dates.day1.dateText} & ${EVENT_CONFIG.dates.day2.dateText}`}
          </div>

          {isTe ? (
            <>
              <h1 className="font-telugu-title text-4xl sm:text-6xl text-[#F6C21C] leading-tight drop-shadow">
                {EVENT_CONFIG.teluguTitle}
              </h1>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {EVENT_CONFIG.englishTitle}
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-normal text-[#F6C21C] drop-shadow-md">
                {EVENT_CONFIG.englishTitle}
              </h1>
              <p className="font-telugu-title text-2xl sm:text-4xl text-white/95">
                {EVENT_CONFIG.teluguTitle}
              </p>
            </>
          )}

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-[#FBF4E4]/90">
            {EVENT_CONFIG.venue.name}, {EVENT_CONFIG.venue.area}
          </p>

          {/* Organiser Logos */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            {EVENT_CONFIG.organisers.map((org) => (
              <div
                key={org.name}
                className="flex items-center gap-2.5 bg-[#FBF4E4]/10 border border-[#C8962E]/60 rounded-xl px-3.5 py-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={org.logo}
                  alt={org.name}
                  className="w-9 h-9 rounded-lg bg-[#FBF4E4] p-0.5 object-contain"
                />
                <div className="text-left">
                  <div className="text-xs font-bold text-[#F6C21C] font-telugu">
                    {isTe ? org.teluguName : org.name}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Primary CTAs */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-14 px-8 py-4 rounded-xl bg-[#F6C21C] text-[#7A1424] font-extrabold text-lg border-2 border-white shadow-xl hover:bg-[#eab308] transition-transform active:scale-[0.99] font-telugu"
            >
              <UserPlus className="w-5 h-5" />
              {isTe ? "ఇప్పుడే నమోదు చేసుకోండి" : "Register Now"}
            </Link>

            <Link
              href="/find-pass"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-14 px-7 py-4 rounded-xl bg-white/10 text-white font-semibold text-base border-2 border-[#F6C21C]/70 hover:bg-white/20 transition-colors font-telugu"
            >
              <Search className="w-5 h-5" />
              {isTe ? "నా పాస్ కనుగొనండి" : "Find My Pass"}
            </Link>
          </div>
        </div>
      </section>

      {/* Dates & Categories */}
      <main className="max-w-5xl mx-auto w-full px-4 py-10 space-y-12 flex-1">
        <section className="grid sm:grid-cols-2 gap-4">
          {[EVENT_CONFIG.dates.day1, EVENT_CONFIG.dates.day2].map((d) => (
            <div
              key={d.id}
              className="rounded-2xl bg-white border-2 border-[#C8962E]/70 p-5 shadow-sm flex items-start gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-[#7A1424] text-[#F6C21C] flex items-center justify-center shrink-0">
                <CalendarDays className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#B3202A] font-telugu">
                  {isTe ? d.teluguLabel : d.label}
                </div>
                <div className="text-lg font-bold text-[#7A1424] mt-0.5 font-telugu">
                  {isTe ? d.teluguDateText : d.dateText}
                </div>
                <div className="text-sm text-[#2A0E12]/80">{d.timings}</div>
              </div>
            </div>
          ))}
        </section>

        {/* Registration Categories */}
        <section className="space-y-4">
          <div className="text-center space-y-1">
            <h2 className="font-telugu text-2xl sm:text-3xl font-bold text-[#7A1424]">
              {isTe ? "నమోదు విభాగాలు" : "Registration Categories"}
            </h2>
            <p className="text-sm text-[#2A0E12]/75 font-telugu">
              {isTe
                ? "మీ తక్షణ QR డిజిటల్ ఐడీ పాస్ పొందడానికి మీ విభాగాన్ని ఎంచుకోండి."
                : "Select your category to generate your instant QR Digital ID Pass."}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.code}
                href={`/register?category=${cat.code}`}
                className="group rounded-2xl bg-white border-2 border-[#C8962E]/60 p-5 hover:border-[#B3202A] hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="inline-block text-xs font-mono font-bold px-2.5 py-1 rounded-md bg-[#FBF4E4] text-[#B3202A] border border-[#C8962E]/50">
                    {cat.code}
                  </span>
                  <h3 className="font-telugu text-lg font-bold text-[#7A1424] mt-2 group-hover:text-[#B3202A]">
                    {isTe ? cat.teluguLabel : cat.englishLabel}
                  </h3>
                  <p className="text-xs text-[#2A0E12]/70 mt-1.5 font-telugu">
                    {isTe ? cat.teluguDescription : cat.description}
                  </p>
                </div>
                <div className="text-xs font-bold text-[#B3202A] font-telugu">
                  {isTe ? "నమోదు చేసుకోండి →" : "Register →"}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Patrons & Leadership */}
        <section className="rounded-2xl bg-gradient-to-b from-[#7A1424] to-[#961922] border-2 border-[#C8962E] p-6 sm:p-8 shadow-md text-center space-y-6">
          <div className="space-y-1">
            <h2 className="font-telugu text-2xl sm:text-3xl font-bold text-[#F6C21C]">
              {isTe ? "ముఖ్య పోషకులు & నాయకత్వం" : "Patrons & Leadership"}
            </h2>
            <p className="text-xs sm:text-sm text-[#FBF4E4]/85">
              {EVENT_CONFIG.organisersLine}
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 items-center">
            {/* Left Patron */}
            <div className="order-2 sm:order-1 flex flex-col items-center space-y-3 bg-[#2A0E12]/25 border border-[#C8962E]/50 rounded-2xl p-5">
              <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-[#F6C21C] shadow-lg bg-[#FDE4C3]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/patrons/ravivarma.jpg"
                  alt="Sri Ravivarma Kalidindi"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div>
                <h3 className="font-telugu text-base font-bold text-[#F6C21C]">
                  {isTe ? "శ్రీ రవివర్మ కలిదిండి" : "Sri Ravivarma Kalidindi"}
                </h3>
                <p className="text-xs text-[#FBF4E4]/85 mt-1 font-telugu">
                  {isTe
                    ? "మేనేజింగ్ డైరెక్టర్, కిమ్స్, అమలాపురం · పూర్వపు శాసనమండలి సభ్యులు"
                    : "Managing Director, KIMS Amalapuram · Former MLC"}
                </p>
              </div>
            </div>

            {/* Center Chief Patron */}
            <div className="order-1 sm:order-2 flex flex-col items-center space-y-3 bg-[#2A0E12]/35 border-2 border-[#F6C21C] rounded-2xl p-6 shadow-xl sm:-my-2">
              <div className="w-36 h-36 rounded-full overflow-hidden border-4 border-[#F6C21C] shadow-xl bg-[#FDE4C3]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/patrons/chaitanya-raju.jpg"
                  alt="Sri K.V.V. Satyanarayana Raju (Sri Chaitanya Raju)"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div>
                <h3 className="font-telugu text-lg font-extrabold text-[#F6C21C]">
                  {isTe
                    ? "శ్రీ కె.వి.వి. సత్యనారాయణ రాజు (శ్రీ చైతన్య రాజు)"
                    : "Sri K.V.V. Satyanarayana Raju (Sri Chaitanya Raju)"}
                </h3>
                <p className="text-xs text-[#FBF4E4]/90 mt-1.5 leading-relaxed font-telugu">
                  {isTe
                    ? "ఫౌండర్ & ఛాన్సలర్, గోదావరి గ్లోబల్ యూనివర్సిటీ · ఫౌండర్ & చైర్మన్, చైతన్య గ్రూప్, కిమ్స్, గైట్ ఇన్‌స్టిట్యూషన్స్"
                    : "Founder & Chancellor, Godavari Global University · Founder & Chairman, Chaitanya Group, KIMS & GIET Institutions"}
                </p>
              </div>
            </div>

            {/* Right Patron */}
            <div className="order-3 flex flex-col items-center space-y-3 bg-[#2A0E12]/25 border border-[#C8962E]/50 rounded-2xl p-5">
              <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-[#F6C21C] shadow-lg bg-[#FDE4C3]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/patrons/sashivarma.jpg"
                  alt="Sri Sashivarma Kalidindi"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div>
                <h3 className="font-telugu text-base font-bold text-[#F6C21C]">
                  {isTe ? "శ్రీ శశివర్మ కలిదిండి" : "Sri Sashivarma Kalidindi"}
                </h3>
                <p className="text-xs text-[#FBF4E4]/85 mt-1 font-telugu">
                  {isTe
                    ? "ప్రెసిడెంట్ & ప్రో-ఛాన్సలర్, గోదావరి గ్లోబల్ యూనివర్సిటీ"
                    : "President & Pro-Chancellor, Godavari Global University"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Venue & Map */}
        <section className="rounded-2xl bg-white border-2 border-[#C8962E] overflow-hidden shadow-sm">
          <div className="grid md:grid-cols-2">
            <div className="p-6 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B3202A] font-telugu">
                <MapPin className="w-4 h-4" /> {isTe ? "వేదిక" : "Venue"}
              </div>
              <h2 className="text-2xl font-bold text-[#7A1424]">
                {EVENT_CONFIG.venue.name}
              </h2>
              <p className="text-sm text-[#2A0E12]/80 leading-relaxed">
                {EVENT_CONFIG.venue.fullAddress}
              </p>
              <div className="space-y-2 pt-2">
                {EVENT_CONFIG.contacts.map((c) => (
                  <div key={c.label} className="flex items-center gap-2 text-sm">
                    <Phone className="w-4 h-4 text-[#B3202A]" />
                    <span className="font-semibold text-[#7A1424] font-telugu">
                      {isTe ? c.teluguLabel : c.label}:
                    </span>
                    <span>{c.phone}</span>
                  </div>
                ))}
              </div>
              <a
                href={EVENT_CONFIG.venue.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-xl bg-[#B3202A] text-white font-semibold text-sm border border-[#F6C21C] hover:bg-[#7A1424] font-telugu"
              >
                {isTe ? "గూగుల్ మ్యాప్స్‌లో చూడండి" : "Open in Google Maps"}{" "}
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
            <div className="min-h-[260px] bg-[#FBF4E4] border-t md:border-t-0 md:border-l border-[#C8962E]/50">
              <iframe
                title="Event Venue Map"
                src={EVENT_CONFIG.venue.googleMapsEmbedUrl}
                className="w-full h-full min-h-[260px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#7A1424] text-[#FBF4E4]/90 border-t-4 border-[#F6C21C] py-6 px-4 text-center text-xs sm:text-sm space-y-1">
        <div className="font-semibold text-[#F6C21C]">
          {EVENT_CONFIG.organisersLine}
        </div>
        <div>
          {isTe ? EVENT_CONFIG.teluguTitle : EVENT_CONFIG.englishTitle}
        </div>
      </footer>
    </div>
  );
}
