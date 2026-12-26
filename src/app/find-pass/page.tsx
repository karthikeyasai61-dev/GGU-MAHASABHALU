"use client";

import { useRef, useState } from "react";
import { Download, Mail, Search } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ResponsiveIdCard,
  renderElementToPngUnder400KB,
  type IdCardData,
} from "@/components/IdCardCanvas";

export default function FindPassPage() {
  const { lang } = useLanguage();
  const isTe = lang === "te";

  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cardData, setCardData] = useState<IdCardData | null>(null);
  const [hasEmail, setHasEmail] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);

  async function lookup(sendEmail = false) {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/pass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: contact.trim(),
          sendEmail,
        }),
      });
      const raw = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error(`Server error (${res.status}).`);
      }
      if (!res.ok) throw new Error((json.error as string) || "Pass not found");

      const reg = json.registration as IdCardData & {
        email?: string | null;
        attendance?: { day2?: { status: string } };
      };
      setHasEmail(Boolean(reg.email));
      setCardData({
        code: reg.code,
        category: reg.category,
        qrToken: reg.qrToken,
        name: reg.name,
        cardDetailsLine: reg.cardDetailsLine,
        cardFromLine: reg.cardFromLine,
        photoDataUrl: String(json.photoDataUrl || ""),
      });

      // Automatic Day 1 / Day 2 venue geolocation check-in when pass is retrieved
      if (typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              const res2 = await fetch("/api/attendance/self-checkin", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  code: reg.code,
                  token: reg.qrToken,
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                }),
              });
              const j2 = await res2.json().catch(() => ({}));
              if ((res2.ok && !j2.skipped) || res2.status === 409) {
                const dayLbl = j2.day === "day1" ? "Day 1" : "Day 2";
                const dayTe = j2.day === "day1" ? "మొదటి రోజు" : "రెండవ రోజు";
                setInfo(
                  isTe
                    ? `${dayTe} హాజరు ఆటోమేటిక్‌గా నమోదైంది!`
                    : `${dayLbl} Attendance automatically marked (venue location verified)!`
                );
              }
            } catch {
              // Silent if offline or outside venue
            }
          },
          () => {},
          { enableHighAccuracy: true, timeout: 8000 }
        );
      }

      if (sendEmail) {
        setInfo(
          json.emailed
            ? isTe
              ? "మీ పాస్ కోడ్ & లింక్ మీ ఇమెయిల్‌కు పంపబడింది!"
              : "Your pass code & link have been sent to your registered email!"
            : isTe
              ? "ఇమెయిల్ పంపలేకపోయాము; క్రింది మీ పాస్‌ను ఉపయోగించండి."
              : "Email delivery unavailable; you can view your pass below."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload() {
    if (!exportRef.current || !cardData) return;
    setError(null);
    setDownloading(true);
    try {
      const gateRes = await fetch("/api/pass/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cardData.code, token: cardData.qrToken }),
      });
      const gateJson = await gateRes.json().catch(() => ({}));
      if (!gateRes.ok) {
        throw new Error(gateJson.error || "Download limit reached for today");
      }

      const blob = await renderElementToPngUnder400KB(exportRef.current);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${cardData.code}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="max-w-2xl mx-auto w-full px-4 py-10 flex-1 space-y-8">
        <div className="text-center space-y-1">
          <h1 className="font-telugu text-2xl sm:text-3xl font-bold text-[#7A1424]">
            {isTe ? "నా పాస్ కనుగొనండి" : "Find My Pass"}
          </h1>
          <p className="text-sm text-[#2A0E12]/75 font-telugu">
            {isTe
              ? "నమోదు చేసిన మొబైల్ నంబర్ (లేదా ఇమెయిల్) నమోదు చేయండి. కోడ్ గుర్తుంచుకోవాల్సిన అవసరం లేదు."
              : "Enter your registered Mobile Number (or Email) — no registration code needed."}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(false);
          }}
          className="rounded-2xl bg-white border-2 border-[#C8962E] p-6 shadow-sm space-y-4"
        >
          <div>
            <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
              {isTe ? "మొబైల్ నంబర్ లేదా ఇమెయిల్ *" : "Mobile Number or Email *"}
            </label>
            <Input
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="9876543210 or name@example.com"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-sm font-medium">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-sm font-medium">
              {info}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <Button type="submit" size="lg" disabled={loading} className="flex-1 font-telugu">
              <Search className="w-5 h-5" />
              {loading
                ? isTe
                  ? "వెతుకుతోంది..."
                  : "Searching..."
                : isTe
                  ? "పాస్ పొందండి"
                  : "Find My Pass"}
            </Button>

            {cardData && hasEmail && (
              <Button
                type="button"
                size="lg"
                variant="secondary"
                disabled={loading}
                onClick={() => lookup(true)}
                className="font-telugu"
              >
                <Mail className="w-5 h-5" />
                {isTe ? "ఇమెయిల్‌కు పంపు" : "Email Code"}
              </Button>
            )}
          </div>
        </form>

        {cardData && (
          <div className="space-y-4 text-center animate-fade-up">
            <ResponsiveIdCard data={cardData} exportRef={exportRef} />
            <div className="space-y-2">
              <Button
                size="lg"
                disabled={downloading}
                onClick={handleDownload}
                className="font-telugu"
              >
                <Download className="w-5 h-5" />
                {downloading
                  ? isTe
                    ? "డౌన్‌లోడ్ అవుతోంది..."
                    : "Preparing PNG..."
                  : isTe
                    ? "PNG డౌన్‌లోడ్ (రోజుకు 1 సారి మాత్రమే)"
                    : "Download PNG (Once per Day)"}
              </Button>
              <p className="text-xs text-[#2A0E12]/70 font-telugu">
                {isTe
                  ? "దుర్వినియోగాన్ని నివారించడానికి రోజుకు ఒకసారి మాత్రమే డౌన్‌లోడ్ అనుమతించబడుతుంది."
                  : "To prevent duplicate pass sharing, PNG download is limited to once per day."}
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
