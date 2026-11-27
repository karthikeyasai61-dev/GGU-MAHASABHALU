import { z } from "zod";
import { EVENT_CONFIG } from "../../event.config";

const phoneRegex = /^[0-9]{6,15}$/;

export const optionalPhotoDataUrlSchema = z
  .string()
  .optional()
  .default("")
  .refine((val) => {
    if (!val) return true;
    if (!val.startsWith("data:image/webp;base64,")) return false;
    const base64 = val.split(",")[1] || "";
    const bytes = Math.ceil((base64.length * 3) / 4);
    return bytes <= 42 * 1024;
  }, "Photo must be a compressed WebP image under 40 KB");

const basePersonSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  countryCode: z.string().trim().min(1).max(6).default("+91"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => phoneRegex.test(v), "Enter a valid phone number (6-15 digits)"),
  photoDataUrl: optionalPhotoDataUrlSchema,
});

export const stuSchema = basePersonSchema.extend({
  category: z.literal("STU"),
  rollNo: z.string().trim().min(2, "Roll number is required").max(40),
  branch: z.string().trim().min(2, "Branch is required").max(80),
  year: z.string().trim().min(1, "Year is required").max(20),
  section: z.string().trim().min(1, "Section is required").max(20),
});

export const ostSchema = basePersonSchema.extend({
  category: z.literal("OST"),
  college: z.string().trim().min(2, "College name is required").max(140),
  branch: z.string().trim().min(2, "Branch is required").max(80),
  year: z.string().trim().min(1, "Year is required").max(20),
  city: z.string().trim().min(2, "City is required").max(80),
});

// Guest: email removed; mobile number required for uniqueness & lunch headcount; photo optional
export const gstSchema = z.object({
  category: z.literal("GST"),
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.literal("").optional().default(""),
  countryCode: z.string().trim().min(1).max(6).default("+91"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => phoneRegex.test(v), "Enter a valid phone number (6-15 digits)"),
  role: z.enum(["writer", "artist", "scholar", "media", "other"]),
  designationOrOrg: z.string().trim().max(140).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(80),
  country: z.string().trim().min(2, "Country is required").max(80),
  photoDataUrl: optionalPhotoDataUrlSchema,
});

export const tchSchema = basePersonSchema.extend({
  category: z.literal("TCH"),
  department: z.string().trim().min(2, "Department is required").max(80),
  designation: z.string().trim().min(2, "Designation is required").max(80),
});

export const otcSchema = basePersonSchema.extend({
  category: z.literal("OTC"),
  college: z.string().trim().min(2, "College name is required").max(140),
  department: z.string().trim().min(2, "Department is required").max(80),
  designation: z.string().trim().min(2, "Designation is required").max(80),
  city: z.string().trim().min(2, "City is required").max(80),
});

// School group: no photo upload
export const schSchema = basePersonSchema.extend({
  category: z.literal("SCH"),
  photoDataUrl: z.literal("").optional().default(""),
  schoolName: z.string().trim().min(2, "School name is required").max(150),
  town: z.string().trim().min(2, "Town / City is required").max(80),
  studentCount: z.coerce
    .number()
    .int()
    .min(1, "At least 1 student required")
    .max(
      EVENT_CONFIG.maxSchoolGroupStudents,
      `Maximum ${EVENT_CONFIG.maxSchoolGroupStudents} students per group`
    ),
  teacherCount: z.coerce.number().int().min(1, "At least 1 teacher required").max(20),
});

export const registrationSchema = z.discriminatedUnion("category", [
  stuSchema,
  ostSchema,
  gstSchema,
  tchSchema,
  otcSchema,
  schSchema,
]);

export type RegistrationInput = z.infer<typeof registrationSchema>;

export const lookupSchema = z
  .object({
    code: z.string().trim().max(32).optional(),
    contact: z.string().trim().max(120).optional(),
    token: z.string().trim().max(64).optional(),
    sendEmail: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.code || v.contact), {
    message: "Provide a mobile number, email, or registration code",
  });
