"use client";

import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import {
  Download,
  Edit3,
  LogOut,
  Mail,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { CATEGORIES, EVENT_CONFIG, type CategoryCode } from "../../../event.config";
import { getClientAuth, hasFirebaseClientConfig } from "@/lib/firebase-client";
import { EMPTY_SUMMARY_STATS } from "@/lib/stats";
import type { AuditLogDoc, RegistrationDoc, SummaryStats } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { StaffLoginCard } from "@/components/StaffLoginCard";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [stats, setStats] = useState<SummaryStats>(EMPTY_SUMMARY_STATS);
  const [rows, setRows] = useState<RegistrationDoc[]>([]);
  const [auditRows, setAuditRows] = useState<AuditLogDoc[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const [editing, setEditing] = useState<RegistrationDoc | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editDetails, setEditDetails] = useState("");
  const [editFrom, setEditFrom] = useState("");

  // Venue GPS Coordinates (Day 1 & Day 2)
  const [d1Lat, setD1Lat] = useState(String(EVENT_CONFIG.venue.coordinates.lat));
  const [d1Lng, setD1Lng] = useState(String(EVENT_CONFIG.venue.coordinates.lng));
  const [d1Rad, setD1Rad] = useState(String(EVENT_CONFIG.venue.coordinates.radiusMeters));
  const [d2Lat, setD2Lat] = useState(String(EVENT_CONFIG.venue.coordinates.lat));
  const [d2Lng, setD2Lng] = useState(String(EVENT_CONFIG.venue.coordinates.lng));
  const [d2Rad, setD2Rad] = useState(String(EVENT_CONFIG.venue.coordinates.radiusMeters));
  const [activeTestDay, setActiveTestDay] = useState<"auto" | "day1" | "day2">("auto");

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

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      if (!user) throw new Error("Not signed in");
      const token = await user.getIdToken();
      return fetch(url, {
        ...init,
        headers: {
          ...(init?.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
    },
    [user]
  );

  const loadDashboard = useCallback(
    async (cursor = "") => {
      if (!user) return;
      setLoading(true);
      setBanner(null);
      try {
        const [sumRes, regRes, audRes, venueRes] = await Promise.all([
          authFetch("/api/admin?view=summary"),
          authFetch(
            `/api/admin?view=registrations&category=${encodeURIComponent(categoryFilter)}&search=${encodeURIComponent(search)}&cursor=${encodeURIComponent(cursor)}`
          ),
          authFetch("/api/admin?view=audit"),
          authFetch("/api/admin?view=venue"),
        ]);

        if (sumRes.status === 401 || sumRes.status === 403) {
          setBanner("Access denied: this account is not in ADMIN_EMAILS.");
          return;
        }

        const parseSafe = async (r: Response) => {
          const t = await r.text();
          return t ? JSON.parse(t) : {};
        };

        const sumJson = await parseSafe(sumRes);
        const regJson = await parseSafe(regRes);
        const audJson = await parseSafe(audRes);
        const venueJson = await parseSafe(venueRes);

        if (venueJson.venue) {
          const v = venueJson.venue;
          if (v.day1) {
            setD1Lat(String(v.day1.lat));
            setD1Lng(String(v.day1.lng));
            setD1Rad(String(v.day1.radiusMeters));
          }
          if (v.day2) {
            setD2Lat(String(v.day2.lat));
            setD2Lng(String(v.day2.lng));
            setD2Rad(String(v.day2.radiusMeters));
          }
          if (v.activeTestDay) setActiveTestDay(v.activeTestDay);
        }

        if (!regRes.ok && regJson.error) {
          setBanner(regJson.error);
        }

        if (sumJson.stats) setStats(sumJson.stats);
        setRows(regJson.rows || []);
        setNextCursor(regJson.nextCursor || null);
        setAuditRows(audJson.rows || []);
      } catch (err) {
        setBanner(err instanceof Error ? err.message : "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    },
    [user, authFetch, categoryFilter, search]
  );

  useEffect(() => {
    if (user) loadDashboard();
  }, [user, loadDashboard]);

  async function handleExport(
    exportType: "registrations" | "attendance" | "email_status" | "audit",
    day?: "day1" | "day2"
  ) {
    const res = await authFetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "export_csv",
        exportType,
        category: categoryFilter,
        day,
      }),
    });
    const raw = await res.text();
    let json: Record<string, string> = {};
    try {
      json = raw ? JSON.parse(raw) : {};
    } catch {
      setBanner(`Export failed (${res.status})`);
      return;
    }
    if (!res.ok) {
      setBanner(json.error || "Export failed");
      return;
    }
    const blob = new Blob([json.csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `TM27-${exportType}${day ? `-${day}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCloseDay(day: "day1" | "day2") {
    if (!confirm(`Mark all unmarked registrants as Absent for ${day.toUpperCase()}?`)) {
      return;
    }
    const res = await authFetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "close_day", day }),
    });
    const json = await res.json();
    if (res.ok) {
      setBanner(`Closed ${day.toUpperCase()}: marked ${json.markedAbsent} as Absent.`);
      loadDashboard();
    } else {
      setBanner(json.error || "Failed to close day");
    }
  }

  async function handleSoftDelete(code: string) {
    if (!confirm(`Soft-delete registration ${code}? (Data is preserved in Firestore)`)) {
      return;
    }
    const res = await authFetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "soft_delete", code }),
    });
    if (res.ok) {
      setBanner(`Soft-deleted ${code}`);
      loadDashboard();
    }
  }

  async function handleResendEmail(code: string) {
    const res = await authFetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resend_email", code }),
    });
    const json = await res.json();
    if (res.ok) {
      setBanner(`Link-only email resent for ${code}`);
      loadDashboard();
    } else {
      setBanner(json.error || "Resend failed");
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const res = await authFetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "edit",
        code: editing.code,
        updates: {
          name: editName,
          email: editEmail,
          cardDetailsLine: editDetails,
          cardFromLine: editFrom,
        },
      }),
    });
    if (res.ok) {
      setEditing(null);
      setBanner(`Updated ${editing.code}`);
      loadDashboard();
    }
  }

  async function handleSaveVenue(e: React.FormEvent) {
    e.preventDefault();
    const res = await authFetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_venue",
        venue: {
          day1: { lat: Number(d1Lat), lng: Number(d1Lng), radiusMeters: Number(d1Rad) },
          day2: { lat: Number(d2Lat), lng: Number(d2Lng), radiusMeters: Number(d2Rad) },
          activeTestDay,
        },
      }),
    });
    if (res.ok) {
      setBanner(`Saved Venue Geo-Coordinates (Mode: ${activeTestDay.toUpperCase()}).`);
    } else {
      setBanner("Failed to save venue coordinates.");
    }
  }

  function fillCurrentGps(target: "day1" | "day2" | "both") {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      if (target === "day1" || target === "both") {
        setD1Lat(lat);
        setD1Lng(lng);
      }
      if (target === "day2" || target === "both") {
        setD2Lat(lat);
        setD2Lng(lng);
      }
    });
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="p-8 text-center">Checking session...</div>
      </div>
    );
  }

  if (!hasFirebaseClientConfig()) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-white border-2 border-[#C8962E] text-center space-y-2">
          <h1 className="text-xl font-bold text-[#7A1424]">
            Admin Dashboard — Firebase Setup Required
          </h1>
          <p className="text-sm text-[#2A0E12]/80">
            Add your <code>NEXT_PUBLIC_FIREBASE_*</code> keys in <code>.env.local</code> and
            restart the dev server to enable Admin Sign-In.
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <StaffLoginCard title="Admin Dashboard Login" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      {/* Printable Faculty Summary Header (visible in print & screen) */}
      <main className="max-w-6xl mx-auto w-full px-4 py-8 flex-1 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#C8962E] pb-4">
          <div>
            <h1 className="font-telugu text-2xl font-bold text-[#7A1424]">
              {EVENT_CONFIG.teluguTitle} — Admin Summary
            </h1>
            <p className="text-xs text-[#2A0E12]/75">
              {EVENT_CONFIG.venue.name}, {EVENT_CONFIG.venue.area} ·{" "}
              {EVENT_CONFIG.dates.day1.dateText} &amp; {EVENT_CONFIG.dates.day2.dateText}
            </p>
            <p className="text-[11px] text-[#2A0E12]/60">
              Generated: {new Date().toLocaleString()} · Signed in: {user.email}
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => loadDashboard()}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Faculty Report
            </Button>
            <Button size="sm" variant="outline" onClick={() => signOut(getClientAuth())}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {banner && (
          <div className="no-print p-3.5 rounded-xl bg-amber-50 border border-amber-400 text-amber-900 text-sm font-semibold">
            {banner}
          </div>
        )}

        {/* Pre-computed Summary Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border-2 border-[#C8962E] p-4">
            <div className="text-xs font-bold text-[#7A1424]">TOTAL REGISTERED</div>
            <div className="text-3xl font-extrabold text-[#B3202A] mt-1">
              {stats.totalRegistrations}
            </div>
          </div>
          <div className="rounded-2xl bg-white border-2 border-[#C8962E] p-4">
            <div className="text-xs font-bold text-[#7A1424]">DAY 1 ATTENDANCE</div>
            <div className="text-lg font-bold text-emerald-700 mt-1">
              {stats.attendance?.day1Present ?? 0} Present
            </div>
            <div className="text-xs text-red-700">
              {stats.attendance?.day1Absent ?? 0} Absent
            </div>
          </div>
          <div className="rounded-2xl bg-white border-2 border-[#C8962E] p-4">
            <div className="text-xs font-bold text-[#7A1424]">DAY 2 ATTENDANCE</div>
            <div className="text-lg font-bold text-emerald-700 mt-1">
              {stats.attendance?.day2Present ?? 0} Present
            </div>
            <div className="text-xs text-red-700">
              {stats.attendance?.day2Absent ?? 0} Absent
            </div>
          </div>
          <div className="rounded-2xl bg-white border-2 border-[#C8962E] p-4">
            <div className="text-xs font-bold text-[#7A1424]">EMAIL STATUS</div>
            <div className="text-sm font-bold text-emerald-700 mt-1">
              {(stats.email?.sent ?? 0) + (stats.email?.linkOnly ?? 0)} Sent
            </div>
            <div className="text-xs text-amber-700">
              {stats.email?.pending ?? 0} Pending · {stats.email?.failed ?? 0} Failed
            </div>
          </div>
        </section>

        {/* Category Breakdown */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {CATEGORIES.map((c) => (
            <div
              key={c.code}
              className="rounded-xl bg-white border border-[#C8962E]/70 p-3 text-center"
            >
              <div className="text-xs font-mono font-bold text-[#B3202A]">{c.code}</div>
              <div className="text-2xl font-extrabold text-[#7A1424]">
                {stats.byCategory?.[c.code as CategoryCode] ?? 0}
              </div>
              <div className="text-[11px] text-[#2A0E12]/70 truncate">{c.englishLabel}</div>
            </div>
          ))}
        </section>

        {/* Actions: Close Day & CSV Exports */}
        <section className="no-print rounded-2xl bg-white border-2 border-[#C8962E] p-4 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => handleCloseDay("day1")}>
              Close Day 1 (Mark Absent)
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleCloseDay("day2")}>
              Close Day 2 (Mark Absent)
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => handleExport("registrations")}>
              <Download className="w-3.5 h-3.5" /> Registrations CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleExport("attendance", "day1")}>
              <Download className="w-3.5 h-3.5" /> Day 1 CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleExport("attendance", "day2")}>
              <Download className="w-3.5 h-3.5" /> Day 2 CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleExport("email_status")}>
              <Download className="w-3.5 h-3.5" /> Email CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleExport("audit")}>
              <Download className="w-3.5 h-3.5" /> Audit CSV
            </Button>
          </div>
        </section>

        {/* Paginated Searchable Table */}
        <section className="no-print space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 flex gap-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by code (TM27-...), name, email, phone..."
              />
              <Button onClick={() => loadDashboard()}>
                <Search className="w-4 h-4" />
              </Button>
            </div>
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="sm:w-56"
            >
              <option value="ALL">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.englishLabel}
                </option>
              ))}
            </Select>
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white border-2 border-[#C8962E]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#7A1424] text-[#FBF4E4] text-xs uppercase">
                <tr>
                  <th className="p-3">Code</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">From</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C8962E]/25">
                {rows.map((r) => (
                  <tr key={r.code} className="hover:bg-[#FBF4E4]/60">
                    <td className="p-3 font-mono font-bold text-[#B3202A]">{r.code}</td>
                    <td className="p-3 font-medium font-telugu">{r.name}</td>
                    <td className="p-3">{r.category}</td>
                    <td className="p-3 text-xs">{r.cardFromLine}</td>
                    <td className="p-3 text-xs">
                      <div>{r.email || "—"}</div>
                      <div className="text-[11px] text-[#7A1424]">{r.emailStatus}</div>
                    </td>
                    <td className="p-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Edit"
                        onClick={() => {
                          setEditing(r);
                          setEditName(r.name);
                          setEditEmail(r.email || "");
                          setEditDetails(r.cardDetailsLine);
                          setEditFrom(r.cardFromLine);
                        }}
                        className="p-2 rounded-lg hover:bg-[#FBF4E4] text-[#7A1424] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {r.email && (
                        <button
                          type="button"
                          title="Resend link-only email"
                          onClick={() => handleResendEmail(r.code)}
                          className="p-2 rounded-lg hover:bg-[#FBF4E4] text-emerald-700 cursor-pointer"
                        >
                          <Mail className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Soft Delete"
                        onClick={() => handleSoftDelete(r.code)}
                        className="p-2 rounded-lg hover:bg-red-50 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#2A0E12]/60">
                      {loading ? "Loading..." : "No registrations found."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {nextCursor && (
            <div className="text-center">
              <Button variant="outline" onClick={() => loadDashboard(nextCursor)}>
                Next Page (25 rows) →
              </Button>
            </div>
          )}
        </section>

        {/* Edit Modal */}
        {editing && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveEdit}
              className="w-full max-w-md rounded-2xl bg-white border-2 border-[#C8962E] p-6 space-y-4"
            >
              <h3 className="font-bold text-lg text-[#7A1424]">
                Edit {editing.code}
              </h3>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" required />
              <Input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" />
              <Input value={editDetails} onChange={(e) => setEditDetails(e.target.value)} placeholder="Details Line" />
              <Input value={editFrom} onChange={(e) => setEditFrom(e.target.value)} placeholder="From Line" />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save</Button>
              </div>
            </form>
          </div>
        )}

        {/* Venue Geo-Coordinates (Day 1 & Day 2) */}
        <section className="no-print rounded-2xl bg-white border-2 border-[#C8962E] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#7A1424]">
                Automatic Location Attendance — Venue Coordinates (Day 1 &amp; Day 2)
              </h2>
              <p className="text-xs text-[#2A0E12]/70">
                When attendees open their pass within this radius, they are automatically marked Attended.
              </p>
            </div>
            <Button type="button" size="sm" variant="secondary" onClick={() => fillCurrentGps("both")}>
              Use My Current GPS for Testing
            </Button>
          </div>

          <form onSubmit={handleSaveVenue} className="grid sm:grid-cols-3 gap-4 items-end">
            <div className="space-y-2 p-3 rounded-xl bg-[#FBF4E4] border border-[#C8962E]/50">
              <div className="text-xs font-bold text-[#7A1424]">DAY 1 COORDINATES</div>
              <Input value={d1Lat} onChange={(e) => setD1Lat(e.target.value)} placeholder="Latitude" required />
              <Input value={d1Lng} onChange={(e) => setD1Lng(e.target.value)} placeholder="Longitude" required />
              <Input type="number" value={d1Rad} onChange={(e) => setD1Rad(e.target.value)} placeholder="Radius (m)" required />
            </div>

            <div className="space-y-2 p-3 rounded-xl bg-[#FBF4E4] border border-[#C8962E]/50">
              <div className="text-xs font-bold text-[#7A1424]">DAY 2 COORDINATES</div>
              <Input value={d2Lat} onChange={(e) => setD2Lat(e.target.value)} placeholder="Latitude" required />
              <Input value={d2Lng} onChange={(e) => setD2Lng(e.target.value)} placeholder="Longitude" required />
              <Input type="number" value={d2Rad} onChange={(e) => setD2Rad(e.target.value)} placeholder="Radius (m)" required />
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#7A1424] mb-1">
                  Active Check-In Day
                </label>
                <Select
                  value={activeTestDay}
                  onChange={(e) => setActiveTestDay(e.target.value as "auto" | "day1" | "day2")}
                >
                  <option value="auto">Auto (Event Dates: Feb 13 &amp; 14)</option>
                  <option value="day1">Test Day 1 Now</option>
                  <option value="day2">Test Day 2 Now</option>
                </Select>
              </div>
              <Button type="submit" className="w-full">
                Save Venue Coordinates
              </Button>
            </div>
          </form>
        </section>

        {/* Recent Audit Trail */}
        <section className="no-print space-y-2">
          <h2 className="text-lg font-bold text-[#7A1424]">
            Recent Audit Trail (Append-Only)
          </h2>
          <div className="rounded-2xl bg-white border border-[#C8962E] divide-y divide-[#C8962E]/20 text-xs">
            {auditRows.map((a) => (
              <div key={a.id} className="p-3 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#B3202A]">{a.action}</span>{" "}
                  {a.code && <span className="font-mono">({a.code})</span>} —{" "}
                  <span className="text-[#2A0E12]/80">{a.actor}</span>
                </div>
                <div className="text-[#2A0E12]/60">
                  {(a as unknown as { createdAtIso?: string }).createdAtIso || ""}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
