import { MESSAGES_PER_PAGE, type ChatMessage } from "./types";

/**
 * Adds messages fetched from the server to the ones on screen, oldest
 * first. Newer copies win, so "read" times arrive. If a full page came back
 * and none of it overlaps, something in between was missed (a long time
 * offline): the page replaces the list rather than leaving a silent gap.
 */
export function mergeLatest(shown: ChatMessage[], fetched: ChatMessage[]): ChatMessage[] {
  const lastShown = shown.at(-1)?.id ?? 0;
  const oldestFetched = Math.min(...fetched.map((m) => m.id));
  if (fetched.length >= MESSAGES_PER_PAGE && oldestFetched > lastShown) {
    return [...fetched].sort((a, b) => a.id - b.id);
  }
  return mergeMessages(shown, fetched);
}

export function mergeMessages(shown: ChatMessage[], more: ChatMessage[]): ChatMessage[] {
  const byId = new Map(shown.map((m) => [m.id, m]));
  for (const message of more) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
