import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { demoAnswer, demoMatch } from "@/lib/demo";

const ANSWER_RULES =
  "You answer small everyday questions. Reply in two or three plain sentences. Give the answer first, then one useful detail if there is one. No lists, no headings, no emoji.";

const SCORE_RULES =
  "The person wrote their own guess before asking. After answering, compare their guess with your answer and score how close it is from 0 to 100: 100 means the guess has the same substance as your answer, 50 means partly right or missing a key part, 0 means wrong or empty. Judge meaning, not wording. Then write one short sentence (under 15 words) saying what the guess got right or missed. " +
  'Respond with JSON only, in this exact shape: {"answer": string, "match": number, "note": string}';

type Scored = { answer: string; match?: number; note?: string };
type Result = (Scored & { mode: "live" | "demo" }) | { error: string; status: number };

function userContent(question: string, guess: string | null): string {
  return guess ? `Question: ${question}\n\nThe person's own guess: ${guess}` : question;
}

function parseScored(text: string): Scored {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) return { answer: text.trim() };
  try {
    const obj = JSON.parse(text.slice(start, end + 1)) as Partial<Scored>;
    const match = typeof obj.match === "number" ? Math.max(0, Math.min(100, Math.round(obj.match))) : undefined;
    return { answer: typeof obj.answer === "string" ? obj.answer.trim() : text.trim(), match, note: typeof obj.note === "string" ? obj.note.trim() : undefined };
  } catch {
    return { answer: text.trim() };
  }
}

function demo(question: string, guess: string | null): Result {
  const answer = demoAnswer(question);
  if (!guess) return { answer, mode: "demo" };
  return { answer, ...demoMatch(guess, answer), mode: "demo" };
}

async function askOpenAI(question: string, guess: string | null): Promise<Result> {
  const client = new OpenAI();
  try {
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      max_tokens: 400,
      ...(guess ? { response_format: { type: "json_object" as const } } : {}),
      messages: [
        { role: "system", content: guess ? `${ANSWER_RULES} ${SCORE_RULES}` : ANSWER_RULES },
        { role: "user", content: userContent(question, guess) },
      ],
    });
    const text = completion.choices[0]?.message?.content?.trim() || "";
    if (!text) return { answer: "The assistant sent an empty reply.", mode: "live" };
    return { ...(guess ? parseScored(text) : { answer: text }), mode: "live" };
  } catch (error) {
    if (error instanceof OpenAI.AuthenticationError) {
      console.warn("[answer] OPENAI_API_KEY was rejected, answering from demo text.");
      return demo(question, guess);
    }
    if (error instanceof OpenAI.RateLimitError) {
      return { error: "Rate limited or out of quota on the OpenAI account. Check Billing in the OpenAI dashboard.", status: 429 };
    }
    if (error instanceof OpenAI.APIError) {
      console.error(`[answer] OpenAI error ${error.status}: ${error.message}`);
      return { error: `The assistant is unavailable (${error.status}).`, status: 502 };
    }
    return { error: "The assistant is unavailable.", status: 502 };
  }
}

async function askAnthropic(question: string, guess: string | null): Promise<Result> {
  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      max_tokens: 600,
      system: guess ? `${ANSWER_RULES} ${SCORE_RULES}` : ANSWER_RULES,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: userContent(question, guess) }],
    });
    if (response.stop_reason === "refusal") return { answer: "The assistant did not answer this one.", mode: "live" };
    const text = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();
    if (!text) return { answer: "The assistant sent an empty reply.", mode: "live" };
    return { ...(guess ? parseScored(text) : { answer: text }), mode: "live" };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      console.warn("[answer] ANTHROPIC_API_KEY was rejected, answering from demo text.");
      return demo(question, guess);
    }
    if (error instanceof Anthropic.RateLimitError) return { error: "Rate limited. Try again in a moment.", status: 429 };
    if (error instanceof Anthropic.APIError) {
      console.error(`[answer] Anthropic error ${error.status}: ${error.message}`);
      if (/credit balance/i.test(error.message)) {
        return { error: "The Anthropic account has no credits. Add credits under Plans and Billing.", status: 402 };
      }
      return { error: `The assistant is unavailable (${error.status}).`, status: 502 };
    }
    return { error: "The assistant is unavailable.", status: 502 };
  }
}

export async function POST(request: Request) {
  let question = "";
  let guess: string | null = null;
  try {
    const body = (await request.json()) as { question?: unknown; guess?: unknown };
    question = typeof body.question === "string" ? body.question.trim() : "";
    guess = typeof body.guess === "string" && body.guess.trim() ? body.guess.trim() : null;
  } catch {
    return Response.json({ error: "Expected JSON with a question." }, { status: 400 });
  }
  if (!question) return Response.json({ error: "Question is empty." }, { status: 400 });

  // Provider by configured key: OpenAI first, then Anthropic, otherwise demo text.
  let result: Result;
  if (process.env.OPENAI_API_KEY) result = await askOpenAI(question, guess);
  else if (process.env.ANTHROPIC_API_KEY) result = await askAnthropic(question, guess);
  else result = demo(question, guess);

  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json(result);
}
