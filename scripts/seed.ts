import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "../src/lib/firebase-admin";
import {
  buildCardLines,
  generateQrToken,
  generateRegistrationCode,
} from "../src/lib/codes";
import type { RegistrationInput } from "../src/lib/validation";

// Tiny 1x1 transparent WebP data URL for seed data
const SAMPLE_WEBP =
  "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";

const SAMPLES: RegistrationInput[] = [
  {
    category: "STU",
    name: "శ్రీనివాస్ కుమార్",
    email: "student.own@example.com",
    countryCode: "+91",
    phone: "9876543210",
    rollNo: "24GGU1A0501",
    branch: "CSE",
    year: "3",
    section: "A",
    photoDataUrl: SAMPLE_WEBP,
  },
  {
    category: "OST",
    name: "అక్షయ రావు",
    email: "student.other@example.com",
    countryCode: "+91",
    phone: "9876543211",
    college: "Andhra University",
    branch: "Telugu Literature",
    year: "2",
    city: "Visakhapatnam",
    photoDataUrl: SAMPLE_WEBP,
  },
  {
    category: "GST",
    name: "డా. జ్యోత్స్నా శాస్త్రి",
    email: "",
    countryCode: "+1",
    phone: "9876543215",
    role: "scholar",
    designationOrOrg: "Telugu Literary Society",
    city: "Dallas",
    country: "USA",
    photoDataUrl: SAMPLE_WEBP,
  },
  {
    category: "TCH",
    name: "ప్రొ. సుబ్రహ్మణ్య శర్మ",
    email: "teacher.own@example.com",
    countryCode: "+91",
    phone: "9876543212",
    department: "Telugu",
    designation: "Professor",
    photoDataUrl: SAMPLE_WEBP,
  },
  {
    category: "OTC",
    name: "ఆచార్య వెంకటేశ్వర్లు",
    email: "teacher.other@example.com",
    countryCode: "+91",
    phone: "9876543213",
    college: "Sri Venkateswara University",
    department: "Classical Telugu",
    designation: "Associate Professor",
    city: "Tirupati",
    photoDataUrl: SAMPLE_WEBP,
  },
  {
    category: "SCH",
    name: "శ్రీమతి కనకదుర్గ",
    email: "school.group@example.com",
    countryCode: "+91",
    phone: "9876543214",
    schoolName: "Z.P. High School",
    town: "Kadiyam",
    studentCount: 45,
    teacherCount: 3,
    photoDataUrl: "",
  },
];

async function main() {
  const db = getAdminDb();
  const nowIso = new Date().toISOString();

  for (const item of SAMPLES) {
    const code = generateRegistrationCode(item.category);
    const qrToken = generateQrToken();
    const { detailsLine, fromLine } = buildCardLines(item);

    await db
      .collection("registrations")
      .doc(code)
      .create({
        code,
        category: item.category,
        qrToken,
        name: item.name,
        email: item.email || null,
        phone: item.phone ? `${item.countryCode}${item.phone}` : null,
        phoneDigits: item.phone ? `91${item.phone}` : null,
        countryCode: item.phone ? item.countryCode : null,
        details: item,
        cardDetailsLine: detailsLine,
        cardFromLine: fromLine,
        emailStatus: item.email ? "pending" : "none",
        cardEmailSent: false,
        attendance: {},
        deleted: false,
        deletedAt: null,
        deletedBy: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

    await db.collection("photos").doc(code).set({
      code,
      dataUrl: item.photoDataUrl,
      createdAt: nowIso,
    });

    await db
      .collection("stats")
      .doc("summary")
      .set(
        {
          totalRegistrations: FieldValue.increment(1),
          byCategory: { [item.category]: FieldValue.increment(1) },
          updatedAt: nowIso,
        },
        { merge: true }
      );

    await db.collection("audit_logs").add({
      timestamp: FieldValue.serverTimestamp(),
      createdAtIso: nowIso,
      action: "registration",
      code,
      actor: "seed:script",
      details: { category: item.category },
    });

    console.log(`Seeded ${item.category}: ${code} (token: ${qrToken})`);
  }

  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
