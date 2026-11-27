"use client";

import { useState, useRef } from "react";
import { Camera, CheckCircle2, Upload, X } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

interface PhotoCropperProps {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
}

const TARGET_SIZE = 400;
const MAX_BYTES = 40 * 1024;

function dataUrlByteSize(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] || "";
  return Math.ceil((base64.length * 3) / 4);
}

export function PhotoCropper({ value, onChange, label }: PhotoCropperProps) {
  const { lang } = useLanguage();
  const isTe = lang === "te";
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sizeKb, setSizeKb] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError(isTe ? "దయచేసి చిత్రం ఫైల్ మాత్రమే ఎంచుకోండి." : "Please select an image file.");
      return;
    }
    setError(null);
    setProcessing(true);
    try {
      const bitmap = await createImageBitmap(file);
      const side = Math.min(bitmap.width, bitmap.height);
      const sx = Math.floor((bitmap.width - side) / 2);
      const sy = Math.floor((bitmap.height - side) / 2);

      const canvas = document.createElement("canvas");
      canvas.width = TARGET_SIZE;
      canvas.height = TARGET_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);
      bitmap.close();

      let quality = 0.85;
      let dataUrl = canvas.toDataURL("image/webp", quality);
      while (dataUrlByteSize(dataUrl) > MAX_BYTES && quality > 0.2) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL("image/webp", quality);
      }

      const finalBytes = dataUrlByteSize(dataUrl);
      if (!dataUrl.startsWith("data:image/webp") || finalBytes > MAX_BYTES) {
        throw new Error(
          isTe
            ? "ఫోటో 40 KB కంటే తక్కువగా కంప్రెస్ చేయలేకపోయాము. దయచేసి వేరే ఫోటో ప్రయత్నించండి."
            : "Could not compress photo under 40 KB WebP. Please try a simpler/smaller photo."
        );
      }

      setSizeKb(Math.round((finalBytes / 1024) * 10) / 10);
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process image");
    } finally {
      setProcessing(false);
    }
  }

  const defaultLabel = isTe
    ? "పాస్‌పోర్ట్ ఫోటో (ఐచ్ఛికం · డ్రాగ్ & డ్రాప్ లేదా అప్‌లోడ్)"
    : "Passport Photo (Optional · Drag & Drop or Upload)";

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-[#7A1424] font-telugu">
        {label || defaultLabel}
      </label>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border-2 border-dashed transition-colors ${
          dragging
            ? "border-[#B3202A] bg-[#F6C21C]/15"
            : "border-[#C8962E] bg-white"
        }`}
      >
        <div className="w-28 h-28 rounded-xl overflow-hidden border-2 border-[#C8962E] bg-[#FBF4E4] shrink-0 flex items-center justify-center relative">
          {value ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt="Cropped preview" className="w-full h-full object-cover" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => {
                  onChange("");
                  setSizeKb(null);
                }}
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#7A1424] text-white flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <Camera className="w-8 h-8 text-[#7A1424]/40" />
          )}
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-xl bg-[#7A1424] text-white font-semibold text-sm hover:bg-[#B3202A] cursor-pointer font-telugu"
          >
            <Upload className="w-4 h-4" />
            {processing
              ? isTe
                ? "కంప్రెస్ అవుతోంది..."
                : "Compressing..."
              : value
                ? isTe
                  ? "ఫోటో మార్చండి"
                  : "Change Photo"
                : isTe
                  ? "ఫోటో ఎంచుకోండి లేదా డ్రాగ్ చేయండి"
                  : "Choose or Drag & Drop Photo"}
          </button>

          <p className="text-xs text-[#2A0E12]/70 font-telugu">
            {isTe
              ? "ఐచ్ఛికం: ఆటోమేటిక్‌గా 400×400 WebP (40 KB లోపు) గా మారుతుంది."
              : "Optional: drag & drop an image here or click to upload (400×400 WebP < 40 KB)."}
          </p>

          {value && sizeKb !== null && (
            <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />{" "}
              {isTe ? `సిద్ధం (${sizeKb} KB WebP)` : `Ready (${sizeKb} KB WebP)`}
            </p>
          )}
          {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
        </div>
      </div>
    </div>
  );
}
