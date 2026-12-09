/** Canned answers and a word-overlap score, used when no API key is configured. */
const DEMO: Array<{ match: RegExp; answer: string }> = [
  {
    match: /mom|mum|birthday|gift/i,
    answer:
      "A few ideas for her 60th: a photo book of family memories, a weekend trip together, or a piece of jewelry with her birth year engraved.",
  },
  {
    match: /green tea|steep/i,
    answer: "Green tea steeps for 2 to 3 minutes in water around 80°C. Longer or hotter and it turns bitter.",
  },
  {
    match: /dishwasher/i,
    answer: "Only if your electricity plan has cheaper off-peak hours. On a flat rate the time of day makes no difference.",
  },
  {
    match: /flowers/i,
    answer: "Most cut flowers last 7 to 10 days. Trimming the stems and changing the water every two days gets you to the longer end.",
  },
  {
    match: /mile/i,
    answer: "A mile is longer. One mile is about 1.61 km, so it beats 1.5 km by roughly 110 metres.",
  },
  {
    match: /egg/i,
    answer:
      "For a soft, jammy yolk, boil the egg for about 6 to 7 minutes, then move it to cold water for a minute so it stops cooking.",
  },
  {
    match: /lol ok|rude|reply/i,
    answer:
      "On its own, \"lol ok\" can read as dismissive, especially in a text. Adding a few words, like \"lol ok, sounds good\", makes it land as friendly.",
  },
  {
    match: /18\s*%.*62|62.*18\s*%|tip/i,
    answer: "18% of $62 is $11.16. A quick way to get there: 10% is $6.20, 8% is $4.96, and together that is $11.16.",
  },
  {
    match: /pasta|taco/i,
    answer:
      "Tacos if you want something fast with little cleanup. Pasta if you want leftovers for tomorrow. If you have both sets of ingredients, go with whichever you have not had this week.",
  },
  {
    match: /subject line|email/i,
    answer:
      "Shorter usually wins. Lead with the specific thing the reader gets or needs to do, and drop any word that does not change the meaning.",
  },
];

export function demoAnswer(question: string): string {
  const hit = DEMO.find((d) => d.match.test(question));
  if (hit) return hit.answer;
  return "This is demo mode, so there is no live answer for that question. Add an API key to .env.local to get real answers. The sample questions on the start screen have built-in answers.";
}

const STOP = new Set(["the", "a", "an", "to", "of", "and", "or", "it", "is", "in", "for", "on", "then", "that", "this", "with", "you", "your", "i", "so", "if", "about"]);

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9$%. ]/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/\.$/, ""))
      .filter((w) => w.length > 1 && !STOP.has(w)),
  );
}

/** Rough closeness for demo mode: share of the guess's content words that also appear in the answer. */
export function demoMatch(guess: string, answer: string): { match: number; note: string } {
  const g = words(guess);
  const a = words(answer);
  if (g.size === 0) return { match: 0, note: "Nothing to compare." };
  let shared = 0;
  for (const w of g) if (a.has(w)) shared += 1;
  const match = Math.min(100, Math.round((shared / g.size) * 100) + 10);
  return { match, note: "" };
}
