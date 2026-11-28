import type { Metadata, Viewport } from "next";
import { Anek_Telugu, Cinzel_Decorative, Dhurjati, Inter } from "next/font/google";
import { EVENT_CONFIG } from "../../event.config";
import { LanguageProvider } from "@/components/LanguageProvider";
import { MandalaBackdrop } from "@/components/MandalaBackdrop";
import "./globals.css";

const cinzelDecorative = Cinzel_Decorative({
  weight: ["700", "900"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
  fallback: ["Georgia", "serif"],
});

const dhurjati = Dhurjati({
  weight: "400",
  subsets: ["telugu", "latin"],
  display: "swap",
  variable: "--font-dhurjati",
  fallback: ["Anek Telugu", "Noto Sans Telugu", "serif"],
});

const anekTelugu = Anek_Telugu({
  weight: ["400", "500", "600"],
  subsets: ["telugu", "latin"],
  display: "swap",
  variable: "--font-anek-telugu",
  fallback: ["Noto Sans Telugu", "sans-serif"],
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: `${EVENT_CONFIG.teluguTitle} | ${EVENT_CONFIG.englishTitle}`,
  description: `Official registration & delegate pass portal for ${EVENT_CONFIG.englishTitle} (${EVENT_CONFIG.teluguTitle}) on ${EVENT_CONFIG.dates.day1.dateText} & ${EVENT_CONFIG.dates.day2.dateText} at ${EVENT_CONFIG.venue.shortLine}.`,
  manifest: "/manifest.json",
  icons: {
    icon: "/logos/emblem.png",
    apple: "/logos/emblem.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#7A1424",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="te"
      className={`${dhurjati.variable} ${anekTelugu.variable} ${inter.variable} ${cinzelDecorative.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FBF4E4] text-[#2A0E12] font-sans selection:bg-[#F6C21C] selection:text-[#7A1424]">
        <MandalaBackdrop />
        <LanguageProvider>
          <div className="relative z-10 flex-1 flex flex-col">{children}</div>
        </LanguageProvider>
      </body>
    </html>
  );
}
