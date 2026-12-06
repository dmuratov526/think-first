import type { Mood } from "@/lib/store";

/** A small lightbulb character. The mouth and brows change with mood. */
export default function Mascot({ mood, size = 64 }: { mood: Mood; size?: number }) {
  const mouth = mood === "happy" ? "M24 40c2.5 3 9.5 3 12 0" : mood === "sad" ? "M24 42c2.5-3 9.5-3 12 0" : "M25 40.5h10";
  return (
    <svg className={`mascot ${mood}`} viewBox="0 0 60 64" width={size} height={size} aria-hidden="true">
      {mood === "happy" && (
        <g stroke="#f5b400" strokeWidth="2.2" strokeLinecap="round">
          <path d="M8 14l-4-3M52 14l4-3M30 4V0" />
        </g>
      )}
      <path d="M30 6c-11.5 0-19 8-19 18 0 6.5 3.5 10.5 7 14.5 2 2.3 3 4.5 3 7.5h18c0-3 1-5.2 3-7.5 3.5-4 7-8 7-14.5 0-10-7.5-18-19-18Z" fill="#fff4bf" stroke="#111113" strokeWidth="2" strokeLinejoin="round" />
      <rect x="22" y="48" width="16" height="4" rx="1.5" fill="#c9c3ba" stroke="#111113" strokeWidth="2" />
      <rect x="23" y="54" width="14" height="4" rx="1.5" fill="#c9c3ba" stroke="#111113" strokeWidth="2" />
      <circle cx="23" cy="30" r="2.4" fill="#111113" />
      <circle cx="37" cy="30" r="2.4" fill="#111113" />
      {mood === "sad" && <path d="M19 24l6 2M41 24l-6 2" stroke="#111113" strokeWidth="2" strokeLinecap="round" />}
      <path d={mouth} fill="none" stroke="#111113" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
