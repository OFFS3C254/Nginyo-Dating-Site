// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, single, release, push } = vi.hoisted(() => ({
  rpc: vi.fn(),
  single: vi.fn(),
  release: vi.fn(),
  push: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    rpc,
    from: () => ({
      select: () => ({ eq: () => ({ single }) }),
      update: (values: unknown) => ({ eq: (_: string, id: string) => release(values, id) }),
    }),
  }),
}));
vi.mock("@/lib/push/send", () => ({ pushToMember: push }));

import { sendExpiryReminders, sendReceipt } from "@/lib/premium/notices";

const noon = new Date("2026-12-26T09:00:00Z");
const due = {
  subscription_id: "sub",
  user_id: "member",
  ends_at: "2026-12-29T09:00:00Z",
  previous_days: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("a confirmed payment sends a notification", async () => {
  single.mockResolvedValue({ data: { user_id: "member" }, error: null });
  await sendReceipt("payment");
  expect(push).toHaveBeenCalledWith("member", "premium");
});

describe("reminders", () => {
  it("go in the app and as a notification", async () => {
    rpc.mockResolvedValueOnce({ data: [due], error: null }).mockResolvedValueOnce({ error: null });
    expect(await sendExpiryReminders(noon)).toEqual({ sent: 1, failed: 0 });
    expect(rpc).toHaveBeenLastCalledWith("remind_premium_ending", { p_user_id: "member" });
    expect(push).toHaveBeenCalledWith("member", "reminder");
  });

  it("are tried again when saving the notice fails", async () => {
    rpc
      .mockResolvedValueOnce({ data: [due], error: null })
      .mockResolvedValueOnce({ error: { code: "down" } });
    release.mockResolvedValue({ error: null });
    expect(await sendExpiryReminders(noon)).toEqual({ sent: 0, failed: 1 });
    expect(release).toHaveBeenCalledWith({ reminded_days: [] }, "sub");
  });

  it("never go out at night", async () => {
    await sendExpiryReminders(new Date("2026-12-26T21:00:00Z"));
    expect(rpc).not.toHaveBeenCalled();
  });
});
