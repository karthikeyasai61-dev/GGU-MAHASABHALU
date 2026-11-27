export function MandalaBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none select-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Center Full Rotating Mandala */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] sm:w-[560px] sm:h-[560px] opacity-20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/mandala.png"
          alt=""
          className="w-full h-full object-contain animate-spin-slow"
        />
      </div>

      {/* Left Half Rotating Mandala */}
      <div className="absolute top-1/2 -translate-y-1/2 -left-[150px] sm:-left-[210px] w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] opacity-25">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/mandala.png"
          alt=""
          className="w-full h-full object-contain animate-spin-slow"
        />
      </div>

      {/* Right Half Rotating Mandala */}
      <div className="absolute top-1/2 -translate-y-1/2 -right-[150px] sm:-right-[210px] w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] opacity-25">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/mandala.png"
          alt=""
          className="w-full h-full object-contain animate-spin-slow-reverse"
        />
      </div>
    </div>
  );
}
