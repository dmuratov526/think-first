"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { ask } from "@/lib/ask";
import {
  type Saved,
  DAILY_GOAL,
  FRIEND_STREAK,
  XP,
  level,
  totalXp,
  weekXp,
  xpFor,
  GUESS_OFF,
  MAX_PASSES,
  TEAM_GOAL,
  addGuess,
  board,
  daysToNextPass,
  matchLabel,
  pendingSkips,
  setMatch,
  streak,
  streakLabel,
  todayCount,
  uid,
  weekDays,
  weekGuesses,
} from "@/lib/store";

type Props = {
  saved: Saved;
  update: Dispatch<SetStateAction<Saved>>;
  onSecondChances: () => void;
  onReset: (kind: "sample" | "empty") => void;
  onDemo: () => void;
  onGoal: () => void;
  page: "main" | "friends";
  setPage: (p: "main" | "friends") => void;
  onBack?: () => void; // set when Think First was opened from the Assistant
};

const RULES: Array<[string, string, string]> = [
  ["Guess", "Counts toward today's 3 guesses", "+1 toward goal"],
  ["Skip", "Does not count toward the goal", "Free"],
  ["Pause 15 min", "Questions go straight through for 15 min", "Free"],
  ["Pause today", "Keeps the streak on a busy day", "1 pass"],
  ["Second chance", "Guess a skipped question whenever you want", "+1 toward goal"],
];

const EARN: Array<[string, string, string]> = [
  ["Guess, then ask", "Base reward for trying first", `+${XP.guess} XP`],
  ["Spot on", "Your guess matched the answer", `+${XP.spotOn} XP`],
  ["Close enough", "Partly right", `+${XP.close} XP`],
  ["Confidence matched", "Sure and right, or not sure and wrong", `+${XP.calibrated} XP`],
  ["Decided without AI", "You kept your own answer", `+${XP.solo} XP`],
  ["After 10 guesses a day", "Each next guess is worth half", "Less"],
];

const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
);

function WeekCard({ saved }: { saved: Saved }) {
  const run = streak(saved);
  const today = todayCount(saved);
  const days = weekDays(saved);
  const done = days.filter((d) => d.done).length;
  const left = DAILY_GOAL - today;
  return (
    <div className="card week">
      <div className="card-head">
        <b>Your week</b>
        <span className={`pill ${run ? "warm" : "mute"}`}>{streakLabel(run)}</span>
      </div>
      <div className="dots7">
        {days.map((d, i) => (
          <div key={i} className={`d ${d.done ? "done" : ""} ${d.today ? "today" : ""} ${d.future ? "future" : ""}`}>
            <i />
            <span>{d.label}</span>
          </div>
        ))}
      </div>
      <p className="note">
        {left > 0 ? `Today: ${today} of ${DAILY_GOAL} guesses. ${left} more to make it ${done + 1} / 7.` : `Today's goal is done. ${done} / 7 this week.`}
      </p>
    </div>
  );
}

function GuessOff({ saved, update, onDemo, onGoal, toast }: Pick<Props, "saved" | "update" | "onDemo" | "onGoal"> & { toast: (t: string) => void }) {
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
      const r = await ask(g.question, text);
      if (r.mode === "demo") onDemo();
      const match = typeof r.match === "number" ? r.match : null;
      update((s) => setMatch(s, row.id, match));
      setState({ phase: "result", mine: text, answer: r.answer, match, xp: xpFor({ ...row, match }) });
    } catch (e) {
      setState({ phase: "result", mine: text, answer: e instanceof Error ? e.message : "The assistant is unavailable.", match: null, xp: row.xp });
    }
  }

  if (state.phase === "result") {
    const won = state.match !== null && state.match > g.friendMatch;
    return (
      <div className="card duel">
        <div className="card-head"><b>Guess-off with {g.friend}</b><span className="pill good">{state.match === null ? "Saved" : won ? "You were closer" : `${g.friend} was closer`}</span></div>
        <p className="duel-q">{g.question}</p>
        <div className="versus">
          <div className={won ? "win" : ""}><small>You{state.match !== null ? ` · ${matchLabel(state.match)}` : ""} · +{state.xp} XP</small>{state.mine}</div>
          <div className={!won && state.match !== null ? "win" : ""}><small>{g.friend} · {matchLabel(g.friendMatch)}</small>{g.friendGuess}</div>
        </div>
        <div className="reveal"><small>AI answer</small>{state.answer}</div>
        <button className="btn soft" onClick={() => toast(`Sent to ${g.friend}`)}>Send {g.friend} one back</button>
      </div>
    );
  }
  if (saved.guessOffDone && state.phase === "input") {
    return (
      <div className="card duel">
        <div className="card-head"><b>Guess-off</b></div>
        <p className="note">Send a friend an everyday question. You both guess, then see the AI answer and who was closer.</p>
        <button className="btn soft" onClick={() => toast(`Sent to ${g.friend}`)}>Send {g.friend} a question</button>
      </div>
    );
  }
  return (
    <div className="card duel">
      <div className="card-head"><b>Guess-off with {g.friend}</b><span className="pill lav">+1 toward goal</span></div>
      <p className="note">{g.friend} sent you a question. You both guess, then see who was closer.</p>
      <p className="duel-q">{g.question}</p>
      {state.phase === "loading" ? (
        <div className="typing"><i /><i /><i /></div>
      ) : (
        <form className="inline" onSubmit={(e) => { e.preventDefault(); void play(); }}>
          <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Type your guess" aria-label="Your guess" autoComplete="off" />
          <button className="btn primary" disabled={guess.trim().length < 2}>Guess</button>
        </form>
      )}
    </div>
  );
}

export default function ThinkFirstApp(props: Props) {
  const { saved, onSecondChances, onReset, page, setPage } = props;
  const [note, setNote] = useState<string | null>(null);
  const toast = (t: string) => {
    setNote(t);
    window.setTimeout(() => setNote(null), 1800);
  };

  const today = todayCount(saved);
  const xp = totalXp(saved);
  const lv = level(xp);
  const rows = board(saved);
  const rank = rows.findIndex((r) => r.me) + 1;
  const waiting = pendingSkips(saved).length;
  const team = weekGuesses(saved) + TEAM_GOAL.friendGuesses;

  if (page === "friends") {
    return (
      <section className="screen tf">
        <div className="scroll">
          <button className="back" onClick={() => setPage("main")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
            Think First
          </button>
          <h1>Friends this week</h1>
          <p className="lead">Ranked by days you reached the goal. Resets every Monday.</p>
          <WeekCard saved={saved} />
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
          <button className="btn primary" onClick={() => toast("Invite link copied")}>Invite a friend</button>
          <p className="fine">Ties go to more guesses. Friends are sample data in this prototype.</p>
        </div>
        {note && <div className="toast">{note}</div>}
      </section>
    );
  }

  return (
    <section className="screen tf">
      <div className="scroll">
        {props.onBack && (
          <button className="back" onClick={props.onBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
            Assistant
          </button>
        )}
        <h1 className={props.onBack ? "" : "first"}>Think First</h1>
        <p className="lead">Guess before AI answers. Three guesses make today count.</p>

        <WeekCard saved={saved} />

        <div className="card today">
          <div className="card-head"><b>Today&apos;s goal</b><span className="pill lav">Today {Math.min(today, DAILY_GOAL)}/{DAILY_GOAL}</span></div>
          <div className="segs">{Array.from({ length: DAILY_GOAL }, (_, i) => <i key={i} className={i < today ? "on" : ""} />)}</div>
          <div className="passes">
            <span className="tickets">{Array.from({ length: MAX_PASSES }, (_, i) => <i key={i} className={i < saved.passes ? "on" : ""} />)}</span>
            <span>
              <b>{saved.passes} pause {saved.passes === 1 ? "pass" : "passes"}</b>
              <small>{saved.passes >= MAX_PASSES ? "You hold the maximum of 2" : `Next one in ${daysToNextPass(saved)} streak ${daysToNextPass(saved) === 1 ? "day" : "days"}`}</small>
            </span>
          </div>
        </div>

        <div className="card xpcard">
          <div className="card-head"><b>Level {lv.n}</b><span className="muted">{xp} XP</span></div>
          <div className="track"><i style={{ width: `${(lv.into / lv.size) * 100}%` }} /></div>
          <p className="note">{lv.size - lv.into} XP to level {lv.n + 1}. This week: {weekXp(saved)} XP.</p>
        </div>

        <div className="card links">
          <button className="link" onClick={() => setPage("friends")}>
            <span><b>Friends this week</b><small>You are #{rank} of {rows.length}</small></span>
            <Chevron />
          </button>
          <button className="link" onClick={onSecondChances} disabled={waiting === 0}>
            <span><b>Second chances</b><small>{waiting ? "Skipped questions you can still guess" : "Nothing waiting"}</small></span>
            {waiting > 0 ? <span className="count">{waiting}</span> : null}
          </button>
        </div>

        <h2>With friends</h2>
        <GuessOff saved={saved} update={props.update} onDemo={props.onDemo} onGoal={props.onGoal} toast={toast} />
        <div className="card">
          <div className="card-head"><b>You and {TEAM_GOAL.friend}</b><span className="muted">{Math.min(team, TEAM_GOAL.target)} of {TEAM_GOAL.target}</span></div>
          <div className="track"><i style={{ width: `${Math.min(100, (team / TEAM_GOAL.target) * 100)}%` }} /></div>
          <p className="note">{team >= TEAM_GOAL.target ? "Weekly team goal reached." : `Guess ${TEAM_GOAL.target} questions together this week. ${TEAM_GOAL.target - team} to go.`}</p>
        </div>
        <div className="card">
          <div className="card-head"><b>Streak with {FRIEND_STREAK.friend}</b><span className="pill warm">{FRIEND_STREAK.days + (today > 0 ? 1 : 0)} days</span></div>
          <p className="note">{today > 0 ? `You both guessed today. ` : `${FRIEND_STREAK.friend} guessed today. One guess from you keeps it going. `}A shared streak needs one guess a day from each of you.</p>
        </div>

        <h2>Rules</h2>
        <div className="card rules">
          {RULES.map(([name, what, cost]) => (
            <div key={name} className="rule">
              <span><b>{name}</b><small>{what}</small></span>
              <em>{cost}</em>
            </div>
          ))}
        </div>
        <div className="card rules">
          {EARN.map(([name, what, gain]) => (
            <div key={name} className="rule">
              <span><b>{name}</b><small>{what}</small></span>
              <em>{gain}</em>
            </div>
          ))}
        </div>
        <div className="card warmcard">
          <b>How the streak works</b>
          <p>3 guesses in a day = today counts<br />Days in a row = your streak<br />Every 7-day streak earns 1 pause pass (max 2)<br />Friends can see each other&apos;s streak</p>
        </div>

        <h2>Recent guesses</h2>
        {saved.guesses.length === 0 ? (
          <p className="note">Nothing yet. Open Assistant and ask something.</p>
        ) : (
          <div className="card recent">
            {saved.guesses.slice(0, 4).map((g) => (
              <div key={g.id} className="rule">
                <span><b>{g.question}</b><small>{g.guess}</small></span>
                <em className={g.match !== null && g.match < 50 ? "off" : ""}>{g.solo ? "On your own" : matchLabel(g.match)}<small>+{g.xp} XP</small></em>
              </div>
            ))}
          </div>
        )}

        <h2>Why the guess comes first</h2>
        <div className="why">
          <p>People remember an answer better when they tried to produce it themselves first, even when the attempt was wrong.<cite>Kornell, Hays and Bjork, 2009</cite></p>
          <p>Students who practised with an AI that gave answers on request scored 17% lower without it. Hints instead of answers showed no loss.<cite>Bastani et al., PNAS, 2025</cite></p>
          <p>Committing to your own judgment before seeing the AI answer cuts blind acceptance of wrong suggestions.<cite>Buçinca, Malaya and Gajos, CSCW, 2021</cite></p>
        </div>

        <h2>Prototype data</h2>
        <div className="resets">
          <button onClick={() => onReset("sample")}>Load sample history</button>
          <button onClick={() => onReset("empty")}>Start from zero</button>
        </div>
      </div>
      {note && <div className="toast">{note}</div>}
    </section>
  );
}
