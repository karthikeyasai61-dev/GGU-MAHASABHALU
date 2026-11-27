import crypto from "crypto";
import { EVENT_CONFIG, type CategoryCode } from "../../event.config";
import type { RegistrationInput } from "./validation";

// Unambiguous alphabet: excludes 0, O, 1, I
export const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_SUFFIX_LENGTH = 5;

export function generateRegistrationCode(category: CategoryCode): string {
  const bytes = crypto.randomBytes(CODE_SUFFIX_LENGTH);
  let suffix = "";
  for (let i = 0; i < CODE_SUFFIX_LENGTH; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${EVENT_CONFIG.codePrefix}-${category}-${suffix}`;
}

export function generateQrToken(): string {
  return crypto.randomBytes(16).toString("hex"); // 128-bit token (32 hex chars)
}

export function buildQrScanUrl(baseUrl: string, code: string, token: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const params = new URLSearchParams({ code, token });
  return `${cleanBase}/scan?${params.toString()}`;
}

export function buildCardLines(input: RegistrationInput): {
  detailsLine: string;
  fromLine: string;
} {
  switch (input.category) {
    case "STU":
      return {
        detailsLine: `${input.branch} · Year ${input.year} (${input.section}) · ${input.rollNo}`,
        fromLine: EVENT_CONFIG.ownColleges[0],
      };
    case "OST":
      return {
        detailsLine: `${input.branch} · Year ${input.year}`,
        fromLine: `${input.college}, ${input.city}`,
      };
    case "GST": {
      const roleLabel = input.role.charAt(0).toUpperCase() + input.role.slice(1);
      return {
        detailsLine: input.designationOrOrg
          ? `${roleLabel} · ${input.designationOrOrg}`
          : roleLabel,
        fromLine: `${input.city}, ${input.country}`,
      };
    }
    case "TCH":
      return {
        detailsLine: `${input.designation} · ${input.department}`,
        fromLine: EVENT_CONFIG.ownColleges[0],
      };
    case "OTC":
      return {
        detailsLine: `${input.designation} · ${input.department}`,
        fromLine: `${input.college}, ${input.city}`,
      };
    case "SCH":
      return {
        detailsLine: `${input.studentCount} Students + ${input.teacherCount} Teachers`,
        fromLine: `${input.schoolName}, ${input.town}`,
      };
  }
}
