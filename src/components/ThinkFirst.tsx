"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Phone } from "@/components/Phone";
import HomeScreen from "@/components/HomeScreen";
import Mascot from "@/components/Mascot";
import Confetti from "@/components/Confetti";
import {
  type Attempt,
  type Confidence,
  type Saved,
  CONFIDENCE_LABEL,
  DAILY_GOAL,
  EMPTY,
  FRIENDS,
  SKIP_COST,
  formatTime,
  isPaused,
  isToday,
  level,
  load,
  matchLabel,
  mood,
  save,
  streak,
  thisWeek,
  totalXp,
  weeklyXp,
  xpFor,
  badges,
  streakDays,
  sampleData,
} from "@/lib/store";

type Msg = { id: string; role: "user" | "bot" | "note"; text: string; meta?: string };

type Scored = { answer: string; match?: number; note?: string; mode: "live" | "demo" };

type Flow =
  | { step: "guess"; question: string; guess: string; confidence: Confidence; invalid: boolean }
  | { step: "skip"; question: string; guess: string; confidence: Confidence }
  | { step: "compare"; question: string; guess: string; confidence: Confidence; result: Scored | null; error: string | null; saved: Attempt | null };

const SAMPLES = ["How long do I boil an egg for a soft yolk?", "Is \"lol ok\" a rude reply?", "What's 18% of $62?", "Pasta or tacos tonight?"];
const uid = () => Math.random().toString(36).slice(2, 10);

async function ask(question: string, guess?: string): Promise<Scored> {
  const res = await fetch("/api/answer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question, guess }),
  });
  const data = (await res.json()) as Partial<Scored> & { error?: string };
  if (!res.ok || !data.answer) throw new Error(data.error || "The assistant is unavailable.");
  return { answer: data.answer, match: data.match, note: data.note, mode: data.mode ?? "live" };
}

const Mark = () => (
  <span className="tf-mark" aria-hidden="true">
    <svg viewBox="0 0 32 32" width="16" height="16" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 5a7 7 0 0 1 4 12.8V21h-8v-3.2A7 7 0 0 1 16 5Z" />
      <path d="M13 24.5h6" />
    </svg>
  </span>
);

export default function ThinkFirst() {
  const [screen, setScreen] = useState<"home" | "assistant" | "thinkfirst">("home");
  const [opening, setOpening] = useState(false);
  const [closing, setClosing] = useState(false);
  const [saved, setSaved] = useState<Saved>(load);
  // False during server render and hydration, true afterwards. Gates anything read from storage.
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [chat, setChat] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [flow, setFlow] = useState<Flow | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ready) save(saved);
  }, [saved, ready]);

  // Show the most recent guess from today as an earlier exchange when the chat is first opened.
  const seededChat = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const last = saved.attempts.find((a) => isToday(a.at) && a.id.startsWith("sample-"));
    if (!last || seededChat.current === last.id) return;
    seededChat.current = last.id;
    setChat([
      { id: uid(), role: "user", text: last.question },
      { id: uid(), role: "note", text: `Your guess: ${last.guess}` },
      { id: uid(), role: "bot", text: sampleAnswer(last.question), meta: `${last.match}% match, ${matchLabel(last.match)}, +${last.xp} XP` },
    ]);
  }, [ready, saved.attempts]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [chat, busy]);

  const paused = ready && isPaused(saved);

  function open(next: "assistant" | "thinkfirst") {
    setScreen(next);
    setOpening(true);
    window.setTimeout(() => setOpening(false), 360);
  }
  function goHome() {
    if (screen === "home") return;
    setFlow(null);
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      setScreen("home");
    }, 220);
  }

  function push(...msgs: Omit<Msg, "id">[]) {
    setChat((c) => [...c, ...msgs.map((m) => ({ ...m, id: uid() }))]);
  }

  // Ask without a guess (paused, or skipped once).
  async function askDirect(question: string) {
    push({ role: "user", text: question });
    setSaved((s) => ({ ...s, skips: [...s.skips, new Date().toISOString()] }));
    setBusy(true);
    try {
      const r = await ask(question);
      if (r.mode === "demo") setDemo(true);
      push({ role: "bot", text: r.answer });
    } catch (e) {
      push({ role: "note", text: e instanceof Error ? e.message : "The assistant is unavailable." });
    } finally {
      setBusy(false);
    }
  }

  function submit() {
    const q = input.trim();
    if (!q || busy) return;
    setInput("");
    if (paused) void askDirect(q);
    else setFlow({ step: "guess", question: q, guess: "", confidence: 3, invalid: false });
  }

  async function lockGuess() {
    if (!flow || flow.step !== "guess") return;
    const g = flow.guess.trim();
    if (g.length < 3 || /^(idk|i don'?t know|no idea|\?+)$/i.test(g)) {
      setFlow({ ...flow, invalid: true });
      return;
    }
    const base = { question: flow.question, guess: g, confidence: flow.confidence };
    setFlow({ step: "compare", ...base, result: null, error: null, saved: null });
    try {
      const r = await ask(flow.question, g);
      if (r.mode === "demo") setDemo(true);
      const match = r.match ?? 0;
      const attempt: Attempt = { id: uid(), ...base, match, xp: xpFor(match, base.confidence).total, at: new Date().toISOString() };
      setSaved((s) => ({ ...s, attempts: [attempt, ...s.attempts] }));
      setFlow((f) => (f && f.step === "compare" ? { ...f, result: r, saved: attempt } : f));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "The assistant is unavailable.";
      setFlow((f) => (f && f.step === "compare" ? { ...f, error: msg } : f));
    }
  }

  function pauseFor(kind: "once" | "15m" | "today") {
    if (!flow || flow.step !== "skip") return;
    const q = flow.question;
    if (kind !== "once") {
      const until = new Date();
      if (kind === "15m") until.setMinutes(until.getMinutes() + 15);
      else until.setHours(23, 59, 59, 999);
      setSaved((s) => ({ ...s, pausedUntil: until.toISOString() }));
    }
    setFlow(null);
    void askDirect(q);
  }

  function finish() {
    if (!flow || flow.step !== "compare") return;
    const a = flow.saved;
    push(
      { role: "user", text: flow.question },
      { role: "note", text: `Your guess: ${flow.guess}` },
      { role: "bot", text: flow.result?.answer ?? "No answer this time.", meta: a ? `${a.match}% match, ${matchLabel(a.match)}, +${a.xp} XP` : undefined },
    );
    setFlow(null);
  }

  const backToGuess = (f: Extract<Flow, { step: "skip" }>) => setFlow({ step: "guess", question: f.question, guess: f.guess, confidence: f.confidence, invalid: false });
  const appClass = `app-screen ${opening ? "opening" : ""} ${closing ? "closing" : ""}`;

  return (
    <Phone light={screen === "home"} onHome={goHome}>
      {screen === "home" && (
        <HomeScreen
          openAssistant={() => open("assistant")}
          openThinkFirst={() => open("thinkfirst")}
          widget={{
            streak: ready ? streak(saved.attempts) : 0,
            today: ready ? saved.attempts.filter((a) => isToday(a.at)).length : 0,
            goal: DAILY_GOAL,
            xp: ready ? totalXp(saved) : 0,
            level: ready ? level(totalXp(saved)).n : 1,
            mood: ready ? mood(saved).mood : "neutral",
          }}
        />
      )}

      {screen === "thinkfirst" && (
        <div className={appClass}>
          <Progress saved={ready ? saved : EMPTY} onResume={() => setSaved((s) => ({ ...s, pausedUntil: null }))} onReset={(kind) => setSaved(kind === "sample" ? sampleData() : EMPTY)} />
        </div>
      )}

      {screen === "assistant" && (
        <div className={appClass}>
          <section className="screen">
            <header className="top">
              <button className="iconbtn" aria-label="Menu">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h10M4 17h16" /></svg>
              </button>
              <h1>
                Assistant
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
              </h1>
              <button className="iconbtn" aria-label="New chat" onClick={() => setChat([])}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
              </button>
            </header>
            <div className="scroll" ref={scrollRef}>
              {paused && saved.pausedUntil && (
                <div className="banner">
                  <span>Think First is off until {formatTime(saved.pausedUntil)}</span>
                  <button onClick={() => setSaved((s) => ({ ...s, pausedUntil: null }))}>Turn on</button>
                </div>
              )}
              {chat.length === 0 ? (
                <div className="empty">
                  <h2>What can I help with?</h2>
                  <div className="chips">
                    {SAMPLES.map((s) => (
                      <button key={s} className="chip" onClick={() => { setInput(s); inputRef.current?.focus(); }}>{s}</button>
                    ))}
                  </div>
                </div>
              ) : (
                chat.map((m) => (
                  <div key={m.id} className={`msg ${m.role}`}>
                    {m.text}
                    {m.meta && <span className="meta">{m.meta}</span>}
                  </div>
                ))
              )}
              {busy && <div className="typing" aria-label="Assistant is typing"><i /><i /><i /></div>}
            </div>
            <form className="composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <button type="button" className="round" aria-label="Attach">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              </button>
              <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything" aria-label="Your question" autoComplete="off" />
              {input.trim() ? (
                <button type="submit" className="round send" disabled={busy} aria-label="Send">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></svg>
                </button>
              ) : (
                <button type="button" className="round" aria-label="Voice">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3Z" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                </button>
              )}
            </form>
          </section>
          {demo && <div className="demo-tag">Demo answers</div>}
        </div>
      )}

      {screen === "assistant" && flow?.step === "guess" && (
        <>
          <div className="dim" />
          <div className="sheet" role="dialog" aria-label="Your guess">
            <div className="grab" />
            <div className="tf-head"><Mark />Think First</div>
            <div className="quote"><span>You asked </span>{flow.question}</div>
            <h2>What do you think?</h2>
            <p className="lead">Your own answer first. A rough one is fine.</p>
            <textarea
              className={`guess ${flow.invalid ? "bad" : ""}`}
              value={flow.guess}
              ref={(el) => el?.focus({ preventScroll: true })}
              placeholder="Your guess"
              onChange={(e) => setFlow({ ...flow, guess: e.target.value, invalid: false })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void lockGuess();
                }
              }}
            />
            {flow.invalid && <p className="hint bad">A real guess is needed, even a rough one.</p>}
            <div className="slider-head">
              <span className="label">How sure are you?</span>
              <span className="slider-val">{CONFIDENCE_LABEL[flow.confidence]}</span>
            </div>
            <input
              className="slider"
              type="range"
              min={1}
              max={5}
              step={1}
              value={flow.confidence}
              aria-label="How sure are you"
              style={{ ["--p" as string]: `${((flow.confidence - 1) / 4) * 100}%` }}
              onChange={(e) => setFlow({ ...flow, confidence: Number(e.target.value) as Confidence })}
            />
            <div className="slider-ends"><span>Not sure</span><span>Sure</span></div>
            <div className="stack">
              <button className="btn primary" onClick={() => void lockGuess()}>Save guess and ask</button>
              <button className="btn text" onClick={() => setFlow({ step: "skip", question: flow.question, guess: flow.guess, confidence: flow.confidence })}>Skip the guess</button>
            </div>
          </div>
        </>
      )}

      {screen === "assistant" && flow?.step === "skip" && (
        <div className="modal-wrap">
          <div className="dim" onClick={() => backToGuess(flow)} />
          <div className="modal" role="dialog" aria-label="Skip the guess">
            <Mascot mood="sad" size={56} />
            <h2>Skip the guess?</h2>
            <p>
              The question goes to the assistant as is. Skipping costs {SKIP_COST} XP.
              {(() => {
                const n = saved.skips.filter((d) => isToday(d)).length;
                return n ? ` You have skipped ${n} ${n === 1 ? "time" : "times"} today.` : "";
              })()}
            </p>
            <button className="opt" onClick={() => pauseFor("once")}>Just this once</button>
            <button className="opt" onClick={() => pauseFor("15m")}>Pause for 15 minutes</button>
            <button className="opt" onClick={() => pauseFor("today")}>Pause for today</button>
            <button className="opt cancel" onClick={() => backToGuess(flow)}>Cancel</button>
          </div>
        </div>
      )}

      {screen === "assistant" && flow?.step === "compare" && (
        <>
          <div className="dim" />
          <div className="sheet" role="dialog" aria-label="Compare">
            <div className="grab" />
            {flow.saved && flow.result ? (
              <ScoreCard attempt={flow.saved} note={flow.result.note} />
            ) : (
              <div className="tf-head"><Mark />Think First</div>
            )}
            <div className="card you">
              <div className="who">You, {CONFIDENCE_LABEL[flow.confidence].toLowerCase()}</div>
              <div className="body">{flow.guess}</div>
            </div>
            <div className="card">
              <div className="who">Assistant</div>
              {flow.result ? <div className="body">{flow.result.answer}</div> : flow.error ? <div className="body muted">{flow.error}</div> : <div className="wait"><i /> Thinking</div>}
            </div>
            <div className="stack">
              {flow.result || flow.error ? <button className="btn primary" onClick={finish}>Done</button> : <button className="btn text" onClick={() => setFlow(null)}>Cancel</button>}
            </div>
          </div>
        </>
      )}
    </Phone>
  );
}

function Ring({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--bg-3)" strokeWidth="6" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 32 32)" />
      <text x="32" y="36.5" textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--ink)">{value}%</text>
    </svg>
  );
}

function useCountUp(target: number, ms = 700): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function ScoreCard({ attempt, note }: { attempt: Attempt; note?: string }) {
  const xp = xpFor(attempt.match, attempt.confidence);
  const shown = useCountUp(xp.total);
  const m = attempt.match >= 70 ? "happy" : attempt.match >= 40 ? "neutral" : "sad";
  return (
    <div className="score">
      {attempt.match >= 70 && <Confetti />}
      <Ring value={attempt.match} />
      <div className="score-text">
        <div className="score-title">{matchLabel(attempt.match)}, +{shown} XP</div>
        <div className="score-sub">{note || "Scored against the assistant's answer."}</div>
        <div className="score-xp">
          {xp.base} for guessing first, {xp.closeness} for closeness{xp.calibration ? `, ${xp.calibration} for knowing how sure you were` : ""}
        </div>
      </div>
      <Mascot mood={m} size={52} />
    </div>
  );
}

function Progress({ saved, onResume, onReset }: { saved: Saved; onResume: () => void; onReset: (kind: "sample" | "empty") => void }) {
  const [tab, setTab] = useState<"today" | "friends">("today");
  const all = saved.attempts;
  const week = thisWeek(all);
  const xp = totalXp(saved);
  const lv = level(xp);
  const today = all.filter((a) => isToday(a.at)).length;
  const avg = week.length ? Math.round(week.reduce((s, a) => s + a.match, 0) / week.length) : 0;
  const total = all.length + saved.skips.length;
  const thinksFirst = total ? all.length / total : 0;
  const board = [...FRIENDS, { name: "You", xp, thinksFirst }].sort((a, b) => b.xp - a.xp);
  const days = weeklyXp(all);
  const maxDay = Math.max(1, ...days.map((d) => d.xp));
  const m = mood(saved);
  const paused = isPaused(saved);

  return (
    <section className="screen">
      <header className="top plain">
        <h1>Think First</h1>
        <div className="segtabs" role="tablist">
          <button role="tab" aria-selected={tab === "today"} className={tab === "today" ? "on" : ""} onClick={() => setTab("today")}>Today</button>
          <button role="tab" aria-selected={tab === "friends"} className={tab === "friends" ? "on" : ""} onClick={() => setTab("friends")}>Friends</button>
        </div>
      </header>
      <div className="scroll">
        {tab === "today" ? (
          <>
            <div className="buddy">
              <Mascot mood={m.mood} size={72} />
              <div className="bubble">{m.line}</div>
            </div>

            <div className="levelbar">
              <div className="levelhead">
                <span className="lv">Level {lv.n}</span>
                <span className="muted">{lv.into} / {lv.size} XP</span>
              </div>
              <div className="track"><div className="fill" style={{ width: `${(lv.into / lv.size) * 100}%` }} /></div>
            </div>

            <div className="row3">
              <div className="stat"><div className="n">{streak(all)}</div><div className="t">day streak</div></div>
              <div className="stat">
                <div className="n goal"><Goal done={today} total={DAILY_GOAL} />{Math.min(today, DAILY_GOAL)}/{DAILY_GOAL}</div>
                <div className="t">guesses today</div>
              </div>
              <div className="stat"><div className="n">{avg}%</div><div className="t">average match</div></div>
            </div>

            <div className="days">
              {streakDays(all).map((d, i) => (
                <div key={i} className={`day ${d.done ? "done" : ""} ${d.today ? "today" : ""}`}>
                  <span className="dot">{d.done ? <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg> : null}</span>
                  <span className="l">{d.label}</span>
                </div>
              ))}
            </div>

            <div className="section">
              <h3>Badges</h3>
              <div className="badges">
                {badges(saved).map((b) => (
                  <div key={b.id} className={`badge ${b.earned ? "earned" : ""}`} title={b.hint}>
                    <span className="icon"><BadgeIcon id={b.id} /></span>
                    <span className="bn">{b.name}</span>
                    <span className="bh">{b.hint}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="section">
              <h3>XP this week</h3>
              <div className="chart">
                {days.map((d, i) => (
                  <div key={i} className={`col ${d.today ? "today" : ""}`}>
                    <span className="v">{d.xp || ""}</span>
                    <div className="bar" style={{ height: `${Math.max(d.xp ? 6 : 2, (d.xp / maxDay) * 100)}%` }} />
                    <span className="l">{d.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {paused && saved.pausedUntil && (
              <div className="banner" style={{ marginTop: 18 }}>
                <span>Guess first is off until {formatTime(saved.pausedUntil)}</span>
                <button onClick={onResume}>Turn on</button>
              </div>
            )}

            <div className="section">
              <h3>Recent guesses</h3>
              {all.length === 0 ? (
                <p className="muted">Nothing yet. Open Assistant and ask something.</p>
              ) : (
                <div className="list">
                  {all.slice(0, 4).map((a) => (
                    <div key={a.id} className="item">
                      <div className="q">{a.question}</div>
                      <div className="g">{a.guess}</div>
                      <div className="v">{a.match}% match, +{a.xp} XP</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="section why">
              <h3>Why the guess comes first</h3>
              <p>
                People remember an answer better when they tried to produce it themselves first, even when their attempt was wrong.
                <cite>Kornell, Hays and Bjork, Journal of Experimental Psychology, 2009</cite>
              </p>
              <p>
                Students who practised with an AI that gave answers on request scored 17% lower on the exam without it. A version that gave hints instead of answers showed no loss.
                <cite>Bastani et al., PNAS, 2025, about 1,000 high-school students</cite>
              </p>
              <p>
                Asking people to commit to their own judgment before seeing the AI answer reduced blind acceptance of wrong suggestions more than explanations did.
                <cite>Buçinca, Malaya and Gajos, CSCW, 2021</cite>
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="podium">
              {board.slice(0, 3).map((p, i) => (
                <div key={p.name} className={`step s${i + 1} ${p.name === "You" ? "me" : ""}`}>
                  <span className="avatar">{p.name[0]}</span>
                  <span className="pn">{p.name}</span>
                  <span className="px">{p.xp} XP</span>
                  <span className="pb">{i + 1}</span>
                </div>
              ))}
            </div>
            <h3 className="boardhead">This week</h3>
            <div className="board">
              {board.map((p, i) => (
                <div key={p.name} className={`row ${p.name === "You" ? "me" : ""}`}>
                  <span className="rank">{i + 1}</span>
                  <span className="avatar" style={{ background: p.name === "You" ? "var(--accent)" : "var(--bg-3)", color: p.name === "You" ? "#fff" : "var(--ink)" }}>{p.name[0]}</span>
                  <span className="who">
                    <span className="name">{p.name}</span>
                    <span className="tf">{Math.round(p.thinksFirst * 100)}% thinks first</span>
                  </span>
                  <span className="xp">{p.xp} XP</span>
                </div>
              ))}
            </div>
            {(() => {
              const me = board.findIndex((p) => p.name === "You");
              const ahead = me > 0 ? board[me - 1] : null;
              return ahead ? <p className="gap">{ahead.xp - xp + 1} XP to pass {ahead.name}.</p> : <p className="gap">You lead this week.</p>;
            })()}
            <button className="btn plain" style={{ marginTop: 14 }}>Invite a friend</button>
            <p className="muted small">Thinks first is the share of questions guessed before asking. Skips cost {SKIP_COST} XP. Friends are sample data for now.</p>
            <div className="resets">
              <button className="linkish" onClick={() => onReset("sample")}>Load sample history</button>
              <button className="linkish" onClick={() => onReset("empty")}>Start from zero</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Goal({ done, total }: { done: number; total: number }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  const k = Math.min(1, done / total);
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <circle cx="12" cy="12" r={r} fill="none" stroke="var(--bg-3)" strokeWidth="4" />
      <circle cx="12" cy="12" r={r} fill="none" stroke="var(--good)" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - k)} transform="rotate(-90 12 12)" />
    </svg>
  );
}

function BadgeIcon({ id }: { id: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (id) {
    case "first": return <svg viewBox="0 0 24 24" {...p}><path d="M12 3v14M6 11l6 6 6-6" /></svg>;
    case "three": return <svg viewBox="0 0 24 24" {...p}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>;
    case "streak": return <svg viewBox="0 0 24 24" {...p}><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4 1-6 1-9Z" /></svg>;
    case "sharp": return <svg viewBox="0 0 24 24" {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" fill="currentColor" /></svg>;
    case "ten": return <svg viewBox="0 0 24 24" {...p}><path d="M4 18h16M6 18V9M10 18V5M14 18v-7M18 18v-4" /></svg>;
    default: return <svg viewBox="0 0 24 24" {...p}><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z" /></svg>;
  }
}

function sampleAnswer(question: string): string {
  if (/egg/i.test(question)) return "For a soft, jammy yolk, boil the egg for 6 to 7 minutes, then move it to cold water for a minute so it stops cooking.";
  if (/lol ok/i.test(question)) return "On its own it can read as dismissive, especially in a text. Adding a few words, like \"lol ok, sounds good\", makes it land as friendly.";
  if (/18%/.test(question)) return "18% of $62 is $11.16. A quick way: 10% is $6.20, 8% is $4.96, together $11.16.";
  return "Earlier answer.";
}
