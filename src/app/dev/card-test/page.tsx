"use client";

import { SiteHeader } from "@/components/SiteHeader";
import { ResponsiveIdCard, type IdCardData } from "@/components/IdCardCanvas";

const SAMPLE_CARDS: IdCardData[] = [
  {
    code: "TM27-STU-7K9MP",
    category: "STU",
    qrToken: "0123456789abcdef0123456789abcdef",
    name: "శ్రీలక్ష్మీ నరసింహ శాస్త్రి కృష్ణమూర్తి",
    cardDetailsLine: "CSE · Year 3 (A) · 24GGU1A0542",
    cardFromLine: "Godavari Global University",
    photoDataUrl: "",
  },
  {
    code: "TM27-OST-4R8WX",
    category: "OST",
    qrToken: "fedcba9876543210fedcba9876543210",
    name: "అక్షయ కుమార్ రెడ్డి వెంకటేశ్వర్లు",
    cardDetailsLine: "Telugu Literature · Year 2",
    cardFromLine: "Andhra University, Visakhapatnam",
    photoDataUrl: "",
  },
  {
    code: "TM27-GST-9H3ZN",
    category: "GST",
    qrToken: "abcdef0123456789abcdef0123456789",
    name: "డా. జ్యోత్స్నా దేవి ప్రసూన శాస్త్రి",
    cardDetailsLine: "Scholar · Sahitya Akademi Awardee",
    cardFromLine: "Hyderabad, India",
    photoDataUrl: "",
  },
  {
    code: "TM27-TCH-2V6PQ",
    category: "TCH",
    qrToken: "11223344556677889900aabbccddeeff",
    name: "ప్రొ. సుబ్రహ్మణ్య శర్మ దక్షిణామూర్తి",
    cardDetailsLine: "Professor · Department of Telugu",
    cardFromLine: "Godavari Global University",
    photoDataUrl: "",
  },
  {
    code: "TM27-OTC-5M4YJ",
    category: "OTC",
    qrToken: "ffeeddccbbaa00998877665544332211",
    name: "ఆచార్య శ్రీనివాస రావు విశ్వనాథ్",
    cardDetailsLine: "Associate Professor · Classical Studies",
    cardFromLine: "Sri Venkateswara University, Tirupati",
    photoDataUrl: "",
  },
  {
    code: "TM27-SCH-8N2KL",
    category: "SCH",
    qrToken: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
    name: "శ్రీమతి కనకదుర్గ స్త్రీరత్నం",
    cardDetailsLine: "45 Students + 3 Teachers",
    cardFromLine: "Z.P. High School, Kadiyam",
    photoDataUrl: "",
  },
];

export default function CardTestPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="max-w-6xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#7A1424]">
            ID Card Visual Typography Test (/dev/card-test)
          </h1>
          <p className="text-sm text-[#2A0E12]/75">
            Verifying self-hosted Dhurjati &amp; Anek Telugu rendering across all 6
            categories with long Telugu names and conjunct letters (శ్రీ, క్ష, స్త్ర).
          </p>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-8 justify-items-center">
          {SAMPLE_CARDS.map((card) => (
            <div key={card.code} className="space-y-2 text-center">
              <div className="text-xs font-mono font-bold text-[#7A1424]">
                {card.category} — {card.code}
              </div>
              <ResponsiveIdCard data={card} />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
