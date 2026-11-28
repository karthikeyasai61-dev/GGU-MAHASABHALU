"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { CalendarPlus, Download, ExternalLink, MailCheck, MapPin, Share2 } from "lucide-react";
import { EVENT_CONFIG, type CategoryCode } from "../../../../event.config";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ResponsiveIdCard,
  renderElementToPngUnder400KB,
  type IdCardData,
} from "@/components/IdCardCanvas";
import { Button } from "@/components/ui/button";

interface PassApiResponse {
  registration: {
    code: string;
    category: CategoryCode;
    qrToken: string;
    name: string;
    email: string | null;
    cardDetailsLine: string;
    cardFromLine: string;
    emailStatus: string;
    cardEmailSent: boolean;
  };
  photoDataUrl: string;
}

function PassContent() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const { lang } = useLanguage();
  const isTe = lang === "te";

  const code = decodeURIComponent(params.code || "").toUpperCase();
  const token = searchParams.get("token") || "";
  const isNew = searchParams.get("new") === "1";

  const [data, setData] = useState<PassApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);
  const [geoCheckInMsg, setGeoCheckInMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [checkingIn, setCheckingIn] = useState(false);
  const [emailState, setEmailState] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const emailTriggeredRef = useRef(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/pass", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, token }),
        });
        const raw = await res.text();
        const json = raw ? JSON.parse(raw) : {};
        if (!res.ok) throw new Error(json.error || "Could not load pass");
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load pass");
      } finally {
        setLoading(false);
      }
    }
    if (code && token) {
      load();
    } else {
      setError("Missing pass token. Use Find My Pass to retrieve your card.");
      setLoading(false);
    }
  }, [code, token]);

  useEffect(() => {
    if (
      !data ||
      !isNew ||
      !data.registration.email ||
      data.registration.cardEmailSent ||
      emailTriggeredRef.current
    ) {
      return;
    }
    emailTriggeredRef.current = true;

    const timer = setTimeout(async () => {
      if (!exportRef.current) return;
      try {
        setEmailState("Sending your ID pass to email...");
        const blob = await renderElementToPngUnder400KB(exportRef.current);
        const fd = new FormData();
        fd.append("code", data.registration.code);
        fd.append("token", data.registration.qrToken);
        fd.append("file", blob, `${data.registration.code}.png`);

        const res = await fetch("/api/send-card", {
          method: "POST",
          body: fd,
        });
        if (res.ok) {
          setEmailState(`Pass emailed to ${data.registration.email}`);
        } else {
          setEmailState("Email queued (backup link will be sent shortly).");
        }
      } catch {
        setEmailState("Email queued (backup link will be sent shortly).");
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [data, isNew]);

  async function handleDownloadPng() {
    if (!exportRef.current || !data) return;
    setDownloadMsg(null);
    const gateRes = await fetch("/api/pass/download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: data.registration.code,
        token: data.registration.qrToken,
      }),
    });
    const gateJson = await gateRes.json().catch(() => ({}));
    if (!gateRes.ok) {
      setDownloadMsg(
        gateJson.error || "Pass PNG already downloaded once today. Only 1 download per day is allowed."
      );
      return;
    }

    const blob = await renderElementToPngUnder400KB(exportRef.current);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.registration.code}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadIcs() {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//TM27//Mahasabhalu//EN",
      "BEGIN:VEVENT",
      `SUMMARY:${EVENT_CONFIG.englishTitle} (${EVENT_CONFIG.teluguTitle})`,
      "DTSTART;VALUE=DATE:20270213",
      "DTEND;VALUE=DATE:20270215",
      `LOCATION:${EVENT_CONFIG.venue.name}, ${EVENT_CONFIG.venue.fullAddress}`,
      `DESCRIPTION:Pass Code: ${code}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "TM27-Mahasabhalu.ics";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDay2GeoCheckIn() {
    if (!data) return;
    if (!navigator.geolocation) {
      setGeoCheckInMsg({
        type: "err",
        text: isTe
          ? "మీ బ్రౌజర్‌లో లొకేషన్ సపోర్ట్ లేదు."
          : "Geolocation is not supported by your browser.",
      });
      return;
    }

    setCheckingIn(true);
    setGeoCheckInMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/attendance/self-checkin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code: data.registration.code,
              token: data.registration.qrToken,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            }),
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) {
            setGeoCheckInMsg({
              type: "err",
              text: json.error || "Check-in failed",
            });
          } else {
            setGeoCheckInMsg({
              type: "ok",
              text: isTe
                ? `రెండవ రోజు హాజరు నమోదైంది! (వేదిక నుండి ${json.distanceMeters}m)`
                : `Marked Attended for Day 2! (Verified ${json.distanceMeters}m from venue)`,
            });
          }
        } catch {
          setGeoCheckInMsg({ type: "err", text: "Network error during check-in." });
        } finally {
          setCheckingIn(false);
        }
      },
      (geoErr) => {
        setCheckingIn(false);
        setGeoCheckInMsg({
          type: "err",
          text:
            geoErr.message ||
            "Please allow location access to verify you are at the event venue.",
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  const cardData: IdCardData | null = data
    ? {
        code: data.registration.code,
        category: data.registration.category,
        qrToken: data.registration.qrToken,
        name: data.registration.name,
        cardDetailsLine: data.registration.cardDetailsLine,
        cardFromLine: data.registration.cardFromLine,
        photoDataUrl: data.photoDataUrl,
      }
    : null;

  const shareText = data
    ? encodeURIComponent(
        `I registered for ${EVENT_CONFIG.teluguTitle} (${EVENT_CONFIG.englishTitle})! Pass Code: ${data.registration.code}. Dates: ${EVENT_CONFIG.dates.day1.dateText} & ${EVENT_CONFIG.dates.day2.dateText} at ${EVENT_CONFIG.venue.shortLine}.`
      )
    : "";

  return (
    <main className="max-w-4xl mx-auto w-full px-4 py-8 flex-1 space-y-8">
      {loading && (
        <div className="text-center py-16 text-[#7A1424] font-semibold">
          {isTe ? "మీ డిజిటల్ ఐడీ పాస్ లోడ్ అవుతోంది..." : "Loading your Digital ID Pass..."}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-red-50 border-2 border-red-300 p-6 text-center text-red-800 font-semibold">
          {error}
        </div>
      )}

      {cardData && data && (
        <div className="space-y-8 animate-fade-up">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold font-telugu">
              {isTe ? "నమోదు విజయవంతం" : "Registration Confirmed"}
            </div>
            <h1 className="font-telugu text-2xl sm:text-3xl font-bold text-[#7A1424]">
              {isTe ? "మీ డిజిటల్ ఐడీ పాస్" : "Your Digital ID Pass"}
            </h1>
            {emailState && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A1424]">
                <MailCheck className="w-4 h-4 text-emerald-700" /> {emailState}
              </p>
            )}
          </div>

          <ResponsiveIdCard data={cardData} exportRef={exportRef} />

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={handleDownloadPng} className="font-telugu">
              <Download className="w-5 h-5" />{" "}
              {isTe ? "PNG డౌన్‌లోడ్ (రోజుకు 1 సారి)" : "Download PNG (1/Day)"}
            </Button>

            <a
              href={`https://wa.me/?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-14 px-6 py-3.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 shadow-sm font-telugu"
            >
              <Share2 className="w-5 h-5" />{" "}
              {isTe ? "వాట్సాప్‌లో షేర్" : "Share on WhatsApp"}
            </a>

            <Button variant="secondary" size="lg" onClick={handleDownloadIcs} className="font-telugu">
              <CalendarPlus className="w-5 h-5" />{" "}
              {isTe ? "క్యాలెండర్‌కు జోడించు" : "Add to Calendar"}
            </Button>

            <Button
              variant="outline"
              size="lg"
              disabled={checkingIn}
              onClick={handleDay2GeoCheckIn}
              className="font-telugu"
            >
              <MapPin className="w-5 h-5" />{" "}
              {checkingIn
                ? isTe
                  ? "లొకేషన్ తనిఖీ చేస్తోంది..."
                  : "Checking Location..."
                : isTe
                  ? "2వ రోజు హాజరు (లొకేషన్ ద్వారా)"
                  : "Day 2 Venue Check-In"}
            </Button>
          </div>

          {geoCheckInMsg && (
            <div
              className={`max-w-lg mx-auto p-3 rounded-xl border text-sm text-center font-medium ${
                geoCheckInMsg.type === "ok"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                  : "bg-amber-50 border-amber-300 text-amber-900"
              }`}
            >
              {geoCheckInMsg.text}
            </div>
          )}

          {downloadMsg && (
            <div className="max-w-lg mx-auto p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm text-center font-medium">
              {downloadMsg}
            </div>
          )}

          {/* Venue & Map */}
          <div className="rounded-2xl bg-white border-2 border-[#C8962E] p-6 grid md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3">
              <h2 className="text-xl font-bold text-[#7A1424]">
                {EVENT_CONFIG.venue.name}
              </h2>
              <p className="text-sm text-[#2A0E12]/80">
                {EVENT_CONFIG.venue.fullAddress}
              </p>
              <a
                href={EVENT_CONFIG.venue.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-11 px-4 py-2 rounded-xl bg-[#7A1424] text-[#F6C21C] text-sm font-bold font-telugu"
              >
                {isTe ? "మ్యాప్స్‌లో చూడండి" : "Open in Maps"}{" "}
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
            <iframe
              title="Venue Map"
              src={EVENT_CONFIG.venue.googleMapsEmbedUrl}
              className="w-full h-52 rounded-xl border border-[#C8962E]/50"
              loading="lazy"
            />
          </div>
        </div>
      )}
    </main>
  );
}

export default function PassPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <Suspense fallback={<div className="p-8 text-center">Loading pass...</div>}>
        <PassContent />
      </Suspense>
    </div>
  );
}
