// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { keyedHash } from "@/lib/hash";
import { poseFor, POSES } from "@/lib/verification/pose";
import { selfieImage } from "@/lib/verification/service";

const secret = "a".repeat(64);

describe("keyedHash", () => {
  it("is stable, hex and depends on the secret", () => {
    const hash = keyedHash("email:a@example.com", secret);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(keyedHash("email:a@example.com", secret)).toBe(hash);
    expect(keyedHash("email:a@example.com", "b".repeat(64))).not.toBe(hash);
    expect(keyedHash("email:b@example.com", secret)).not.toBe(hash);
  });
  it("refuses a short secret", () => {
    expect(() => keyedHash("x", "short")).toThrow();
  });
});

describe("poseFor", () => {
  it("gives the same pose until the next try", () => {
    expect(poseFor("member", 0, secret)).toBe(poseFor("member", 0, secret));
  });
  it("uses every pose", () => {
    const seen = new Set(Array.from({ length: 100 }, (_, i) => poseFor("member", i, secret)));
    expect(seen.size).toBe(POSES.length);
  });
});

describe("selfieImage", () => {
  it("makes a clean, smaller JPEG", async () => {
    const png = await sharp({
      create: { width: 2000, height: 1000, channels: 3, background: "#5b3e96" },
    })
      .withExif({ IFD0: { Copyright: "me" } })
      .png()
      .toBuffer();
    const out = await selfieImage(`data:image/png;base64,${png.toString("base64")}`);
    const meta = await sharp(out!).metadata();
    expect(meta).toMatchObject({ format: "jpeg", width: 1024, height: 512 });
    expect(meta.exif).toBeUndefined();
  });
  it("refuses anything else", async () => {
    expect(await selfieImage(null)).toBeNull();
    expect(await selfieImage("")).toBeNull();
    expect(await selfieImage("bm90IGFuIGltYWdl")).toBeNull();
  });
});
