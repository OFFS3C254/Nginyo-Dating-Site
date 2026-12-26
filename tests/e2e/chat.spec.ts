import { expect, test, type Page } from "@playwright/test";

import { admin, expectNoA11yViolations, seedLiveMember, signIn } from "./support";

/** Two verified members who like each other. */
async function seedMatch(
  a: { n: number; name: string },
  b: { n: number; name: string },
  age: number,
) {
  const db = admin();
  const [idA, idB] = await Promise.all([
    seedLiveMember(a.n, { firstName: a.name, age }),
    seedLiveMember(b.n, { firstName: b.name, gender: "man", showMe: ["woman"], age }),
  ]);
  await db.from("profiles").update({ is_verified: true }).in("id", [idA, idB]);
  await db.rpc("send_like", { p_from_id: idA, p_to_id: idB });
  const { data: matchId, error } = await db.rpc("send_like", { p_from_id: idB, p_to_id: idA });
  if (error || !matchId) throw error ?? new Error("No match was made");
  await db.rpc("mark_matches_seen", { p_user_id: idA, p_match_id: null });
  await db.rpc("mark_matches_seen", { p_user_id: idB, p_match_id: null });
  return { idA, idB, matchId: matchId as string };
}

const messageBox = (page: Page, name: string) =>
  page.getByRole("textbox", { name: `Message to ${name}` });
const chatLog = (page: Page, name: string) =>
  page.getByRole("log", { name: `Messages with ${name}` });

async function say(page: Page, to: string, text: string) {
  await messageBox(page, to).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

test("two members chat live, and a phone number reaches the moderators", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const { idA, matchId } = await seedMatch({ n: 21, name: "Zuri" }, { n: 22, name: "Kevo" }, 61);
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await Promise.all([signIn(page, 21), signIn(page2, 22)]);

  await page.getByRole("link", { name: "Chats" }).click();
  await expect(page.getByRole("heading", { name: "New matches" })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: /Kevo/ }).click();
  await expect(page.getByText("You matched with Kevo. Say hello.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Meeting safely" })).toBeVisible();

  // Kevo is on Discover: the dot appears without reloading
  await expect(page2.getByRole("link", { name: "Chats" })).toBeVisible();
  await page2.waitForTimeout(3_000); // connected
  await say(page, "Kevo", "Habari Kevo");
  await expect(chatLog(page, "Kevo").getByText("Habari Kevo")).toBeVisible();
  await expect(page2.getByText("New in chats")).toBeAttached();

  // He opens the chat; "Read" appears for Zuri
  await page2.getByRole("link", { name: /Chats/ }).click();
  await expect(page2.getByText("1 unread message")).toBeAttached();
  await expectNoA11yViolations(page2);
  await page2.getByRole("link", { name: /Zuri/ }).click();
  await expect(chatLog(page2, "Zuri").getByText("Habari Kevo")).toBeVisible();
  await expect(chatLog(page, "Kevo").getByText("Read")).toBeVisible();

  // Both directions live, with Enter to send
  await messageBox(page2, "Zuri").fill("Mzuri sana");
  await messageBox(page2, "Zuri").press("Enter");
  await expect(chatLog(page, "Kevo").getByText("Mzuri sana")).toBeVisible();

  // Contact details are delivered, and copied to the moderation queue
  await say(page, "Kevo", "Nipigie 0712 345 678");
  await expect(chatLog(page2, "Zuri").getByText("Nipigie 0712 345 678")).toBeVisible();
  await expect
    .poll(async () => {
      const { data } = await admin()
        .from("message_flags")
        .select("body, kinds")
        .eq("sender_id", idA);
      return data;
    })
    .toEqual([{ body: "Nipigie 0712 345 678", kinds: ["contact"] }]);
  await expect(page.getByText("Not sent.")).toHaveCount(0);
  await expectNoA11yViolations(page);

  // Unmatching closes the chat on the other phone too, for good
  await page.getByRole("button", { name: "Options for Kevo" }).click();
  await page.getByRole("button", { name: "Unmatch" }).click();
  const confirm = page.getByRole("dialog", { name: "Unmatch Kevo?" });
  await confirm.getByRole("button", { name: "Unmatch" }).click();
  await expect(page).toHaveURL(/\/chats$/);
  await expect(page.getByRole("heading", { name: "No chats yet" })).toBeVisible();
  await expect(page2.getByRole("heading", { name: "This chat is closed" })).toBeVisible();
  await page2.goto(`/chats/${matchId}`);
  await expect(page2.getByRole("heading", { name: "This chat is closed" })).toBeVisible();
  await expect(page2.getByText("Habari Kevo")).toHaveCount(0);
  await other.close();
});

test("a message that can't be sent stays, and Try again sends it once", async ({ page }) => {
  const { matchId } = await seedMatch({ n: 23, name: "Nia" }, { n: 201, name: "Otis" }, 62);
  await signIn(page, 23);
  await page.goto(`/chats/${matchId}`);
  await expect(messageBox(page, "Otis")).toBeVisible();
  await page.waitForTimeout(1_000);

  await page.route("**/chats/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await say(page, "Otis", "Uko aje?");
  await expect(page.getByText("Not sent.")).toBeVisible();
  await expectNoA11yViolations(page);

  await page.unroute("**/chats/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Not sent.")).toBeHidden();
  await expect(page.getByText("Sending…")).toBeHidden();
  await expect(chatLog(page, "Otis").getByText("Uko aje?")).toHaveCount(1);
  const { data } = await admin().from("messages").select("body").eq("match_id", matchId);
  expect(data).toEqual([{ body: "Uko aje?" }]);
});

test("earlier messages load on scrolling up, and only verified members can write", async ({
  page,
}) => {
  const { idA, idB, matchId } = await seedMatch(
    { n: 25, name: "Imani" },
    { n: 202, name: "Tito" },
    63,
  );
  const db = admin();
  const rows = Array.from({ length: 70 }, (_, i) => ({
    match_id: matchId,
    sender_id: i % 2 ? idA : idB,
    client_id: crypto.randomUUID(),
    body: `Message number ${i + 1}.`,
  }));
  expect((await db.from("messages").insert(rows)).error).toBeNull();
  await db.from("profiles").update({ is_verified: false }).eq("id", idA);

  await signIn(page, 25);
  await page.goto(`/chats/${matchId}`);
  await expect(page.getByText("Message number 70.")).toBeInViewport();
  await expect(page.getByText("Message number 20.")).toHaveCount(0);
  await expect(page.getByText(/^Your selfie has to be approved/)).toBeVisible();
  await expect(messageBox(page, "Tito")).toHaveCount(0);

  await chatLog(page, "Tito").evaluate((element) => element.scrollTo(0, 0));
  await expect(page.getByText("Message number 1.")).toBeAttached();
  await expect(page.getByText("Message number 21.")).toBeInViewport(); // didn't jump
  await expect(page.getByRole("button", { name: "Show earlier messages" })).toHaveCount(0);
});

test("reporting also blocks, and Settings can unblock", async ({ page }) => {
  const { idA, idB, matchId } = await seedMatch(
    { n: 27, name: "Pendo" },
    { n: 203, name: "Rafa" },
    64,
  );
  const db = admin();
  await db.rpc("send_message", {
    p_sender_id: idB,
    p_match_id: matchId,
    p_client_id: crypto.randomUUID(),
    p_body: "Nitumie pesa",
  });
  await signIn(page, 27);
  await page.goto(`/chats/${matchId}`);
  await page.getByRole("button", { name: "Options for Rafa" }).click();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Report Rafa" });
  await expectNoA11yViolations(page);
  await sheet.getByRole("button", { name: "Send report" }).click();
  await expect(sheet.getByText("Choose what's wrong.")).toBeVisible();
  await sheet.getByText("Scam or asking for money").click();
  await expect(sheet.getByRole("checkbox", { name: "Also block Rafa" })).toBeChecked();
  await sheet.getByRole("button", { name: "Send report" }).click();

  const sent = page.getByRole("dialog", { name: "Report sent" });
  await expect(sent.getByText("you won't see this person again")).toBeVisible();
  await page.waitForTimeout(1_500); // the "closed" signal must not take it away
  await sent.getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(/\/chats$/);
  await expect(page.getByRole("heading", { name: "No chats yet" })).toBeVisible();
  const { data: reports } = await db.from("reports").select("reason").eq("reporter_id", idA);
  expect(reports).toEqual([{ reason: "scam" }]);

  await page.goto(`/u/${idB}`);
  await expect(page.getByRole("button", { name: "Block or report Rafa" })).toHaveCount(0);
  await page.goto("/settings");
  await page.getByRole("link", { name: "Blocked people" }).click();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Unblock Rafa" }).click();
  await expect(page.getByRole("heading", { name: "No one is blocked" })).toBeVisible();
  const { data: blocks } = await db.from("blocks").select("*").eq("blocker_id", idA);
  expect(blocks).toEqual([]);
});

test("blocking from a profile, and the safety page", async ({ page }) => {
  const { idB } = await seedMatch({ n: 29, name: "Sanaa" }, { n: 204, name: "Yusuf" }, 65);
  await signIn(page, 29);
  await page.goto(`/u/${idB}`);
  await expect(page.getByRole("link", { name: "Send Yusuf a message" })).toBeVisible();
  await page.getByRole("button", { name: "Block or report Yusuf" }).click();
  await expect(page.getByRole("button", { name: "Unmatch" })).toHaveCount(0);
  await page.getByRole("button", { name: "Block", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Block Yusuf?" })
    .getByRole("button", { name: "Block", exact: true })
    .click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(/\/discover$/);

  await page.goto("/safety");
  await expect(page.getByRole("heading", { level: 1, name: "Meeting safely" })).toBeVisible();
  await expect(page.getByRole("link", { name: "1195" })).toHaveAttribute("href", "tel:1195");
  await expectNoA11yViolations(page);
});
