import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

/**
 * Decides whether the guess sheet should open for a message, and whether the question has a right answer.
 * Answers { decided: false } when no key is set or the model fails: the client then uses its own rules.
 */

const GATE_RULES = `You decide whether a chat app should ask the person to guess before the AI answers. The point is to keep people thinking for themselves on everyday questions, without getting in the way of a conversation.
Respond with JSON only, in this exact shape: {"ask": boolean, "kind": "fact" | "choice", "topic": null | "Health" | "Legal" | "News" | "Coding"}.
ask is true for a new question the person could form their own answer or opinion on: everyday facts, quick math, food and household questions, general knowledge, social etiquette, personal decisions. A new, unrelated question in the middle of a chat is still a new question.
ask is false for: small talk, thanks and reactions; follow-ups that continue the previous answer ("why?", "what about pizza", "are you sure?", "I changed my mind"); questions to the AI about itself or about what it just said ("you like it?"); requests to write, rewrite, translate or summarise text; and sensitive or specialist questions, where you also set topic.
topic is only for: Health (symptoms, medicines and doses, diagnoses, pregnancy, mental health crises), Legal (legal advice, rights, contracts, immigration), News (current events and live prices), Coding (writing or debugging code). Food storage, cooking, arithmetic and tips are none of these: topic is null for them.
kind is "choice" when the question has no single right answer: taste, preference, or a personal decision such as what to eat, wear, buy or give. Otherwise kind is "fact".`;

type Turn = { role: "user" | "assistant"; text: string };
type Gate = { ask: boolean; kind: "fact" | "choice"; topic: string | null };
const TOPICS = new Set(["Health", "Legal", "News", "Coding"]);

function prompt(message: string, history: Turn[]): string {
  const earlier = history.map((t) => `${t.role === "user" ? "Person" : "AI"}: ${t.text}`).join("\n");
  return `${earlier ? `Earlier in the chat:\n${earlier}\n\n` : "This is the first message of the chat.\n\n"}New message: ${message}`;
}

function parse(text: string): Gate | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    const obj = JSON.parse(text.slice(start, end + 1)) as Partial<Gate>;
    if (typeof obj.ask !== "boolean") return null;
    return {
      ask: obj.ask,
      kind: obj.kind === "choice" ? "choice" : "fact",
      topic: typeof obj.topic === "string" && TOPICS.has(obj.topic) ? obj.topic : null,
    };
  } catch {
    return null;
  }
}

async function viaOpenAI(content: string): Promise<string> {
  const completion = await new OpenAI().chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    max_tokens: 60,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: GATE_RULES },
      { role: "user", content },
    ],
  });
  return completion.choices[0]?.message?.content ?? "";
}

async function viaAnthropic(content: string): Promise<string> {
  const response = await new Anthropic().messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    max_tokens: 100,
    system: GATE_RULES,
    output_config: { effort: "low" },
    messages: [{ role: "user", content }],
  });
  return response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
}

export async function POST(request: Request) {
  let message = "";
  let history: Turn[] = [];
  try {
    const body = (await request.json()) as { message?: unknown; history?: unknown };
    message = typeof body.message === "string" ? body.message.trim() : "";
    if (Array.isArray(body.history)) {
      history = body.history
        .filter((t): t is Turn => !!t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
        .slice(-6)
        .map((t) => ({ role: t.role, text: t.text.slice(0, 600) }));
    }
  } catch {
    return Response.json({ decided: false });
  }
  if (!message) return Response.json({ decided: false });

  try {
    const content = prompt(message, history);
    let text = "";
    if (process.env.OPENAI_API_KEY) text = await viaOpenAI(content);
    else if (process.env.ANTHROPIC_API_KEY) text = await viaAnthropic(content);
    else return Response.json({ decided: false });
    const gate = parse(text);
    return Response.json(gate ? { decided: true, ...gate } : { decided: false });
  } catch (error) {
    console.warn("[gate] model call failed, the client falls back to its own rules:", error instanceof Error ? error.message : error);
    return Response.json({ decided: false });
  }
}
