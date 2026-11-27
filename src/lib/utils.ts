import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPhone(countryCode: string, phone: string): string {
  const cleanCode = countryCode.trim();
  const cleanPhone = phone.replace(/\s+/g, "").trim();
  if (!cleanPhone) return "";
  return `${cleanCode} ${cleanPhone}`.trim();
}

export function normalizeLookupPhone(input: string): string {
  return input.replace(/[^\d+]/g, "").trim();
}
