"use client";

import { useMemo } from "react";

const COLORS = ["#4f46e5", "#f5b400", "#1a7f4b", "#e34948", "#2a78d6"];

/** Forty paper bits that fall once. Mount it when something worth celebrating happens. */
export default function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        duration: 1.6 + Math.random() * 0.8,
        rotate: Math.random() * 360,
        color: COLORS[i % COLORS.length],
        w: 6 + Math.random() * 5,
        h: 8 + Math.random() * 6,
      })),
    [],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b) => (
        <i
          key={b.id}
          style={{
            left: `${b.left}%`,
            width: b.w,
            height: b.h,
            background: b.color,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.duration}s`,
            transform: `rotate(${b.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}
