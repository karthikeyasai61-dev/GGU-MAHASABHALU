export const EVENT_CONFIG = {
  teluguTitle: "4వ ప్రపంచ తెలుగు మహాసభలు",
  englishTitle: "4th World Telugu Mahasabhalu",
  organisersLine:
    "Chaitanya Saraswata Parishat · Godavari Global University · KIMS Medical College",
  organisers: [
    {
      name: "Chaitanya Saraswata Parishat",
      teluguName: "చైతన్య సరస్వత పరిషత్",
      logo: "/logos/csp.svg",
    },
    {
      name: "Godavari Global University",
      teluguName: "గోదావరి గ్లోబల్ యూనివర్సిటీ",
      logo: "/logos/ggu.svg",
    },
    {
      name: "KIMS Medical College",
      teluguName: "కిమ్స్ మెడికల్ కాలేజ్",
      logo: "/logos/kims.svg",
    },
  ],
  eventEmblem: "/logos/emblem.png",
  poster: {
    desktop: "/poster.jpg",
    mobile: "/poster-mobile.webp",
  },
  dates: {
    day1: {
      id: "day1" as const,
      label: "Day 1",
      teluguLabel: "మొదటి రోజు",
      dateText: "Saturday, 13 February 2027",
      teluguDateText: "శనివారం, 13 ఫిబ్రవరి 2027",
      isoDate: "2027-02-13",
      timings: "09:00 AM – 06:00 PM IST", // Placeholder: update with exact schedule
    },
    day2: {
      id: "day2" as const,
      label: "Day 2",
      teluguLabel: "రెండవ రోజు",
      dateText: "Sunday, 14 February 2027",
      teluguDateText: "ఆదివారం, 14 ఫిబ్రవరి 2027",
      isoDate: "2027-02-14",
      timings: "09:00 AM – 06:00 PM IST", // Placeholder: update with exact schedule
    },
  },
  venue: {
    name: "Godavari Global University Campus",
    area: "Rajamahendravaram, Andhra Pradesh",
    shortLine: "Godavari Global University Campus, Rajamahendravaram",
    fullAddress:
      "NH-16, Chaitanya Knowledge City, Rajamahendravaram, East Godavari District, Andhra Pradesh 533296", // Placeholder: verify PIN & exact address
    googleMapsUrl:
      "https://maps.google.com/?q=Godavari+Global+University+Rajamahendravaram+Andhra+Pradesh", // Placeholder: replace with exact Google Maps share link
    googleMapsEmbedUrl:
      "https://www.google.com/maps?q=Godavari+Global+University+Rajamahendravaram+Andhra+Pradesh&output=embed", // Placeholder: replace with exact embed URL
    coordinates: {
      lat: 17.0586, // Placeholder: verify exact GGU campus latitude
      lng: 81.8687, // Placeholder: verify exact GGU campus longitude
      radiusMeters: 500, // Allowed check-in radius around venue
    },
  },
  contacts: [
    {
      label: "Registration Helpdesk",
      teluguLabel: "నమోదు సహాయ కేంద్రం",
      phone: "+91 90000 00001", // Placeholder: update with real number
    },
    {
      label: "Event Secretariat",
      teluguLabel: "మహాసభల కార్యాలయం",
      phone: "+91 90000 00002", // Placeholder: update with real number
    },
  ],
  ownColleges: ["Godavari Global University"] as const,
  maxSchoolGroupStudents: 60,
  theme: {
    crimson: "#B3202A",
    marigold: "#F6C21C",
    maroon: "#7A1424",
    cream: "#FBF4E4",
    gold: "#C8962E",
  },
  codePrefix: "TM27",
} as const;

export type CategoryCode = "STU" | "OST" | "GST" | "TCH" | "OTC" | "SCH";

export interface CategoryMeta {
  code: CategoryCode;
  slug: string;
  englishLabel: string;
  teluguLabel: string;
  description: string;
  teluguDescription: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    code: "STU",
    slug: "ggu-students",
    englishLabel: "GGU Students",
    teluguLabel: "జి.జి.యు విద్యార్థులు",
    description: `Students of ${EVENT_CONFIG.ownColleges.join(", ")}`,
    teluguDescription: "గోదావరి గ్లోబల్ యూనివర్సిటీ విద్యార్థులు",
  },
  {
    code: "OST",
    slug: "other-college-students",
    englishLabel: "Other-College Student",
    teluguLabel: "ఇతర కళాశాల విద్యార్థి",
    description: "Students from other colleges & universities",
    teluguDescription: "ఇతర కళాశాలలు మరియు విశ్వవిద్యాలయాల విద్యార్థులు",
  },
  {
    code: "GST",
    slug: "guests",
    englishLabel: "Guest / Delegate",
    teluguLabel: "అతిథి / ప్రతినిధి",
    description: "Writers, artists, scholars, media & international delegates",
    teluguDescription: "రచయితలు, కళాకారులు, పండితులు, మీడియా & ప్రవాస తెలుగువారు",
  },
  {
    code: "TCH",
    slug: "ggu-faculty",
    englishLabel: "GGU Faculty",
    teluguLabel: "జి.జి.యు అధ్యాపకులు",
    description: `Faculty of ${EVENT_CONFIG.ownColleges.join(", ")}`,
    teluguDescription: "గోదావరి గ్లోబల్ యూనివర్సిటీ అధ్యాపకులు",
  },
  {
    code: "OTC",
    slug: "other-college-faculty",
    englishLabel: "Other-College Faculty",
    teluguLabel: "ఇతర కళాశాల అధ్యాపకులు",
    description: "Faculty & researchers from other institutions",
    teluguDescription: "ఇతర విద్యాసంస్థల అధ్యాపకులు మరియు పరిశోధకులు",
  },
  {
    code: "SCH",
    slug: "school-groups",
    englishLabel: "School Group (via Teacher)",
    teluguLabel: "పాఠశాల బృందం (ఉపాధ్యాయుని ద్వారా)",
    description: `One group pass for up to ${EVENT_CONFIG.maxSchoolGroupStudents} students + teachers`,
    teluguDescription: "పాఠశాల విద్యార్థుల బృందానికి ఒకే ఉమ్మడి పాస్",
  },
];

export const CATEGORY_MAP: Record<CategoryCode, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.code, c])
) as Record<CategoryCode, CategoryMeta>;

export function resolveCategoryParam(param: string | null): CategoryCode | null {
  if (!param) return null;
  const trimmed = param.trim();
  const upper = trimmed.toUpperCase() as CategoryCode;
  if (CATEGORY_MAP[upper]) return upper;
  const lower = trimmed.toLowerCase();
  const bySlug = CATEGORIES.find((c) => c.slug === lower);
  return bySlug ? bySlug.code : null;
}
