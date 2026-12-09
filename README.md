# Think First

A prototype of the Think First flow inside a simulated iPhone. The home screen has two working apps: Assistant, a chat where the guess sheet appears before each question is sent, and Think First, which shows the streak, today's goal, pause passes, friends and the rules. Tap the home indicator at the bottom to return to the home screen.

The design follows `materials/img.png` (v3, streak rewards). The social features come from `materials/Think First Skip Flow and Gamification Ideas.docx`.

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

- `src/components/Phone.tsx` draws the phone. `src/components/HomeScreen.tsx` is the home screen with the Think First widget.
- `src/components/ThinkFirst.tsx` is the Assistant chat with every step of the skip flow: guess sheet (S1), status line after a skip (S2), rush nudge (S3), pause banner (S4), more menu (S5), no-pass warning (S6), Second chances chip and pop-up (S7).
- `src/components/ThinkFirstApp.tsx` is the Think First app with three tabs. Today: the goal ring, streak and week, then what can be done now (Second chances, a guess-off), level and pause passes. Friends: the weekly ranking (S8), the shared goal and shared streak. You: level, stats, recent guesses. The rules and the research open as sheets from the question mark and from You.
- `src/lib/store.ts` keeps guesses, skips, the pause and passes in localStorage and computes the streak, the week and the leaderboard.
- `src/app/api/answer/route.ts` asks the model for a short answer and, when a guess is attached, a closeness score and note. Without a key it falls back to `src/lib/demo.ts`.

## Navigation

Back never leaves an app. In the Assistant it goes from a conversation to the start screen, where recent chats are listed and can be reopened. Think First has tabs instead of a back button, and shows a way back to the Assistant when it was opened from there. Only the home indicator at the bottom returns to the home screen, and each app reopens where it was left. Chats are kept in localStorage.

## Rules

| Action | Effect |
|---|---|
| Guess | +1 toward today's 3 guesses |
| Skip | Free, does not count. The question is saved to Second chances |
| Pause 15 min | Free. Questions go straight through, a banner shows the time left and Resume |
| Pause today | Uses 1 pause pass and keeps the streak. With no pass left the user sees what is at stake first |
| Second chance | Guessing a skipped question later counts toward today |

Three guesses in a day make the day count. Days in a row are the streak. Every 7th streak day earns a pause pass, two at most. On the third skip within ten minutes Think First offers a 15-minute pause once a day. Health, legal, news and coding questions skip the guess step and are not skips.

Friends are ranked by days the goal was reached this week, ties by guesses, never by total XP. Friends, the guess-off question and the team goal use sample data.

## XP

| Action | XP |
|---|---|
| Guess, then ask | +5 |
| Spot on (match 80 or more) | +10 |
| Close enough (match 50 to 79) | +5 |
| Confidence matched: said "Sure" and was spot on, or "Not sure" and missed | +5 |
| Kept your own answer without asking AI | +15 |
| After 10 guesses in a day | each next guess is worth half the one before |

Skipping never costs XP. 100 XP is one level. The confidence choice on the guess sheet is optional.
