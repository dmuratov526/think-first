# Think First

A small prototype of the Think First flow inside a simulated iPhone. The home screen has two working apps: Assistant, a chat app where the Think First sheet appears before each question is sent, and Think First itself, which shows points, streak and recent guesses. Tap the home indicator at the bottom to return to the home screen.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000.

### Live answers

Create `think-first/.env.local` with an OpenAI key (from https://platform.openai.com/api-keys):

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

An Anthropic key works too (`ANTHROPIC_API_KEY`, model `claude-haiku-5-5` by default). When both are set, OpenAI is used. Restart `npm run dev` after editing the file. Both paths use a short system prompt so answers come back in two or three sentences. Without a key the app falls back to demo mode: the four sample questions have built-in answers and other questions get a placeholder, and a small "Demo answers" label appears under the Assistant title.

## Deploy on Vercel

1. Push this folder to GitHub (it is already a git repo).
2. On vercel.com choose "Add New Project", import the repo. Vercel detects Next.js, no settings to change.
3. In the project settings, under Environment Variables, add `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`). Without it the deployed app runs in demo mode.
4. Deploy. Every push to `main` redeploys.

## What is in it

- `src/components/Phone.tsx` draws the phone: Dynamic Island, status bar with the live time, home indicator.
- `src/components/HomeScreen.tsx` is the home screen with app icons and the dock. Only Assistant and Think First open.
- `src/components/ThinkFirst.tsx` holds the Assistant app, the guess sheet, the skip modal, the compare sheet and the Think First app with its Today and Friends tabs.
- `src/components/Mascot.tsx` and `src/components/Confetti.tsx` are the mascot and the celebration.
- `src/lib/store.ts` keeps attempts and the pause timer in localStorage, and computes points, streak and weekly counts.
- `src/app/api/answer/route.ts` asks the model for a short answer and, when a guess is attached, a closeness score and note as JSON. It falls back to `src/lib/demo.ts` when there is no key, where closeness is estimated by word overlap.

## How the feedback shaped it

| Feedback | What changed |
|---|---|
| "Rate your confidence" does not need its own screen (professor); make it a 5-step slider under the guess (team meeting, Dec 5) | The guess sheet has the guess field and a five-step slider from "Not sure" to "Sure", default in the middle. |
| "Keep or compare" does not need its own screen (professor); the assistant should answer and score the guess automatically (team meeting) | After the guess is saved, the assistant answers and scores how close the guess was, 0 to 100, with a one-line note on what the guess got right or missed. No choice to make. |
| The emergency-skip section is too big; make it a pop-up modal; replace three limited skips with "pause for 15 minutes / pause for today" | Skip is one text link under the main button. It opens a centered modal with "Just this once", "Pause for 15 minutes", "Pause for today" and "Cancel", following the iOS Screen Time reference. No skip counter. |
| How to score besides streaks, like XP (professor); a Duolingo-style XP system where points mean something (team meeting) | XP per guess: 5 for guessing first, up to 15 for closeness, 5 more when the confidence matched the result. The Think First app shows total XP, streak, guesses this week and average match. |
| Gamification that is simple but fun, in the spirit of Duolingo (team meeting) | A lightbulb mascot reacts to the day: happy after a good match, sad after two skips. Levels of 100 XP with a progress bar, a daily goal of three guesses, an XP-per-day chart for the week, confetti and an XP count-up when a guess scores 70% or more. |
| Skipping should cost something (team meeting) | Each skip costs 10 XP. The skip modal shows the sad mascot, the cost and how many times you skipped today. |
| Leaderboard with friends (team meeting) | "Friends this week" ranks you against sample friends by XP and shows each person's "thinks first" share: guesses divided by guesses plus skips. |
| Middle dots and AI-sounding text | No middle dots, no uppercase eyebrow labels, no slogans. Copy is short, plain sentences. |
| Show the research | The Think First app ends with three findings and their sources: the pretesting effect (Kornell, Hays and Bjork, 2009), the Wharton AI tutor study (Bastani et al., PNAS 2025) and cognitive forcing functions (Buçinca, Malaya and Gajos, CSCW 2021). |

Settings, exempt topics, the offline state and the AI-unreachable screen from the wireframes are not in this prototype. If the assistant cannot be reached, the compare sheet shows the error and the guess is not scored.
