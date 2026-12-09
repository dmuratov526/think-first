export type Scored = { answer: string; match?: number; note?: string; mode: "live" | "demo" };

/** Ask the assistant. With a guess attached, the reply also carries a 0 to 100 closeness score and a one-line note. */
export async function ask(question: string, guess?: string): Promise<Scored> {
  let res: Response;
  let data: Partial<Scored> & { error?: string };
  try {
    res = await fetch("/api/answer", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, guess }),
    });
    data = await res.json();
  } catch {
    throw new Error("Can't reach the assistant. Check your connection.");
  }
  if (!res.ok || !data.answer) throw new Error(data.error || "The assistant is unavailable.");
  return { answer: data.answer, match: data.match, note: data.note, mode: data.mode ?? "live" };
}
