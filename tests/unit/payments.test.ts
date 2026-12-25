// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DevPaymentProvider } from "@/lib/payments/dev";
import { callbackSchema, PayHeroProvider, reasonFromCode } from "@/lib/payments/payhero";
import { formatDate, isDaytime } from "@/lib/premium/format";

const config = {
  username: "user",
  password: "secret",
  channelId: 133,
  callbackUrl: "https://example.test/api/payhero/callback",
};
const request = {
  paymentId: "5b0c1a52-6d2b-4a53-9a55-0f8a4c0f1e11",
  amountKes: 150,
  phone: "+254712345678",
};

function payHero(status: number, body: unknown) {
  const fetchImpl = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  return { provider: new PayHeroProvider(config, fetchImpl), fetchImpl };
}

describe("PayHero", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("asks for the payment with our ID and the number as PayHero wants it", async () => {
    const { provider, fetchImpl } = payHero(201, {
      success: true,
      status: "QUEUED",
      reference: "E8UWT7CLUW",
    });
    expect(await provider.requestPayment(request)).toEqual({
      status: "sent",
      reference: "E8UWT7CLUW",
    });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://backend.payhero.co.ke/api/v2/payments");
    expect(new Headers(init?.headers).get("authorization")).toBe(`Basic ${btoa("user:secret")}`);
    expect(JSON.parse(String(init?.body))).toEqual({
      amount: 150,
      phone_number: "0712345678",
      channel_id: 133,
      provider: "m-pesa",
      external_reference: request.paymentId,
      callback_url: config.callbackUrl,
    });
  });

  it("tells a refusal from no clear answer", async () => {
    const bad = payHero(400, { error_message: "Invalid request" });
    expect(await bad.provider.requestPayment(request)).toEqual({ status: "refused" });
    const down = payHero(502, {});
    expect(await down.provider.requestPayment(request)).toEqual({ status: "unknown" });
    const odd = payHero(200, { success: false });
    expect(await odd.provider.requestPayment(request)).toEqual({ status: "unknown" });
    const lost = new PayHeroProvider(config, async () => {
      throw new Error("timeout");
    });
    expect(await lost.requestPayment(request)).toEqual({ status: "unknown" });
  });

  it.each([
    [
      { status: "SUCCESS", success: true, provider_reference: "SKQ96C7K7H" },
      { status: "paid", receipt: "SKQ96C7K7H" },
    ],
    [{ status: "SUCCESS", success: true, provider_reference: "" }, { status: "pending" }],
    [
      { status: "SUCCESS", success: false, provider_reference: "SKQ96C7K7H" },
      { status: "pending" },
    ],
    [{ status: "QUEUED", success: true }, { status: "pending" }],
    [
      { status: "FAILED", success: false },
      { status: "failed", reason: null },
    ],
    [{ status: "SOMETHING NEW" }, { status: "pending" }],
  ])("reads the status %j", async (body, expected) => {
    expect(await payHero(200, body).provider.fetchStatus("ref/1")).toEqual(expected);
  });

  it("never takes an error for an answer", async () => {
    await expect(payHero(500, {}).provider.fetchStatus("ref")).rejects.toThrow("HTTP 500");
    await expect(payHero(401, {}).provider.fetchStatus("ref")).rejects.toThrow("HTTP 401");
    expect(await payHero(404, {}).provider.fetchStatus("ref")).toEqual({ status: "pending" });
  });

  it("reads the documented callback and explains failures", () => {
    const callback = {
      forward_url: "",
      response: {
        Amount: 10,
        CheckoutRequestID: "ws_CO_1",
        ExternalReference: request.paymentId,
        MpesaReceiptNumber: "SAE3YULR0Y",
        ResultCode: 0,
        Status: "Success",
      },
      status: true,
    };
    expect(callbackSchema.parse(callback).response).toEqual({
      ExternalReference: request.paymentId,
      ResultCode: 0,
    });
    expect(callbackSchema.safeParse({ response: { ExternalReference: "INV-1" } }).success).toBe(
      false,
    );
    expect(reasonFromCode(1032)).toBe("cancelled");
    expect(reasonFromCode(1)).toBe("funds");
    expect(reasonFromCode(9999)).toBeNull();
  });
});

describe("the local stand-in", () => {
  it("cancels, stays silent or pays by number", async () => {
    vi.useFakeTimers();
    const dev = new DevPaymentProvider();
    const outcome = async (phone: string) => {
      const sent = await dev.requestPayment({ ...request, phone });
      if (sent.status !== "sent") return sent;
      expect(await dev.fetchStatus(sent.reference)).toEqual({ status: "pending" });
      vi.advanceTimersByTime(3000);
      return dev.fetchStatus(sent.reference);
    };
    expect(await outcome("+254700000901")).toEqual({ status: "failed", reason: "cancelled" });
    expect(await outcome("+254700000903")).toEqual({ status: "pending" });
    expect(await outcome("+254700000904")).toEqual({ status: "refused" });
    expect(await outcome("+254712345678")).toEqual({ status: "paid", receipt: "TEST5B0C1A52" });
    vi.useRealTimers();
  });
});

describe("Premium dates", () => {
  it("are Kenyan, and reminders wait for daytime", () => {
    expect(formatDate("2026-12-31T21:30:00Z")).toBe("1 January 2027");
    expect(isDaytime(new Date("2026-12-26T04:59:00Z"))).toBe(false); // 7:59
    expect(isDaytime(new Date("2026-12-26T05:00:00Z"))).toBe(true); // 8:00
    expect(isDaytime(new Date("2026-12-26T17:00:00Z"))).toBe(false); // 20:00
    expect(isDaytime(new Date("2026-12-25T21:30:00Z"))).toBe(false); // 0:30
  });
});
