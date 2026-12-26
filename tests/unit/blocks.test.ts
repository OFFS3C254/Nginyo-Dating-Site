// @vitest-environment node
import type { User } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { answer, asked } = vi.hoisted(() => ({ answer: vi.fn(), asked: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: () => ({
      select: () => ({
        in: (_: string, hashes: string[]) => {
          asked(hashes);
          return { gt: answer };
        },
      }),
    }),
  }),
}));

import { joinBlock, loginHashes } from "@/lib/auth/blocks";

const user = (googleId: string, email: string) =>
  ({ email, identities: [{ provider: "google", id: googleId }] }) as unknown as User;

beforeEach(() => vi.stubEnv("HASH_SECRET", "a".repeat(64)));

describe("sign-up blocks", () => {
  it("remember the Google account and the address, whatever its case", () => {
    const [account, address] = loginHashes(user("1", "a@example.com"));
    expect(loginHashes(user("1", "new@example.com"))[0]).toBe(account);
    expect(loginHashes(user("2", "A@Example.com"))[1]).toBe(address);
  });
  it("look for either", async () => {
    answer.mockResolvedValue({ data: [], error: null });
    expect(await joinBlock(user("1", "a@example.com"))).toBeNull();
    expect(asked).toHaveBeenCalledWith(loginHashes(user("1", "a@example.com")));
  });
  it("say banned before under 18", async () => {
    answer.mockResolvedValue({ data: [{ reason: "underage" }, { reason: "banned" }], error: null });
    expect(await joinBlock(user("1", "a@example.com"))).toBe("banned");
  });
  it("never read a failed lookup as not blocked", async () => {
    answer.mockResolvedValue({ data: null, error: { code: "down" } });
    await expect(joinBlock(user("1", "a@example.com"))).rejects.toThrow();
  });
});
