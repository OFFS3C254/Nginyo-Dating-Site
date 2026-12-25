// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import { DevPhotoChecker, verdictFromSightengine } from "@/lib/moderation/photo-check";
import { processPhoto } from "@/lib/photos/process";
import { sendSms } from "../../supabase/functions/_shared/africastalking";

const solid = (r: number, g: number, b: number, width = 800, height = 1000) =>
  sharp({ create: { width, height, channels: 3, background: { r, g, b } } });

describe("verdictFromSightengine", () => {
  const ok = { status: "success" as const, faces: [{ attributes: { age: { minor: 0.01 } } }] };
  const nudity = (n: Record<string, number>) => ({ none: 0.99, ...n });

  it("approves a clear, adult face", () => {
    expect(verdictFromSightengine({ ...ok, nudity: nudity({}) })).toEqual({ status: "approved" });
  });

  it("rejects explicit photos", () => {
    expect(verdictFromSightengine({ ...ok, nudity: nudity({ sexual_display: 0.9 }) })).toEqual({
      status: "rejected",
      reason: "explicit",
    });
    expect(verdictFromSightengine({ ...ok, nudity: nudity({ erotica: 0.6 }) }).status).toBe(
      "rejected",
    );
  });

  it("rejects photos with no face", () => {
    expect(verdictFromSightengine({ ...ok, faces: [], nudity: nudity({}) })).toEqual({
      status: "rejected",
      reason: "no_face",
    });
  });

  it("holds unsure photos and possible minors for a moderator", () => {
    expect(verdictFromSightengine({ ...ok, nudity: nudity({ erotica: 0.3 }) })).toEqual({
      status: "pending",
    });
    expect(verdictFromSightengine({ ...ok, nudity: nudity({ very_suggestive: 0.7 }) })).toEqual({
      status: "pending",
    });
    expect(
      verdictFromSightengine({
        status: "success",
        nudity: nudity({}),
        faces: [{ attributes: { age: { minor: 0.02 } } }, { attributes: { age: { minor: 0.8 } } }],
      }),
    ).toEqual({ status: "pending" });
  });

  it("holds the photo when the check fails", () => {
    expect(
      verdictFromSightengine({ status: "failure", error: { type: "server_error", code: 950 } }),
    ).toEqual({
      status: "pending",
    });
  });
});

describe("processPhoto", () => {
  it("re-encodes as WebP within 1600 px and strips metadata", async () => {
    const jpeg = await solid(120, 100, 90, 3000, 2000)
      .withMetadata({ exif: { IFD0: { Copyright: "secret" } } })
      .jpeg()
      .toBuffer();
    const result = await processPhoto(jpeg);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const meta = await sharp(result.webp).metadata();
    expect(meta.format).toBe("webp");
    expect(Math.max(meta.width!, meta.height!)).toBe(1600);
    expect(meta.exif).toBeUndefined();
  });

  it("refuses tiny photos and files that aren't images", async () => {
    expect(await processPhoto(await solid(1, 2, 3, 200, 200).png().toBuffer())).toEqual({
      ok: false,
      reason: "too_small",
    });
    expect(await processPhoto(Buffer.from("not an image"))).toEqual({
      ok: false,
      reason: "unreadable",
    });
  });
});

describe("DevPhotoChecker (local stand-in)", () => {
  const checker = new DevPhotoChecker();
  const webp = (r: number, g: number, b: number) => solid(r, g, b).webp().toBuffer();

  it("gives each result by colour", async () => {
    expect(await checker.check(await webp(230, 20, 20))).toEqual({
      status: "rejected",
      reason: "explicit",
    });
    expect(await checker.check(await webp(20, 20, 230))).toEqual({
      status: "rejected",
      reason: "no_face",
    });
    expect(await checker.check(await webp(20, 230, 20))).toEqual({ status: "pending" });
    expect(await checker.check(await webp(150, 120, 100))).toEqual({ status: "approved" });
  });
});

describe("Africa's Talking sendSms", () => {
  const config = { username: "sandbox", apiKey: "test-key" };
  const answer = (statusCode: number, status = "Success") =>
    vi.fn(async () =>
      Response.json({ SMSMessageData: { Recipients: [{ statusCode, status }] } }),
    ) as unknown as typeof fetch;

  it("posts to the sandbox for the sandbox user", async () => {
    const fetchImpl = answer(101);
    await sendSms(config, "+254712345678", "123456 is your code", fetchImpl);
    const [url, init] = vi.mocked(fetchImpl).mock.calls[0];
    expect(url).toBe("https://api.sandbox.africastalking.com/version1/messaging");
    expect(new URLSearchParams(String(init?.body)).get("to")).toBe("+254712345678");
  });

  it("throws on a refused message without leaking the number", async () => {
    const error = await sendSms(
      config,
      "+254712345678",
      "x",
      answer(403, "InvalidPhoneNumber"),
    ).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain("712345678");
  });
});
