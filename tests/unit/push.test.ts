import { describe, expect, it } from "vitest";

import { isPushEndpoint } from "@/lib/push/endpoint";
import { readPush } from "@/lib/push/worker";

describe("push addresses", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-am3p.notify.windows.com/w/?token=abc",
  ])("allows %s", (url) => expect(isPushEndpoint(url)).toBe(true));

  it.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com:8443/abc",
    "https://user@fcm.googleapis.com/abc",
    "https://fcm.googleapis.com.evil.example/abc",
    "https://evilpush.apple.com/abc",
    "https://127.0.0.1/abc",
    "https://localhost/abc",
    "not a url",
  ])("refuses %s", (url) => expect(isPushEndpoint(url)).toBe(false));
});

describe("what the service worker shows", () => {
  const push = { title: "Nginyo", body: "You have a new message", url: "/chats/1", tag: "chat-1" };

  it("reads a notification", () => {
    expect(readPush(JSON.stringify(push))).toEqual(push);
  });

  it.each(["//evil.example", "/\\evil.example", "https://evil.example", "chats"])(
    "never opens %s",
    (url) => expect(readPush(JSON.stringify({ ...push, url }))?.url).toBe("/chats"),
  );

  it("ignores anything else", () => {
    expect(readPush(undefined)).toBeNull();
    expect(readPush("hello")).toBeNull();
    expect(readPush("null")).toBeNull();
    expect(readPush("{}")).toBeNull();
  });
});
