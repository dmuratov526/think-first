"use client";

import { useEffect, useState } from "react";

export type WidgetData = { streak: number; today: number; goal: number; passes: number; xp: number; level: number };

type App = { name: string; bg: string; glyph: React.ReactNode; onOpen?: () => void };

const G = {
  stroke: { fill: "none", stroke: "#fff", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const },
};

function Icon({ app }: { app: App }) {
  return (
    <button className="app" onClick={app.onOpen} disabled={!app.onOpen}>
      <span className="tile" style={{ background: app.bg }}>
        <svg viewBox="0 0 32 32" width="34" height="34">{app.glyph}</svg>
      </span>
      <span className="name">{app.name}</span>
    </button>
  );
}

export default function HomeScreen({ openAssistant, openThinkFirst, widget }: { openAssistant: () => void; openThinkFirst: () => void; widget: WidgetData }) {
  // Read the date after mount so the server render stays stable.
  const [{ weekday, dayOfMonth }, setDate] = useState({ weekday: "MON", dayOfMonth: 1 });
  useEffect(() => {
    const now = new Date();
    setDate({ weekday: now.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase(), dayOfMonth: now.getDate() });
  }, []);
  const apps: App[] = [
    { name: "Messages", bg: "linear-gradient(#5cf777, #0bbf33)", glyph: <path {...G.stroke} d="M27 15c0 5-5 9-11 9-1.4 0-2.7-.2-3.9-.6L6 25l1.6-4.2C6 19.2 5 17.2 5 15c0-5 5-9 11-9s11 4 11 9Z" /> },
    { name: "Calendar", bg: "#fff", glyph: <><text x="16" y="12" fontSize="7" fill="#e5484d" textAnchor="middle" fontWeight="600">{weekday}</text><text x="16" y="27" fontSize="15" fill="#111" textAnchor="middle" fontWeight="500">{dayOfMonth}</text></> },
    { name: "Photos", bg: "#fff", glyph: <><circle cx="16" cy="9" r="4.5" fill="#ff5a5a" opacity=".85" /><circle cx="22" cy="12.5" r="4.5" fill="#ffb224" opacity=".85" /><circle cx="22" cy="19.5" r="4.5" fill="#86d82f" opacity=".85" /><circle cx="16" cy="23" r="4.5" fill="#2fcfd8" opacity=".85" /><circle cx="10" cy="19.5" r="4.5" fill="#5b7bff" opacity=".85" /><circle cx="10" cy="12.5" r="4.5" fill="#d76bff" opacity=".85" /></> },
    { name: "Camera", bg: "linear-gradient(#8e8e93, #5a5a60)", glyph: <><rect x="5" y="10" width="22" height="15" rx="3" {...G.stroke} /><circle cx="16" cy="17.5" r="4.5" {...G.stroke} /><path {...G.stroke} d="M12 10l1.5-3h5l1.5 3" /></> },
    { name: "Maps", bg: "linear-gradient(#f2f1ea, #d9e9c8)", glyph: <><path d="M4 8h24v16H4z" fill="#b7e3b0" /><path d="M4 18h24" stroke="#fff" strokeWidth="4" /><path d="M14 8v16" stroke="#fff" strokeWidth="4" /><path d="M20 4l-5 24" stroke="#f6c343" strokeWidth="3.5" /></> },
    { name: "Notes", bg: "#fff", glyph: <><rect x="4" y="4" width="24" height="24" rx="4" fill="#ffd60a" /><rect x="4" y="12" width="24" height="16" rx="0" fill="#fff" /><path d="M9 17h14M9 21h10" stroke="#c8c8cc" strokeWidth="1.6" strokeLinecap="round" /></> },
    { name: "Assistant", bg: "#111113", glyph: <path {...G.stroke} strokeWidth={2.4} d="M16 5l2.6 6.4L25 14l-6.4 2.6L16 23l-2.6-6.4L7 14l6.4-2.6L16 5Zm8 15l1.2 2.8L28 24l-2.8 1.2L24 28l-1.2-2.8L20 24l2.8-1.2L24 20Z" />, onOpen: openAssistant },
    { name: "Think First", bg: "linear-gradient(#6a5ff0, #4b3fe0)", glyph: <><path {...G.stroke} d="M16 5a7 7 0 0 1 4 12.8V21h-8v-3.2A7 7 0 0 1 16 5Z" /><path {...G.stroke} d="M13 24.5h6M14 27.5h4" /></>, onOpen: openThinkFirst },
    { name: "Settings", bg: "linear-gradient(#9b9ba1, #6e6e73)", glyph: <><circle cx="16" cy="16" r="4" {...G.stroke} /><path {...G.stroke} d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2.1 2.1M22.4 22.4l2.1 2.1M7.5 24.5l2.1-2.1M22.4 9.6l2.1-2.1" /></> },
  ];
  const dock: App[] = [
    { name: "Phone", bg: "linear-gradient(#5cf777, #0bbf33)", glyph: <path {...G.stroke} d="M11 6l3.5 4-2.3 2.6c1.3 3 3.6 5.3 6.6 6.6l2.6-2.3 4 3.5-2.6 3.2C16 24.5 7.5 16 7.8 8.6L11 6Z" /> },
    { name: "Safari", bg: "linear-gradient(#5ac8fa, #1b7cf2)", glyph: <><circle cx="16" cy="16" r="11" {...G.stroke} strokeWidth={1.6} /><path d="M21 11l-3.2 6.8L11 21l3.2-6.8L21 11Z" fill="#fff" /><path d="M14.2 14.2L11 21l6.8-3.2Z" fill="#ff3b30" /></> },
    { name: "Mail", bg: "linear-gradient(#5ac8fa, #1b7cf2)", glyph: <><rect x="5" y="8" width="22" height="16" rx="3" {...G.stroke} /><path {...G.stroke} d="M5 11l11 7 11-7" /></> },
    { name: "Music", bg: "linear-gradient(#fc5c7d, #f5365c)", glyph: <path {...G.stroke} d="M12 24V9l12-2.5V21M12 24a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm12-3a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z" /> },
  ];
  return (
    <div className="home">
      <button className="widget" onClick={openThinkFirst} aria-label="Open Think First">
        <div className="w-left">
          <div className="w-title">Think First</div>
          <div className="w-big">{widget.streak}-day streak</div>
          <div className="w-sub">Level {widget.level}, {widget.xp} XP</div>
        </div>
        <div className="w-right">
          <div className="w-dots">
            {Array.from({ length: widget.goal }, (_, i) => <i key={i} className={i < widget.today ? "on" : ""} />)}
          </div>
          <div className="w-goal">{Math.min(widget.today, widget.goal)}/{widget.goal} today</div>
        </div>
      </button>
      <div className="apps">{apps.map((a) => <Icon key={a.name} app={a} />)}</div>
      <div className="dots" aria-hidden="true"><i className="on" /><i /></div>
      <div className="dock">{dock.map((a) => <Icon key={a.name} app={a} />)}</div>
    </div>
  );
}
