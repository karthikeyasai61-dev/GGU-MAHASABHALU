"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { toBlob } from "html-to-image";
import { CATEGORY_MAP, EVENT_CONFIG, type CategoryCode } from "../../event.config";

export interface IdCardData {
  code: string;
  category: CategoryCode;
  qrToken: string;
  name: string;
  cardDetailsLine: string;
  cardFromLine: string;
  photoDataUrl: string;
  schoolStudentCount?: number;
  schoolTeacherCount?: number;
}

export async function renderElementToPngUnder400KB(
  element: HTMLElement
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const ratios = [1, 0.85, 0.72, 0.6];
  for (const pixelRatio of ratios) {
    const blob = await toBlob(element, {
      width: 1080,
      height: 1520,
      pixelRatio,
      cacheBust: true,
      backgroundColor: "#FBF4E4",
    });
    if (blob && blob.size <= 400 * 1024) {
      return blob;
    }
  }

  // Fallback: return smallest possible
  const fallback = await toBlob(element, {
    width: 1080,
    height: 1520,
    pixelRatio: 0.5,
    cacheBust: true,
    backgroundColor: "#FBF4E4",
  });
  if (!fallback) throw new Error("Failed to render ID card PNG");
  return fallback;
}

export function IdCardSurface({
  data,
  cardRef,
}: {
  data: IdCardData;
  cardRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const cat = CATEGORY_MAP[data.category];

  useEffect(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const scanUrl = `${origin}/scan?code=${encodeURIComponent(data.code)}&token=${encodeURIComponent(data.qrToken)}`;
    QRCode.toDataURL(scanUrl, {
      width: 300,
      margin: 1,
      color: { dark: "#2A0E12", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    }).then(setQrDataUrl);
  }, [data.code, data.qrToken]);

  const isSchool = data.category === "SCH";

  return (
    <div
      ref={cardRef}
      style={{
        width: 1080,
        height: 1520,
        backgroundColor: "#FBF4E4",
        color: "#2A0E12",
        border: "14px solid #7A1424",
        boxSizing: "border-box",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        overflow: "hidden",
      }}
    >
      {/* Inner Gold Frame */}
      <div
        style={{
          position: "absolute",
          inset: 14,
          border: "4px solid #C8962E",
          pointerEvents: "none",
          zIndex: 10,
        }}
      />

      {/* Top Header */}
      <div
        style={{
          backgroundColor: "#7A1424",
          borderBottom: "10px solid #F6C21C",
          padding: "38px 48px 30px",
          textAlign: "center",
          color: "#FBF4E4",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={EVENT_CONFIG.eventEmblem}
            alt="Emblem"
            style={{
              width: 82,
              height: 82,
              borderRadius: "9999px",
              border: "3px solid #F6C21C",
              backgroundColor: "#7A1424",
            }}
          />
          <div style={{ textAlign: "left" }}>
            <div
              className="font-telugu-title"
              style={{
                fontSize: 56,
                lineHeight: 1.15,
                color: "#F6C21C",
                letterSpacing: "0.01em",
              }}
            >
              {EVENT_CONFIG.teluguTitle}
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: "#FBF4E4",
                marginTop: 4,
              }}
            >
              {EVENT_CONFIG.englishTitle}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div
        style={{
          flex: 1,
          padding: "36px 56px 24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          textAlign: "center",
        }}
      >
        {/* Category Badge */}
        <div
          style={{
            backgroundColor: "#B3202A",
            color: "#FFFFFF",
            border: "3px solid #F6C21C",
            borderRadius: 9999,
            padding: "12px 34px",
            fontSize: 26,
            fontWeight: 700,
          }}
          className="font-telugu"
        >
          {cat.teluguLabel} · {cat.englishLabel}
        </div>

        {/* Photo */}
        <div
          style={{
            width: 340,
            height: 340,
            borderRadius: 28,
            border: "8px solid #C8962E",
            backgroundColor: "#FFFFFF",
            overflow: "hidden",
            boxShadow: "0 12px 28px rgba(122, 20, 36, 0.18)",
          }}
        >
          {data.photoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.photoDataUrl}
              alt={data.name}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#FBF4E4",
                padding: 24,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={EVENT_CONFIG.eventEmblem}
                alt={EVENT_CONFIG.englishTitle}
                style={{ width: 180, height: 180, objectFit: "contain" }}
              />
            </div>
          )}
        </div>

        {/* Name & Details */}
        <div style={{ width: "100%", paddingInline: 16 }}>
          {isSchool && (
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: "#B3202A",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 4,
              }}
            >
              Group Leader (Teacher)
            </div>
          )}
          <div
            className="font-telugu"
            style={{
              fontSize: 48,
              fontWeight: 600,
              lineHeight: 1.25,
              color: "#7A1424",
              wordBreak: "break-word",
            }}
          >
            {data.name}
          </div>

          <div
            className="font-telugu"
            style={{
              fontSize: 28,
              fontWeight: 500,
              color: "#2A0E12",
              marginTop: 12,
              lineHeight: 1.35,
            }}
          >
            {data.cardDetailsLine}
          </div>

          <div
            className="font-telugu"
            style={{
              fontSize: 26,
              fontWeight: 600,
              color: "#B3202A",
              marginTop: 8,
              lineHeight: 1.35,
            }}
          >
            {data.cardFromLine}
          </div>
        </div>

        {/* Code + QR Row */}
        <div
          style={{
            width: "100%",
            backgroundColor: "#FFFFFF",
            border: "4px solid #C8962E",
            borderRadius: 24,
            padding: "22px 32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div style={{ textAlign: "left", flex: 1 }}>
            <div
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: "#7A1424",
                letterSpacing: "0.08em",
              }}
            >
              DELEGATE PASS CODE
            </div>
            <div
              style={{
                fontFamily: "monospace",
                fontSize: 46,
                fontWeight: 800,
                color: "#B3202A",
                letterSpacing: "0.06em",
                marginTop: 6,
              }}
            >
              {data.code}
            </div>
            <div style={{ fontSize: 22, color: "#2A0E12", marginTop: 10 }}>
              <strong>{EVENT_CONFIG.dates.day1.dateText}</strong> &amp;{" "}
              <strong>{EVENT_CONFIG.dates.day2.dateText}</strong>
            </div>
            <div style={{ fontSize: 21, color: "#7A1424", marginTop: 4 }}>
              {EVENT_CONFIG.venue.name}, {EVENT_CONFIG.venue.area}
            </div>
          </div>

          <div
            style={{
              width: 210,
              height: 210,
              border: "3px solid #C8962E",
              borderRadius: 16,
              padding: 8,
              backgroundColor: "#FFFFFF",
              flexShrink: 0,
            }}
          >
            {qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR ${data.code}`}
                style={{ width: "100%", height: "100%" }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          backgroundColor: "#7A1424",
          borderTop: "6px solid #F6C21C",
          padding: "20px 40px",
          color: "#FBF4E4",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 600, color: "#F6C21C" }}>
          {EVENT_CONFIG.organisersLine}
        </div>
      </div>
    </div>
  );
}

export function ResponsiveIdCard({
  data,
  exportRef,
}: {
  data: IdCardData;
  exportRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const targetRef = exportRef || internalRef;

  return (
    <div className="flex flex-col items-center">
      {/* Scaled Preview for Mobile & Desktop */}
      <div className="w-[324px] h-[456px] sm:w-[405px] sm:h-[570px] overflow-hidden rounded-2xl shadow-2xl border border-[#C8962E]">
        <div className="origin-top-left scale-[0.3] sm:scale-[0.375]">
          <IdCardSurface data={data} />
        </div>
      </div>

      {/* Hidden full-size 1080x1520 surface for crisp PNG export */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-9999px",
          top: 0,
          pointerEvents: "none",
        }}
      >
        <IdCardSurface data={data} cardRef={targetRef} />
      </div>
    </div>
  );
}
