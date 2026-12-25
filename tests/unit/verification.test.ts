// @vitest-environment node
import { createHmac } from "node:crypto";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { devResultFor } from "@/lib/verification/dev";
import { selfieImages } from "@/lib/verification/service";
import {
  isValidSmileSignature,
  resultFromSmileStatus,
  SmileIdVerifier,
} from "@/lib/verification/smileid";

const config = {
  partnerId: "1234",
  apiKey: "test-api-key",
  environment: "sandbox" as const,
  callbackUrl: "https://example.test/api/smileid/callback",
  privacyPolicyUrl: "https://example.test/privacy",
};

const sign = (timestamp: string, key = config.apiKey) =>
  createHmac("sha256", key)
    .update(timestamp + config.partnerId + "sid_request")
    .digest("base64");

describe("Smile ID callback signature", () => {
  const now = Date.parse("2026-12-19T10:00:00Z");
  const timestamp = new Date(now - 60_000).toISOString();

  it("accepts a fresh, correct signature", () => {
    expect(isValidSmileSignature(config, sign(timestamp), timestamp, now)).toBe(true);
  });
  it("refuses a signature made with another key", () => {
    expect(isValidSmileSignature(config, sign(timestamp, "other"), timestamp, now)).toBe(false);
  });
  it("refuses one older than 5 minutes", () => {
    const old = new Date(now - 6 * 60_000).toISOString();
    expect(isValidSmileSignature(config, sign(old), old, now)).toBe(false);
  });
  it("refuses missing headers", () => {
    expect(isValidSmileSignature(config, null, timestamp, now)).toBe(false);
    expect(isValidSmileSignature(config, sign(timestamp), null, now)).toBe(false);
  });
});

describe("Smile ID results", () => {
  it("maps job statuses to outcomes", () => {
    expect(resultFromSmileStatus("clear")?.status).toBe("passed");
    expect(resultFromSmileStatus("attention")?.status).toBe("review");
    expect(resultFromSmileStatus("block", "spoof_detected")).toEqual({
      status: "refused",
      reason: "spoof_detected",
    });
    expect(resultFromSmileStatus("error")?.status).toBe("error");
    expect(resultFromSmileStatus("processing")).toBeNull();
  });
});

function fakeSmileId() {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/v3/token")) return Response.json({ token: "jwt-token" });
    if (url.endsWith("/v3/compare")) {
      return Response.json(
        { status: "accepted", job_id: "job_0123456789abcdefghjkmnpqrs" },
        { status: 202 },
      );
    }
    if (url.includes("/v3/status/")) return Response.json({ status: "clear" });
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  return { calls, verifier: new SmileIdVerifier(config, fetchImpl) };
}

describe("SmileIdVerifier", () => {
  const job = {
    userId: "user-1",
    selfie: Buffer.from("selfie"),
    liveness: Array.from({ length: 7 }, () => Buffer.from("frame")),
    comparison: Buffer.from("photo"),
    givenNames: "Amina Fatou",
    lastName: "Clearwater",
    phone: "+254712345678",
  };

  it("sends a compare job with consent, names and liveness frames", async () => {
    const { calls, verifier } = fakeSmileId();
    await expect(verifier.submit(job)).resolves.toEqual({
      jobId: "job_0123456789abcdefghjkmnpqrs",
    });

    const token = calls[0];
    expect(token.url).toBe("https://testapi.smileidentity.com/v3/token");
    expect(token.init?.headers).toMatchObject({ "smileid-partner-id": "1234" });

    const compare = calls[1];
    expect(compare.url).toBe("https://testapi.smileidentity.com/v3/compare");
    expect(compare.init?.headers).toMatchObject({ "SmileID-Token": "jwt-token" });
    const body = compare.init?.body as FormData;
    expect(body.get("comparison_image_type")).toBe("PORTRAIT");
    expect(body.getAll("liveness_images")).toHaveLength(7);
    expect(JSON.parse(String(body.get("consent")))).toMatchObject({
      granted: true,
      notice_language: "EN",
      notice_privacy_policy_url: "https://example.test/privacy",
    });
    // The sandbox matches test identities by name and email
    expect(JSON.parse(String(body.get("user_details")))).toEqual({
      given_names: "Amina Fatou",
      last_name: "Clearwater",
      email: "amina.fatou.clearwater@example.com",
    });
    expect(body.get("callback_url")).toBe(config.callbackUrl);
  });

  it("skips liveness frames when there are too few", async () => {
    const { calls, verifier } = fakeSmileId();
    await verifier.submit({ ...job, liveness: [Buffer.from("x")] });
    expect((calls[1].init?.body as FormData).getAll("liveness_images")).toHaveLength(0);
  });

  it("reuses the token and reads a finished result", async () => {
    const { calls, verifier } = fakeSmileId();
    await verifier.submit(job);
    await expect(verifier.fetchResult("job_0123456789abcdefghjkmnpqrs")).resolves.toEqual({
      status: "passed",
      reason: null,
    });
    expect(calls.filter((c) => c.url.endsWith("/v3/token"))).toHaveLength(1);
  });

  it("refuses a job ID that isn't Smile ID's", async () => {
    const { verifier } = fakeSmileId();
    await expect(verifier.fetchResult("../admin")).rejects.toThrow();
  });
});

describe("local stand-in", () => {
  it("decides by test number", () => {
    expect(devResultFor("+254700000005").status).toBe("refused");
    expect(devResultFor("+254700000006").status).toBe("review");
    expect(devResultFor("+254700000007").status).toBe("error");
    expect(devResultFor("+254700000008").status).toBe("passed");
  });
});

describe("selfieImages", () => {
  it("re-encodes a selfie as JPEG without metadata", async () => {
    const png = await sharp({
      create: { width: 400, height: 500, channels: 3, background: "#a07050" },
    })
      .withMetadata({ exif: { IFD0: { Copyright: "x" } } })
      .png()
      .toBuffer();
    const result = await selfieImages(`data:image/png;base64,${png.toString("base64")}`, []);
    expect(result).not.toBeNull();
    const meta = await sharp(result!.selfie).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.exif).toBeUndefined();
  });

  it("refuses something that isn't an image, and too many frames", async () => {
    expect(await selfieImages(Buffer.from("hello").toString("base64"), [])).toBeNull();
    expect(await selfieImages("", [])).toBeNull();
    const tiny = (
      await sharp({ create: { width: 10, height: 10, channels: 3, background: "#000" } })
        .jpeg()
        .toBuffer()
    ).toString("base64");
    expect(await selfieImages(tiny, Array(9).fill(tiny))).toBeNull();
  });
});
