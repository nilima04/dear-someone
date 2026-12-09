import "server-only";

/**
 * Optional automatic check for harassment, hate, sexual content, self-harm, etc.
 * Uses OpenAI's free moderation endpoint if OPENAI_API_KEY is set; otherwise it skips.
 * Returns true if the text should NOT be sealed.
 */
export async function isFlagged(text: string): Promise<boolean> {
  const key = process.env.OPENAI_API_KEY;
  if (!key || !text.trim()) return false;
  try {
    const res = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "omni-moderation-latest", input: text }),
    });
    if (!res.ok) return false; // don't block people if the check itself is down; review by hand instead
    const data = await res.json();
    return Boolean(data?.results?.[0]?.flagged);
  } catch {
    return false;
  }
}
