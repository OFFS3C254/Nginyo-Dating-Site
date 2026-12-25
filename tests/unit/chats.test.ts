import { describe, expect, it } from "vitest";

import { formatDay, formatTime, formatWhen } from "@/lib/chats/format";
import { mergeLatest, mergeMessages } from "@/lib/chats/merge";
import { MESSAGES_PER_PAGE, type ChatMessage } from "@/lib/chats/types";

const message = (id: number, read_at: string | null = null): ChatMessage => ({
  id,
  sender_id: "a",
  client_id: `c${id}`,
  body: `Message ${id}`,
  sent_at: "2026-12-25T09:00:00Z",
  read_at,
});
const page = (from: number) =>
  Array.from({ length: MESSAGES_PER_PAGE }, (_, i) => message(from + i)).reverse();
const ids = (messages: ChatMessage[]) => messages.map((m) => m.id);

describe("merging messages", () => {
  it("keeps one copy of each, oldest first, and takes the newer copy", () => {
    const merged = mergeLatest([message(1), message(2)], [message(3), message(2, "now")]);
    expect(ids(merged)).toEqual([1, 2, 3]);
    expect(merged[1].read_at).toBe("now");
  });

  it("starts again when messages in between were missed", () => {
    expect(ids(mergeLatest([message(1)], page(100)))[0]).toBe(100);
  });

  it("keeps older messages when a full page overlaps", () => {
    expect(mergeLatest([message(99), message(100)], page(100))).toHaveLength(MESSAGES_PER_PAGE + 1);
  });

  it("puts earlier messages first", () => {
    expect(ids(mergeMessages([message(5)], [message(4), message(3)]))).toEqual([3, 4, 5]);
  });
});

describe("chat times", () => {
  it("are in Nairobi time", () => {
    expect(formatTime("2026-12-25T21:30:00Z")).toBe("00:30");
    expect(formatDay("2026-12-25T21:30:00Z")).toBe("26 December 2026");
  });

  it("show the time today and the date before that", () => {
    const now = new Date("2026-12-25T12:00:00Z");
    expect(formatWhen("2026-12-25T09:05:00Z", now)).toBe("12:05");
    expect(formatWhen("2026-12-24T09:05:00Z", now)).toBe("24 Dec");
  });
});
