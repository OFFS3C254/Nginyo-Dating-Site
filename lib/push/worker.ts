/** What the service worker shows for a push message; checked, as it comes from outside. */
export type PushContent = { title: string; body: string; url: string; tag: string };

export function readPush(text: string | undefined): PushContent | null {
  try {
    const data = JSON.parse(text ?? "") as Partial<PushContent>;
    if (typeof data.title !== "string" || typeof data.body !== "string") return null;
    // Only our own pages: "/chats/…", never "//elsewhere"
    const url = typeof data.url === "string" && /^\/(?![/\\])/.test(data.url) ? data.url : "/chats";
    return {
      title: data.title,
      body: data.body,
      url,
      tag: typeof data.tag === "string" ? data.tag : "nginyo",
    };
  } catch {
    return null;
  }
}
