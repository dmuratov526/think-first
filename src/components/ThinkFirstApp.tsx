"use client";

import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ask } from "@/lib/ask";
import {
  type Saved,
  DAILY_GOAL,
  FRIEND_STREAK,
  GUESS_OFF,
  MAX_PASSES,
  TEAM_GOAL,
  XP,
  addGuess,
  board,
  dayKey,
  daysToNextPass,
  level,
  matchLabel,
  pendingSkips,
  setMatch,
  streak,
  streakLabel,
  todayCount,
  totalXp,
  uid,
  weekDays,
  weekGuesses,
  weekXp,
  xpFor,
} from "@/lib/store";

export type Tab = "today" | "friends" | "you";

type Props = {
  saved: Saved;
  update: Dispatch<SetStateAction<Saved>>;
  tab: Tab;
  setTab: (t: Tab) => void;
  onBack?: () => void; // set when Think First was opened from the Assistant
  onAsk: () => void;
  onSecondChances: () => void;
  onReset: (kind: "sample" | "empty") => void;
  onDemo: () => void;
  onGoal: () => void;
};

const svg = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
const TABS: Array<{ id: Tab; label: string; icon: ReactNode }> = [
  { id: "today", label: "Today", icon: <svg {...svg}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" /></svg> },
  { id: "friends", label: "Friends", icon: <svg {...svg}><circle cx="9" cy="9" r="3.5" /><path d="M2.5 19.5c.6-3.3 3.2-5 6.5-5s5.9 1.7 6.5 5" /><circle cx="17.5" cy="8" r="2.5" /><path d="M17.5 13.5c2.2.2 3.700 1.500 4.200 3.800" /></svg> },
  { id: "you", label: "You", icon: <svg {...svg}><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20c.8-3.700 3.800-5.500 7.500-5.500s6.700 1.800 7.500 5.500" /></svg> },
];

const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
);

/** The one thing the app is about: today's three guesses and the streak they protect. */
function Hero({ saved }: { saved: Saved }) {
  const run = streak(saved);
  const today = todayCount(saved);
  const left = DAILY_GOAL - today;
  const onPass = saved.passDays.includes(dayKey(new Date()));
  const r = 33;
  const c = 2 * Math.PI * r;
  let title: string;
  let sub: string;
  if (left <= 0) [title, sub] = ["Today counts", `${streakLabel(run)}. See you tomorrow.`];
  else if (onPass) [title, sub] = ["Paused for today", `A pause pass is keeping your ${streakLabel(run)}.`];
  else [title, sub] = [`${left} more ${left === 1 ? "guess" : "guesses"} today`, run > 0 ? `to keep your ${streakLabel(run)}` : "to start a streak"];
  return (
    <div className="hero">
      <div className="hero-top">
        <div>
          <h2>{title}</h2>
          <p>{sub}</p>
        </div>
        <svg className="ring" viewBox="0 0 80 80" width="80" height="80" role="img" aria-label={`${Math.min(today, DAILY_GOAL)} of ${DAILY_GOAL} guesses today`}>
          <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="7" />
          <circle cx="40" cy="40" r={r} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, today / DAILY_GOAL))} transform="rotate(-90 40 40)" />
          <text x="40" y="46" textAnchor="middle" fontSize="19" fontWeight="700" fill="#fff">{Math.min(today, DAILY_GOAL)}/{DAILY_GOAL}</text>
        </svg>
      </div>
      <div className="hero-week">
        {weekDays(saved).map((d, i) => (
          <div key={i} className={`${d.done ? "done" : ""} ${d.today ? "today" : ""} ${d.future ? "future" : ""}`}>
            <i>{d.done && <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}</i>
            <span>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GuessOff({ saved, update, onDemo, onGoal }: Pick<Props, "saved" | "update" | "onDemo" | "onGoal">) {
  const [guess, setGuess] = useState("");
  const [state, setState] = useState<{ phase: "input" | "loading" } | { phase: "result"; mine: string; answer: string; match: number | null; xp: number }>({ phase: "input" });
  const g = GUESS_OFF;

  async function play() {
    const text = guess.trim();
    if (text.length < 2 || state.phase !== "input") return;
    const next = addGuess(saved, { id: uid(), question: g.question, guess: text, match: null, at: new Date().toISOString() });
    const row = next.guesses[0];
    update({ ...next, guessOffDone: true });
    if (todayCount(next) === DAILY_GOAL) onGoal();
    setState({ phase: "loading" });
    try {
      const r = await ask(g.question, { guess: text });
      if (r.mode === "demo") onDemo();
      const match = typeof r.match === "number" ? r.match : null;
      update((s) => setMatch(s, row.id, match));
      setState({ phase: "result", mine: text, answer: r.answer, match, xp: xpFor({ ...row, match }) });
    } catch (e) {
      setState({ phase: "result", mine: text, answer: e instanceof Error ? e.message : "The assistant is unavailable.", match: null, xp: row.xp });
    }
  }

  if (saved.guessOffDone && state.phase === "input") return null;
  if (state.phase === "result") {
    const won = state.match !== null && state.match > g.friendMatch;
    return (
      <div className="card todo">
        <div className="todo-tag"><span className="pill good">{state.match === null ? "Guess saved" : won ? "You were closer" : `${g.friend} was closer`}</span><em>+{state.xp} XP</em></div>
        <h3>{g.question}</h3>
        <div className="versus">
          <div className={won ? "win" : ""}><small>You{state.match !== null ? ` · ${matchLabel(state.match)}` : ""}</small>{state.mine}</div>
          <div className={!won && state.match !== null ? "win" : ""}><small>{g.friend} · {matchLabel(g.friendMatch)}</small>{g.friendGuess}</div>
        </div>
        <div className="reveal"><small>AI answer</small>{state.answer}</div>
      </div>
    );
  }
  return (
    <div className="card todo">
      <div className="todo-tag"><span className="pill lav">Guess-off</span><em>{g.friend} sent you this</em></div>
      <h3>{g.question}</h3>
      {state.phase === "loading" ? (
        <div className="typing"><i /><i /><i /></div>
      ) : (
        <form className="inline" onSubmit={(e) => { e.preventDefault(); void play(); }}>
          <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Your guess" aria-label="Your guess" autoComplete="off" />
          <button className="btn primary" disabled={guess.trim().length < 2}>Guess</button>
        </form>
      )}
    </div>
  );
}

function Today({ saved, update, setTab, onAsk, onSecondChances, onDemo, onGoal, openHelp }: Props & { openHelp: () => void }) {
  const waiting = pendingSkips(saved).length;
  const xp = totalXp(saved);
  const lv = level(xp);
  const toPass = daysToNextPass(saved);
  return (
    <>
      <Hero saved={saved} />

      <h2 className="label">Up next</h2>
      {waiting > 0 && (
        <div className="card todo">
          <div className="todo-tag"><span className="pill good">Second chances</span><em>{waiting} waiting</em></div>
          <h3>Guess a question you skipped</h3>
          <p>Each one counts toward today, same as a fresh guess.</p>
          <button className="btn soft" onClick={onSecondChances}>Guess one now</button>
        </div>
      )}
      <GuessOff saved={saved} update={update} onDemo={onDemo} onGoal={onGoal} />
      {waiting === 0 && saved.guessOffDone && (
        <div className="card todo quiet">
          <h3>Nothing waiting</h3>
          <p>Your next guess happens when you ask the Assistant something.</p>
        </div>
      )}
      <button className="btn outline ask" onClick={onAsk}>Ask the Assistant</button>

      <div className="tiles">
        <button className="card mini" onClick={() => setTab("you")}>
          <small>Level {lv.n}</small>
          <b>{xp} XP</b>
          <span className="track"><i style={{ width: `${(lv.into / lv.size) * 100}%` }} /></span>
          <em>{lv.size - lv.into} XP to level {lv.n + 1}</em>
        </button>
        <button className="card mini" onClick={openHelp}>
          <small>Pause passes</small>
          <b>{saved.passes} of {MAX_PASSES}</b>
          <span className="tickets">{Array.from({ length: MAX_PASSES }, (_, i) => <i key={i} className={i < saved.passes ? "on" : ""} />)}</span>
          <em>{saved.passes >= MAX_PASSES ? "You hold the maximum" : `Next in ${toPass} streak ${toPass === 1 ? "day" : "days"}`}</em>
        </button>
      </div>
    </>
  );
}

function Friends({ saved, toast }: { saved: Saved; toast: (t: string) => void }) {
  const rows = board(saved);
  const me = rows.findIndex((r) => r.me);
  const ahead = me > 0 ? rows[me - 1] : null;
  const today = todayCount(saved);
  const team = weekGuesses(saved) + TEAM_GOAL.friendGuesses;
  let standing = "You lead this week.";
  if (ahead) {
    const gap = ahead.days - rows[me].days;
    standing = gap > 0 ? `You are ${gap} ${gap === 1 ? "day" : "days"} behind ${ahead.name}.` : `You are tied with ${ahead.name}, more guesses break the tie.`;
  }
  return (
    <>
      <h1>Friends this week</h1>
      <p className="lead">Ranked by days you reached the goal this week, not by XP or level, so everyone starts even on Monday. {standing}</p>
      <div className="card board">
        {rows.map((r, i) => (
          <div key={r.name} className={`brow ${r.me ? "me" : ""}`}>
            <span className="rank">{i + 1}</span>
            <span className="avatar">{r.name[0]}</span>
            <span className="who">
              <b>{r.name}</b>
              {r.streak > 0 && (r.me || r.days > 0) ? <span className="pill warm">{streakLabel(r.streak)}</span> : <small>No streak yet</small>}
            </span>
            <span className="score">
              <b>{r.days} / 7 days</b>
              <small>{r.guesses} {r.guesses === 1 ? "guess" : "guesses"}</small>
            </span>
          </div>
        ))}
      </div>
      <p className="fine">Resets every Monday, so a friend who joined yesterday can win this week. Friends are sample data in this prototype.</p>

      <h2 className="label">Together</h2>
      <div className="card">
        <div className="card-head"><b>{TEAM_GOAL.target} guesses with {TEAM_GOAL.friend}</b><span className="muted">{Math.min(team, TEAM_GOAL.target)} of {TEAM_GOAL.target}</span></div>
        <div className="track"><i style={{ width: `${Math.min(100, (team / TEAM_GOAL.target) * 100)}%` }} /></div>
        <p className="note">{team >= TEAM_GOAL.target ? "You both made it this week." : `A shared goal for the week. ${TEAM_GOAL.target - team} to go.`}</p>
      </div>
      <div className="card">
        <div className="card-head"><b>Streak with {FRIEND_STREAK.friend}</b><span className="pill warm">{FRIEND_STREAK.days + (today > 0 ? 1 : 0)} days</span></div>
        <p className="note">{today > 0 ? "You both guessed today." : `${FRIEND_STREAK.friend} guessed today. One guess from you keeps it going.`}</p>
      </div>
      <div className="pair">
        <button className="btn outline" onClick={() => toast(`Question sent to ${GUESS_OFF.friend}`)}>Start a guess-off</button>
        <button className="btn primary" onClick={() => toast("Invite link copied")}>Invite a friend</button>
      </div>
    </>
  );
}

function You({ saved, onReset, openHelp, openWhy }: Pick<Props, "saved" | "onReset"> & { openHelp: () => void; openWhy: () => void }) {
  const xp = totalXp(saved);
  const lv = level(xp);
  const scored = saved.guesses.filter((g) => g.match !== null);
  const spotOn = scored.length ? Math.round((scored.filter((g) => (g.match ?? 0) >= 80).length / scored.length) * 100) : 0;
  return (
    <>
      <div className="profile">
        <span className="avatar big">Y</span>
        <div>
          <h1>Level {lv.n}</h1>
          <p>{xp} XP, {lv.size - lv.into} to level {lv.n + 1}</p>
        </div>
      </div>
      <div className="track wide"><i style={{ width: `${(lv.into / lv.size) * 100}%` }} /></div>

      <div className="stats">
        <div className="card"><b>{streak(saved)}</b><small>day streak</small></div>
        <div className="card"><b>{saved.guesses.length}</b><small>guesses</small></div>
        <div className="card"><b>{spotOn}%</b><small>spot on</small></div>
        <div className="card"><b>{weekXp(saved)}</b><small>XP this week</small></div>
      </div>

      <h2 className="label">Recent guesses</h2>
      {saved.guesses.length === 0 ? (
        <p className="note">Nothing yet. Ask the Assistant something and guess first.</p>
      ) : (
        <div className="card rows">
          {saved.guesses.slice(0, 5).map((g) => (
            <div key={g.id} className="rule">
              <span><b>{g.question}</b><small>{g.guess}</small></span>
              <em className={g.match !== null && g.match < 50 ? "off" : ""}>{g.solo ? "On your own" : g.choice ? "Your pick" : matchLabel(g.match)}<small>+{g.xp} XP</small></em>
            </div>
          ))}
        </div>
      )}

      <h2 className="label">About</h2>
      <div className="card rows">
        <button className="link" onClick={openHelp}><span><b>How it works</b><small>Goal, streak, pause passes and XP</small></span><Chevron /></button>
        <button className="link" onClick={openWhy}><span><b>Why guess first</b><small>What the research says</small></span><Chevron /></button>
      </div>

      <h2 className="label">Prototype data</h2>
      <div className="card rows">
        <button className="link" onClick={() => onReset("sample")}><span><b>Load sample history</b><small>A 10-day streak with one pass</small></span></button>
        <button className="link" onClick={() => onReset("empty")}><span><b>Start from zero</b><small>Clears guesses, skips and chats</small></span></button>
      </div>
    </>
  );
}

const EARN: Array<[string, string]> = [
  ["Guess, then ask", `+${XP.guess}`],
  ["Spot on", `+${XP.spotOn}`],
  ["Close enough", `+${XP.close}`],
  ["Confidence matched the result", `+${XP.calibrated}`],
  ["Kept your own answer, no AI", `+${XP.solo}`],
];

function Help() {
  return (
    <>
      <h2>How it works</h2>
      <div className="help">
        <h3>Three guesses make a day</h3>
        <p>Before AI answers, you guess. Three guesses and today counts. Skipping is free, it just does not count, and the question waits in Second chances.</p>
        <h3>Streak and pause passes</h3>
        <p>Days in a row are your streak. Every 7th streak day earns a pause pass, two at most. A pass keeps the streak on a day you pause.</p>
        <h3>XP</h3>
        <div className="earn">
          {EARN.map(([what, gain]) => <div key={what}><span>{what}</span><b>{gain}</b></div>)}
        </div>
        <p>After 10 guesses in a day each next one is worth half, so asking more never beats thinking better.</p>
      </div>
    </>
  );
}

function Why() {
  return (
    <>
      <h2>Why guess first</h2>
      <div className="help">
        <h3>Trying first makes it stick</h3>
        <p>People remember an answer better when they tried to produce it themselves first, even when the attempt was wrong.<cite>Kornell, Hays and Bjork, 2009</cite></p>
        <h3>Answers on request cost you</h3>
        <p>Students who practised with an AI that gave answers on request scored 17% lower without it. Hints instead of answers showed no loss.<cite>Bastani et al., PNAS, 2025</cite></p>
        <h3>Committing beats explaining</h3>
        <p>Committing to your own judgment before seeing the AI answer cuts blind acceptance of wrong suggestions.<cite>Buçinca, Malaya and Gajos, CSCW, 2021</cite></p>
      </div>
    </>
  );
}

export default function ThinkFirstApp(props: Props) {
  const { saved, tab, setTab } = props;
  const [info, setInfo] = useState<"help" | "why" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const toast = (t: string) => {
    setNote(t);
    window.setTimeout(() => setNote(null), 1800);
  };

  return (
    <section className="screen tf">
      <header className="tf-top">
        {props.onBack ? (
          <button className="back" onClick={props.onBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
            Assistant
          </button>
        ) : (
          <b>Think First</b>
        )}
        <button className="iconbtn" aria-label="How it works" onClick={() => setInfo("help")}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.1-2.5 3.800" /><path d="M12 17.2v.1" /></svg>
        </button>
      </header>

      <div className="scroll" key={tab}>
        {tab === "today" && <Today {...props} openHelp={() => setInfo("help")} />}
        {tab === "friends" && <Friends saved={saved} toast={toast} />}
        {tab === "you" && <You saved={saved} onReset={props.onReset} openHelp={() => setInfo("help")} openWhy={() => setInfo("why")} />}
      </div>

      <nav className="tabbar" aria-label="Think First">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "on" : ""} aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {info && (
        <>
          <div className="dim" onClick={() => setInfo(null)} />
          <div className="sheet info" role="dialog" aria-label={info === "help" ? "How it works" : "Why guess first"}>
            <div className="grab" />
            {info === "help" ? <Help /> : <Why />}
            <button className="btn primary" onClick={() => setInfo(null)}>Got it</button>
          </div>
        </>
      )}
      {note && <div className="toast">{note}</div>}
    </section>
  );
}
