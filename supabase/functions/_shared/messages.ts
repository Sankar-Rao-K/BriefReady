// Messages of an imported conversation (Round 3, improvement 1).
import { asData } from "./prompt.ts";

export type Message = { id: string; sender: string; time: string; text: string; is_client: boolean };

export const MAX_MESSAGES = 600;

/** Returns null when the body has no usable messages, so a normal request works exactly as before. */
export function readMessages(raw: unknown): Message[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const out: Message[] = [];
  for (const m of raw.slice(0, MAX_MESSAGES)) {
    const id = typeof m?.id === "string" ? m.id.trim() : "";
    const text = typeof m?.text === "string" ? m.text.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,24}$/.test(id) || !text || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      text,
      sender: String(m.sender ?? "Unknown").replace(/\s+/g, " ").slice(0, 80),
      time: String(m.time ?? "").replace(/\s+/g, " ").slice(0, 60),
      is_client: m.is_client === true,
    });
  }
  return out.length ? out : null;
}

export function messagesForPrompt(messages: Message[]): string {
  return messages
    .map((m) => asData(`[${m.id}] ${m.sender}${m.is_client ? " (client)" : ""}, ${m.time}: ${m.text}`))
    .join("\n");
}
