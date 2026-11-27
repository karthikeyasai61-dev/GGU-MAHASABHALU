"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { Html5Qrcode } from "html5-qrcode";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudOff,
  LogOut,
  RefreshCw,
  Search,
} from "lucide-react";
import { CATEGORY_MAP, EVENT_CONFIG, type CategoryCode } from "../../../event.config";
import { getClientAuth, hasFirebaseClientConfig } from "@/lib/firebase-client";
import {
  enqueueOfflineScan,
  getPendingScans,
  removePendingScan,
} from "@/lib/offline-queue";
import { SiteHeader } from "@/components/SiteHeader";
import { StaffLoginCard } from "@/components/StaffLoginCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ScannedRegistrant {
  code: string;
  category: CategoryCode;
  name: string;
  cardDetailsLine: string;
  cardFromLine: string;
  details: { studentCount?: number; teacherCount?: number };
  alreadyScanned: boolean;
  existingScan?: { scannedAt?: string; scannedBy?: string } | null;
}

function parseQrText(raw: string): { code: string; token: string } {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    const code = (url.searchParams.get("code") || "").trim().toUpperCase();
    const token = (url.searchParams.get("token") || "").trim();
    if (code) return { code, token };
  } catch {
    // Not a URL; treat as raw code
  }
  return { code: trimmed.toUpperCase(), token: "" };
}

function ScanContent() {
  const searchParams = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [day, setDay] = useState<"day1" | "day2">("day1");
  const [manualCode, setManualCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);

  const [registrant, setRegistrant] = useState<ScannedRegistrant | null>(null);
  const [photo, setPhoto] = useState("");
  const [arrivedCount, setArrivedCount] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "warn" | "err"; text: string } | null>(
    null
  );

  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (!hasFirebaseClientConfig()) {
      setAuthReady(true);
      return;
    }
    const auth = getClientAuth();
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  const refreshPendingCount = useCallback(async () => {
    const items = await getPendingScans().catch(() => []);
    setPendingCount(items.length);
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (!user || !navigator.onLine) return;
    const items = await getPendingScans().catch(() => []);
    if (items.length === 0) return;

    const idToken = await user.getIdToken();
    let synced = 0;
    for (const item of items) {
      try {
        const res = await fetch("/api/attendance", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            code: item.code,
            day: item.day,
            arrivedCount: item.arrivedCount,
            scannedAt: item.scannedAt,
          }),
        });
        if (res.ok || res.status === 409) {
          if (item.id !== undefined) await removePendingScan(item.id);
          synced++;
        }
      } catch {
        break;
      }
    }
    await refreshPendingCount();
    if (synced > 0) {
      setStatusMsg({ type: "ok", text: `Synced ${synced} offline scan(s).` });
    }
  }, [user, refreshPendingCount]);

  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    refreshPendingCount();

    const onOnline = () => {
      setOnline(true);
      syncOfflineQueue();
    };
    const onOffline = () => setOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshPendingCount, syncOfflineQueue]);

  const lookupCode = useCallback(
    async (code: string, token = "") => {
      if (!user) return;
      setStatusMsg(null);
      setRegistrant(null);
      setPhoto("");

      if (!navigator.onLine) {
        // Offline mode: queue directly
        await enqueueOfflineScan({
          code,
          day,
          scannedAt: new Date().toISOString(),
        });
        await refreshPendingCount();
        setStatusMsg({
          type: "warn",
          text: `Offline: ${code} queued locally for ${day.toUpperCase()}. Will sync when online.`,
        });
        return;
      }

      try {
        const idToken = await user.getIdToken();
        const params = new URLSearchParams({ code, day });
        if (token) params.set("token", token);
        const res = await fetch(`/api/attendance?${params.toString()}`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const json = await res.json();
        if (!res.ok) {
          setStatusMsg({ type: "err", text: json.error || "Lookup failed" });
          return;
        }
        setRegistrant(json.registration);
        setPhoto(json.photoDataUrl || "");
        if (json.registration.category === "SCH") {
          setArrivedCount(json.registration.details?.studentCount || 1);
        }
        if (json.registration.alreadyScanned) {
          setStatusMsg({
            type: "warn",
            text: `ALREADY ATTENDED (${day.toUpperCase()}): ${json.registration.code} has already checked in. Duplicate entry / lunch claim is blocked.`,
          });
        }
      } catch {
        await enqueueOfflineScan({
          code,
          day,
          scannedAt: new Date().toISOString(),
        });
        await refreshPendingCount();
        setStatusMsg({
          type: "warn",
          text: `Network weak: ${code} queued offline and will sync automatically.`,
        });
      }
    },
    [user, day, refreshPendingCount]
  );

  // Support opening /scan?code=...&token=... directly
  useEffect(() => {
    const qCode = searchParams.get("code");
    const qToken = searchParams.get("token") || "";
    if (user && qCode) {
      lookupCode(qCode.toUpperCase(), qToken);
    }
  }, [user, searchParams, lookupCode]);

  async function confirmAttendance() {
    if (!user || !registrant) return;
    setStatusMsg(null);
    const payload = {
      code: registrant.code,
      day,
      arrivedCount: registrant.category === "SCH" ? arrivedCount : undefined,
      scannedAt: new Date().toISOString(),
    };

    if (!navigator.onLine) {
      await enqueueOfflineScan(payload);
      await refreshPendingCount();
      setStatusMsg({
        type: "warn",
        text: `Offline: ${registrant.code} saved to local queue.`,
      });
      return;
    }

    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.status === 409) {
        setStatusMsg({ type: "warn", text: json.error });
        return;
      }
      if (!res.ok) {
        setStatusMsg({ type: "err", text: json.error || "Failed to save" });
        return;
      }
      setStatusMsg({
        type: "ok",
        text: `Marked Present: ${registrant.name} (${registrant.code}) for ${day.toUpperCase()}`,
      });
      setRegistrant({ ...registrant, alreadyScanned: true });
    } catch {
      await enqueueOfflineScan(payload);
      await refreshPendingCount();
      setStatusMsg({
        type: "warn",
        text: `Network error: ${registrant.code} queued offline.`,
      });
    }
  }

  async function startCamera() {
    if (scanning) return;
    setScanning(true);
    setStatusMsg(null);
    try {
      const html5Qr = new Html5Qrcode("qr-reader");
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          const { code, token } = parseQrText(decodedText);
          if (code) {
            await stopCamera();
            await lookupCode(code, token);
          }
        },
        () => {}
      );
    } catch (err) {
      setScanning(false);
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not start camera",
      });
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current.clear();
      scannerRef.current = null;
    }
    setScanning(false);
  }

  if (!authReady) {
    return <div className="p-8 text-center">Checking session...</div>;
  }

  if (!hasFirebaseClientConfig()) {
    return (
      <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-white border-2 border-[#C8962E] text-center space-y-2">
        <h1 className="text-xl font-bold text-[#7A1424]">
          Volunteer Scanner — Firebase Setup Required
        </h1>
        <p className="text-sm text-[#2A0E12]/80">
          Add your <code>NEXT_PUBLIC_FIREBASE_*</code> keys in <code>.env.local</code> and
          restart the dev server to enable Volunteer Sign-In &amp; QR Attendance.
        </p>
      </div>
    );
  }

  if (!user) {
    return <StaffLoginCard title="Volunteer Attendance Scanner" />;
  }

  return (
    <main className="max-w-2xl mx-auto w-full px-4 py-6 flex-1 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border-2 border-[#C8962E] p-4">
        <div>
          <div className="text-xs font-bold text-[#B3202A]">VOLUNTEER SCANNER</div>
          <div className="text-sm font-medium text-[#2A0E12]">{user.email}</div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
              online ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}
          >
            {!online && <CloudOff className="w-3.5 h-3.5" />}
            {online ? "Online" : "Offline"}
          </span>
          {pendingCount > 0 && (
            <Button size="sm" variant="secondary" onClick={syncOfflineQueue}>
              <RefreshCw className="w-3.5 h-3.5" /> Sync ({pendingCount})
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => signOut(getClientAuth())}>
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Day Selector */}
      <div className="grid grid-cols-2 gap-3">
        {(["day1", "day2"] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDay(d)}
            className={`min-h-12 rounded-xl border-2 font-bold text-sm px-4 py-2.5 cursor-pointer transition-all ${
              day === d
                ? "bg-[#7A1424] text-[#F6C21C] border-[#F6C21C] shadow"
                : "bg-white text-[#7A1424] border-[#C8962E]/60"
            }`}
          >
            {EVENT_CONFIG.dates[d].label} ({EVENT_CONFIG.dates[d].isoDate})
          </button>
        ))}
      </div>

      {/* Camera Scanner */}
      <div className="rounded-2xl bg-white border-2 border-[#C8962E] p-4 space-y-4">
        <div id="qr-reader" className="w-full overflow-hidden rounded-xl bg-black/5" />
        <div className="flex gap-3">
          {!scanning ? (
            <Button onClick={startCamera} className="w-full">
              <Camera className="w-5 h-5" /> Start Camera QR Scanner
            </Button>
          ) : (
            <Button variant="outline" onClick={stopCamera} className="w-full">
              Stop Camera
            </Button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualCode.trim()) lookupCode(manualCode.trim().toUpperCase());
          }}
          className="flex gap-2 pt-2 border-t border-[#C8962E]/25"
        >
          <Input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Manual Code: TM27-STU-XXXXX"
            className="font-mono uppercase"
          />
          <Button type="submit" variant="secondary">
            <Search className="w-4 h-4" />
          </Button>
        </form>
      </div>

      {/* Status Alert */}
      {statusMsg && (
        <div
          className={`p-4 rounded-xl border-2 flex items-center gap-3 text-sm font-semibold ${
            statusMsg.type === "ok"
              ? "bg-emerald-50 border-emerald-400 text-emerald-900"
              : statusMsg.type === "warn"
                ? "bg-amber-50 border-amber-400 text-amber-900"
                : "bg-red-50 border-red-400 text-red-900"
          }`}
        >
          {statusMsg.type === "ok" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Registrant Preview & Confirm */}
      {registrant && (
        <div className="rounded-2xl bg-white border-2 border-[#C8962E] p-5 space-y-4 shadow-sm animate-fade-up">
          <div className="flex items-center gap-4">
            <div className="w-24 h-24 rounded-xl overflow-hidden border-2 border-[#C8962E] bg-[#FBF4E4] shrink-0">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={registrant.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs">
                  No Photo
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <span className="inline-block text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#B3202A] text-white">
                {registrant.code} · {CATEGORY_MAP[registrant.category].englishLabel}
              </span>
              <h2 className="font-telugu text-xl font-bold text-[#7A1424] truncate">
                {registrant.name}
              </h2>
              <p className="text-xs text-[#2A0E12]/80">{registrant.cardDetailsLine}</p>
              <p className="text-xs font-semibold text-[#B3202A]">{registrant.cardFromLine}</p>
            </div>
          </div>

          {registrant.category === "SCH" && (
            <div className="p-3 rounded-xl bg-[#FBF4E4] border border-[#C8962E] space-y-1.5">
              <label className="block text-xs font-bold text-[#7A1424]">
                Confirm Actual Students Arrived (Registered:{" "}
                {registrant.details?.studentCount ?? 0})
              </label>
              <Input
                type="number"
                min={1}
                max={EVENT_CONFIG.maxSchoolGroupStudents}
                value={arrivedCount}
                onChange={(e) => setArrivedCount(Number(e.target.value))}
              />
            </div>
          )}

          <Button
            size="lg"
            disabled={registrant.alreadyScanned}
            onClick={confirmAttendance}
            className="w-full"
          >
            <CheckCircle2 className="w-5 h-5" />
            {registrant.alreadyScanned
              ? `Already Marked Present (${day.toUpperCase()})`
              : `Confirm Check-In (${day.toUpperCase()})`}
          </Button>
        </div>
      )}
    </main>
  );
}

export default function ScanPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <Suspense fallback={<div className="p-8 text-center">Loading scanner...</div>}>
        <ScanContent />
      </Suspense>
    </div>
  );
}
