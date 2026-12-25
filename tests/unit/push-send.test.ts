import { beforeEach, describe, expect, it, vi } from "vitest";

const { send, rpc, remove, FakePushError } = vi.hoisted(() => {
  class FakePushError extends Error {
    constructor(public statusCode: number) {
      super("push failed");
    }
  }
  return { send: vi.fn(), rpc: vi.fn(), remove: vi.fn(), FakePushError };
});
vi.mock("web-push", () => ({ sendNotification: send, WebPushError: FakePushError }));
vi.mock("next-intl/server", async () => {
  const { default: copy } = await import("@/messages/en.json");
  return { getTranslations: async () => (key: keyof typeof copy.Push) => copy.Push[key] };
});
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    rpc,
    from: () => ({ delete: () => ({ eq: remove }) }),
  }),
}));

import { pushToMember } from "@/lib/push/send";

const device = (endpoint: string) => ({ endpoint, p256dh: "key", auth: "auth" });
const PHONE = "https://fcm.googleapis.com/fcm/send/abc";

describe("sending notifications", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("VAPID_PUBLIC_KEY", "public");
    vi.stubEnv("VAPID_PRIVATE_KEY", "private");
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ data: [device(PHONE)], error: null });
    remove.mockResolvedValue({ error: null });
  });

  it("says nothing about who wrote or what", async () => {
    await pushToMember("member", "message", "chat");
    expect(JSON.parse(send.mock.calls[0][1])).toEqual({
      title: "Nginyo",
      body: "You have a new message",
      url: "/chats/chat",
      tag: "chat-chat",
    });
  });

  it("never posts to an address that isn't a push service", async () => {
    rpc.mockResolvedValue({ data: [device("https://127.0.0.1/x")], error: null });
    await pushToMember("member", "match", "chat");
    expect(send).not.toHaveBeenCalled();
  });

  it.each([404, 410])("forgets a phone that turned them off (%i)", async (status) => {
    send.mockRejectedValue(new FakePushError(status));
    await pushToMember("member", "match", "chat");
    expect(remove).toHaveBeenCalledWith("endpoint", PHONE);
  });

  it("keeps the phone after any other failure, and never throws", async () => {
    send.mockRejectedValue(new FakePushError(500));
    await expect(pushToMember("member", "match", "chat")).resolves.toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
  });

  it("does nothing until the keys are set", async () => {
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    await pushToMember("member", "match", "chat");
    expect(rpc).not.toHaveBeenCalled();
  });
});
