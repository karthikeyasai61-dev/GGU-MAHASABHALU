import type { CategoryCode } from "../../event.config";

export type GuestRole = "writer" | "artist" | "scholar" | "media" | "other";

export interface RegistrationDetails {
  // STU / OST
  rollNo?: string;
  branch?: string;
  year?: string;
  section?: string;
  college?: string;
  city?: string;
  // GST
  role?: GuestRole;
  designationOrOrg?: string;
  country?: string;
  // TCH / OTC
  department?: string;
  designation?: string;
  // SCH
  schoolName?: string;
  town?: string;
  studentCount?: number;
  teacherCount?: number;
}

export interface DayAttendance {
  status: "present" | "absent";
  scannedAt?: string;
  scannedBy?: string;
  arrivedCount?: number;
}

export interface RegistrationDoc {
  code: string;
  category: CategoryCode;
  qrToken: string;
  name: string;
  email: string | null;
  phone: string | null;
  phoneDigits: string | null;
  countryCode: string | null;
  details: RegistrationDetails;
  cardDetailsLine: string;
  cardFromLine: string;
  emailStatus: "none" | "pending" | "sent" | "link_only_sent" | "failed";
  cardEmailSent: boolean;
  downloadDates?: string[];
  attendance?: {
    day1?: DayAttendance;
    day2?: DayAttendance;
  };
  deleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PhotoDoc {
  code: string;
  dataUrl: string;
  createdAt: string;
}

export interface EmailQueueDoc {
  code: string;
  to: string;
  name: string;
  category: CategoryCode;
  qrToken: string;
  status: "pending" | "sent" | "link_only_sent" | "failed";
  attempts: number;
  lastError: string | null;
  nextRetryAt: number;
  createdAt: number;
  updatedAt: number;
}

export type AuditAction =
  | "registration"
  | "photo_upload"
  | "email_sent"
  | "email_failed"
  | "email_link_only"
  | "scan"
  | "day_closed"
  | "admin_edit"
  | "soft_delete"
  | "export"
  | "login";

export interface AuditLogDoc {
  id?: string;
  timestamp: string;
  action: AuditAction;
  code: string | null;
  actor: string;
  details: Record<string, unknown>;
}

export interface SummaryStats {
  totalRegistrations: number;
  byCategory: Record<CategoryCode, number>;
  attendance: {
    day1Present: number;
    day1Absent: number;
    day2Present: number;
    day2Absent: number;
  };
  email: {
    sent: number;
    linkOnly: number;
    failed: number;
    pending: number;
  };
  updatedAt: string;
}
