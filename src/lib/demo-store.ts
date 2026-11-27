import fs from "fs";
import path from "path";
import type { RegistrationDoc } from "./types";

interface DemoDb {
  registrations: Record<string, RegistrationDoc>;
  photos: Record<string, string>;
}

const STORE_DIR = path.join(process.cwd(), ".demo-data");
const STORE_FILE = path.join(STORE_DIR, "store.json");

function readStore(): DemoDb {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return { registrations: {}, photos: {} };
    }
    const raw = fs.readFileSync(STORE_FILE, "utf-8");
    return JSON.parse(raw) as DemoDb;
  } catch {
    return { registrations: {}, photos: {} };
  }
}

function writeStore(db: DemoDb): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(db), "utf-8");
}

export function demoCheckDuplicate(
  phoneDigits: string | null,
  email: string | null
): "phone" | "email" | null {
  const db = readStore();
  for (const reg of Object.values(db.registrations)) {
    if (reg.deleted) continue;
    if (phoneDigits && reg.phoneDigits && reg.phoneDigits === phoneDigits) {
      return "phone";
    }
    if (email && reg.email && reg.email.toLowerCase() === email.toLowerCase()) {
      return "email";
    }
  }
  return null;
}

export function demoCreateRegistration(
  code: string,
  doc: RegistrationDoc,
  photoDataUrl: string
): boolean {
  const db = readStore();
  if (db.registrations[code]) return false;
  db.registrations[code] = doc;
  if (photoDataUrl) {
    db.photos[code] = photoDataUrl;
  }
  writeStore(db);
  return true;
}

export function demoGetRegistration(
  code: string
): { registration: RegistrationDoc; photoDataUrl: string } | null {
  const db = readStore();
  const reg = db.registrations[code];
  if (!reg || reg.deleted) return null;
  return { registration: reg, photoDataUrl: db.photos[code] || "" };
}

export function demoFindByContact(
  contact: string
): { registration: RegistrationDoc; photoDataUrl: string } | null {
  const db = readStore();
  const lower = contact.trim().toLowerCase();
  const digits = lower.replace(/[^\d]/g, "");

  for (const reg of Object.values(db.registrations)) {
    if (reg.deleted) continue;
    if (reg.email && reg.email.toLowerCase() === lower) {
      return { registration: reg, photoDataUrl: db.photos[reg.code] || "" };
    }
    if (
      reg.phoneDigits &&
      digits.length >= 6 &&
      (reg.phoneDigits === digits || reg.phoneDigits.endsWith(digits) || digits.endsWith(reg.phoneDigits))
    ) {
      return { registration: reg, photoDataUrl: db.photos[reg.code] || "" };
    }
  }
  return null;
}

export function demoMarkCardEmailSent(code: string): "ok" | "not_found" | "already_sent" {
  const db = readStore();
  const reg = db.registrations[code];
  if (!reg || reg.deleted) return "not_found";
  if (reg.cardEmailSent) return "already_sent";
  reg.cardEmailSent = true;
  reg.emailStatus = "sent";
  reg.updatedAt = new Date().toISOString();
  writeStore(db);
  return "ok";
}

export function demoRecordDownload(
  code: string,
  today: string
): { allowed: boolean; error?: string } {
  const db = readStore();
  const reg = db.registrations[code];
  if (!reg || reg.deleted) return { allowed: false, error: "Registration not found" };
  const dates = reg.downloadDates || [];
  if (dates.includes(today)) {
    return {
      allowed: false,
      error: "Pass PNG already downloaded once today. Only 1 download per day is allowed.",
    };
  }
  reg.downloadDates = [...dates, today];
  reg.updatedAt = new Date().toISOString();
  writeStore(db);
  return { allowed: true };
}
