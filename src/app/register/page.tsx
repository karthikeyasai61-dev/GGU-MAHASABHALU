"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_MAP,
  EVENT_CONFIG,
  resolveCategoryParam,
  type CategoryCode,
} from "../../../event.config";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { PhotoCropper } from "@/components/PhotoCropper";

const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)" },
  { code: "+1", label: "USA / Canada (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+61", label: "Australia (+61)" },
  { code: "+65", label: "Singapore (+65)" },
  { code: "+971", label: "UAE (+971)" },
  { code: "+60", label: "Malaysia (+60)" },
  { code: "+49", label: "Germany (+49)" },
  { code: "+81", label: "Japan (+81)" },
];

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang } = useLanguage();
  const isTe = lang === "te";

  const rawCatParam = searchParams.get("category");
  const resolvedCat = resolveCategoryParam(rawCatParam);
  const [category, setCategory] = useState<CategoryCode | null>(resolvedCat);

  useEffect(() => {
    setCategory(resolvedCat);
    setError(null);
  }, [resolvedCat]);

  useEffect(() => {
    if (category) {
      const meta = CATEGORY_MAP[category];
      document.title = `${isTe ? meta.teluguLabel : meta.englishLabel} | ${EVENT_CONFIG.englishTitle}`;
    } else {
      document.title = `${isTe ? "నమోదు" : "Register"} | ${EVENT_CONFIG.englishTitle}`;
    }
  }, [category, isTe]);

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");

  // Category-specific
  const [rollNo, setRollNo] = useState("");
  const [branch, setBranch] = useState("");
  const [year, setYear] = useState("1");
  const [section, setSection] = useState("A");
  const [college, setCollege] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("India");
  const [role, setRole] = useState<"writer" | "artist" | "scholar" | "media" | "other">("scholar");
  const [designationOrOrg, setDesignationOrOrg] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [town, setTown] = useState("");
  const [studentCount, setStudentCount] = useState("30");
  const [teacherCount, setTeacherCount] = useState("2");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!category) return;
    setError(null);

    const payload: Record<string, unknown> = {
      category,
      name,
      email: category === "GST" ? "" : email,
      countryCode,
      phone,
      photoDataUrl: category === "SCH" ? "" : photoDataUrl,
    };

    if (category === "STU") {
      Object.assign(payload, { rollNo, branch, year, section });
    } else if (category === "OST") {
      Object.assign(payload, { college, branch, year, city });
    } else if (category === "GST") {
      Object.assign(payload, { role, designationOrOrg, city, country });
    } else if (category === "TCH") {
      Object.assign(payload, { department, designation });
    } else if (category === "OTC") {
      Object.assign(payload, { college, department, designation, city });
    } else if (category === "SCH") {
      Object.assign(payload, {
        schoolName,
        town,
        studentCount: Number(studentCount),
        teacherCount: Number(teacherCount),
      });
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const raw = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error(`Server error (${res.status}). Check Firebase configuration in .env.local.`);
      }

      if (!res.ok) {
        const issues = data?.issues as { fieldErrors?: Record<string, string[]> } | undefined;
        const issueMsg = issues?.fieldErrors
          ? Object.entries(issues.fieldErrors)
              .map(([k, v]) => `${k}: ${v.join(", ")}`)
              .join(" | ")
          : (data.error as string | undefined);
        throw new Error(issueMsg || "Registration failed");
      }

      router.push(
        `/pass/${encodeURIComponent(String(data.code))}?token=${encodeURIComponent(String(data.qrToken))}&new=1`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto w-full px-4 py-8 flex-1 space-y-6">
      {!category ? (
        <div className="space-y-6 animate-fade-up">
          <div className="text-center space-y-1">
            <h1 className="font-telugu text-2xl sm:text-3xl font-bold text-[#7A1424]">
              {isTe ? "మీ విభాగాన్ని ఎంచుకోండి" : "Choose Your Category"}
            </h1>
            <p className="text-sm text-[#2A0E12]/75 font-telugu">
              {isTe
                ? "కొనసాగడానికి క్రింది 6 నమోదు విభాగాలలో ఒకదాన్ని ఎంచుకోండి."
                : "Select one of the 6 registration categories below to continue."}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.code}
                type="button"
                onClick={() => {
                  setError(null);
                  setCategory(cat.code);
                  router.replace(`/register?category=${cat.slug}`);
                }}
                className="text-left rounded-2xl bg-white border-2 border-[#C8962E]/70 p-5 hover:border-[#B3202A] hover:shadow-md transition-all cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#FBF4E4] text-[#B3202A] border border-[#C8962E]/40">
                    {cat.code}
                  </span>
                  <span className="text-xs font-bold text-[#B3202A] font-telugu">
                    {isTe ? "ఎంచుకోండి →" : "Select →"}
                  </span>
                </div>
                <div className="font-telugu text-lg font-bold text-[#7A1424]">
                  {isTe ? cat.teluguLabel : cat.englishLabel}
                </div>
                <div className="text-xs text-[#2A0E12]/70 font-telugu">
                  {isTe ? cat.teluguDescription : cat.description}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border-2 border-[#C8962E] p-5 sm:p-8 shadow-sm space-y-6 animate-fade-up"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#C8962E]/30 pb-4">
            <div>
              <button
                type="button"
                onClick={() => {
                  setCategory(null);
                  setError(null);
                  router.replace("/register");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B3202A] hover:underline cursor-pointer mb-1 font-telugu"
              >
                <ArrowLeft className="w-3.5 h-3.5" />{" "}
                {isTe ? "విభాగం మార్చండి" : "Change Category"}
              </button>
              <h1 className="font-telugu text-xl sm:text-2xl font-bold text-[#7A1424]">
                {isTe
                  ? CATEGORY_MAP[category].teluguLabel
                  : CATEGORY_MAP[category].englishLabel}
              </h1>
              <p className="text-xs font-mono text-[#2A0E12]/65">
                {CATEGORY_MAP[category].code}
              </p>
            </div>
          </div>

          {/* Common Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                {category === "SCH"
                  ? isTe
                    ? "ఉపాధ్యాయుని పేరు *"
                    : "Accompanying Teacher Name *"
                  : isTe
                    ? "పూర్తి పేరు (తెలుగు లేదా ఇంగ్లీష్‌లో) *"
                    : "Full Name (Telugu or English) *"}
              </label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isTe ? "ఉదా. శ్రీనివాస రావు" : "e.g. Srinivasa Rao"}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {category !== "GST" && (
                <div>
                  <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                    {isTe ? "ఇమెయిల్ *" : "Email *"}
                  </label>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                  />
                </div>
              )}

              <div className={category === "GST" ? "sm:col-span-2" : ""}>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "ఫోన్ నంబర్ *" : "Phone Number *"}
                </label>
                <div className="flex gap-2">
                  <Select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-36 shrink-0"
                    aria-label="Country code"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Category-specific Fields */}
          {category === "STU" && (
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8962E]/25">
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "రోల్ నంబర్ *" : "Roll Number *"}
                </label>
                <Input required value={rollNo} onChange={(e) => setRollNo(e.target.value)} placeholder="e.g. 24GGU1A0501" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "బ్రాంచ్ / కోర్సు *" : "Branch / Course *"}
                </label>
                <Input required value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="e.g. CSE / B.Sc / B.A" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "సంవత్సరం *" : "Year *"}
                </label>
                <Select value={year} onChange={(e) => setYear(e.target.value)}>
                  <option value="1">1st Year</option>
                  <option value="2">2nd Year</option>
                  <option value="3">3rd Year</option>
                  <option value="4">4th Year</option>
                  <option value="PG">PG / PhD</option>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "సెక్షన్ *" : "Section *"}
                </label>
                <Input required value={section} onChange={(e) => setSection(e.target.value)} placeholder="e.g. A" />
              </div>
            </div>
          )}

          {category === "OST" && (
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8962E]/25">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "కళాశాల / విశ్వవిద్యాలయం పేరు *" : "College / University Name *"}
                </label>
                <Input required value={college} onChange={(e) => setCollege(e.target.value)} placeholder="e.g. Andhra University" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "బ్రాంచ్ / కోర్సు *" : "Branch / Course *"}
                </label>
                <Input required value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="e.g. Telugu Literature" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "సంవత్సరం *" : "Year *"}
                </label>
                <Select value={year} onChange={(e) => setYear(e.target.value)}>
                  <option value="1">1st Year</option>
                  <option value="2">2nd Year</option>
                  <option value="3">3rd Year</option>
                  <option value="4">4th Year</option>
                  <option value="PG">PG / PhD</option>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "నగరం / పట్టణం *" : "City / Town *"}
                </label>
                <Input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Visakhapatnam" />
              </div>
            </div>
          )}

          {category === "GST" && (
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8962E]/25">
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "పాత్ర / విభాగం *" : "Role *"}
                </label>
                <Select
                  value={role}
                  onChange={(e) => setRole(e.target.value as typeof role)}
                >
                  <option value="writer">{isTe ? "రచయిత" : "Writer"}</option>
                  <option value="artist">{isTe ? "కళాకారుడు" : "Artist"}</option>
                  <option value="scholar">{isTe ? "పండితుడు" : "Scholar"}</option>
                  <option value="media">{isTe ? "మీడియా" : "Media"}</option>
                  <option value="other">{isTe ? "ఇతర" : "Other"}</option>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "హోదా / సంస్థ (ఐచ్ఛికం)" : "Designation / Organisation (Optional)"}
                </label>
                <Input
                  value={designationOrOrg}
                  onChange={(e) => setDesignationOrOrg(e.target.value)}
                  placeholder="e.g. Sahitya Akademi / Author"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "నగరం *" : "City *"}
                </label>
                <Input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Hyderabad / Dallas" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "దేశం *" : "Country *"}
                </label>
                <Input required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. India / USA" />
              </div>
            </div>
          )}

          {category === "TCH" && (
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8962E]/25">
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "విభాగం (Department) *" : "Department *"}
                </label>
                <Input required value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Telugu / CSE" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "హోదా (Designation) *" : "Designation *"}
                </label>
                <Input required value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Assistant Professor" />
              </div>
            </div>
          )}

          {category === "OTC" && (
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8962E]/25">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "కళాశాల / సంస్థ *" : "College / Institution *"}
                </label>
                <Input required value={college} onChange={(e) => setCollege(e.target.value)} placeholder="e.g. Sri Venkateswara University" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "విభాగం (Department) *" : "Department *"}
                </label>
                <Input required value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Telugu" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "హోదా (Designation) *" : "Designation *"}
                </label>
                <Input required value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Professor" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "నగరం *" : "City *"}
                </label>
                <Input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Tirupati" />
              </div>
            </div>
          )}

          {category === "SCH" && (
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8962E]/25">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "పాఠశాల పేరు *" : "School Name *"}
                </label>
                <Input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. Z.P. High School" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                  {isTe ? "పట్టణం / నగరం *" : "Town / City *"}
                </label>
                <Input required value={town} onChange={(e) => setTown(e.target.value)} placeholder="e.g. Kadiyam" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                    {isTe
                      ? `విద్యార్థులు (గరిష్టం ${EVENT_CONFIG.maxSchoolGroupStudents}) *`
                      : `Students (max ${EVENT_CONFIG.maxSchoolGroupStudents}) *`}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={EVENT_CONFIG.maxSchoolGroupStudents}
                    required
                    value={studentCount}
                    onChange={(e) => setStudentCount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#7A1424] mb-1 font-telugu">
                    {isTe ? "ఉపాధ్యాయులు *" : "Teachers *"}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={teacherCount}
                    onChange={(e) => setTeacherCount(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Photo Cropper (Optional for individuals, hidden for School Group) */}
          {category !== "SCH" && (
            <div className="pt-2 border-t border-[#C8962E]/25">
              <PhotoCropper value={photoDataUrl} onChange={setPhotoDataUrl} />
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-sm font-medium">
              {error}
            </div>
          )}

          <Button type="submit" size="lg" disabled={submitting} className="w-full font-telugu">
            <CheckCircle2 className="w-5 h-5" />
            {submitting
              ? isTe
                ? "మీ పాస్ తయారవుతోంది..."
                : "Generating Your Pass..."
              : isTe
                ? "నమోదు పూర్తి చేయండి"
                : "Complete Registration"}
          </Button>
        </form>
      )}
    </main>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <Suspense fallback={<div className="p-8 text-center">Loading form...</div>}>
        <RegisterContent />
      </Suspense>
    </div>
  );
}
