// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";

const { rpc, single, release, sms, push } = vi.hoisted(() => ({
  rpc: vi.fn(),
  single: vi.fn(),
  release: vi.fn(),
  sms: vi.fn(),
  push: vi.fn(),
}));
vi.mock("next-intl/server", async () => {
  const { default: messages } = await import("@/messages/en.json");
  return {
    getTranslations: async (namespace: "PremiumSms") =>
      createTranslator({ locale: "en-KE", messages, namespace }),
  };
});
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    rpc,
    from: () => ({
      select: () => ({ eq: () => ({ single }) }),
      update: (values: unknown) => ({ eq: (_: string, id: string) => release(values, id) }),
    }),
  }),
}));
vi.mock("@/lib/sms", () => ({ smsToMember: sms }));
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
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  sms.mockResolvedValue(true);
});

describe("receipts", () => {
  it("say the amount, the M-Pesa code and the end date", async () => {
    single.mockResolvedValue({
      data: {
        user_id: "member",
        amount_kes: 1100,
        receipt: "SAE3YULR0Y",
        subscriptions: { ends_at: "2027-03-26T09:00:00Z" },
      },
      error: null,
    });
    await sendReceipt("payment");
    expect(sms).toHaveBeenCalledWith(
      "member",
      "Nginyo: we received KES 1,100, M-Pesa code SAE3YULR0Y. Your Premium runs until 26 March 2027.",
    );
    expect(push).toHaveBeenCalledWith("member", "premium");
  });
});

describe("reminders", () => {
  it("go by SMS and notification", async () => {
    rpc.mockResolvedValue({ data: [due], error: null });
    expect(await sendExpiryReminders(noon)).toEqual({ sent: 1, failed: 0 });
    expect(sms).toHaveBeenCalledWith(
      "member",
      "Nginyo: your Premium ends on 29 December 2026. Renew with M-Pesa: https://example.test/premium",
    );
  });

  it("are tried again when the SMS fails", async () => {
    rpc.mockResolvedValue({ data: [due], error: null });
    sms.mockRejectedValue(new Error("down"));
    release.mockResolvedValue({ error: null });
    expect(await sendExpiryReminders(noon)).toEqual({ sent: 0, failed: 1 });
    expect(release).toHaveBeenCalledWith({ reminded_days: [] }, "sub");
  });

  it("never go out at night", async () => {
    await sendExpiryReminders(new Date("2026-12-26T21:00:00Z"));
    expect(rpc).not.toHaveBeenCalled();
  });
});
