"use client";

import { useEffect, useEffectEvent } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

/**
 * Live signals for the signed-in member, on their own private channel. They
 * say that something changed in a chat, never what: the page then reads it
 * through row-level security. "online" means the connection is (back) up, so
 * anything missed should be fetched.
 */
export type LiveSignal =
  { type: "message" | "read" | "closed"; matchId: string } | { type: "online" };
type Listener = (signal: LiveSignal) => void;

// One connection shared by everything on the page
const listeners = new Set<Listener>();
let channel: RealtimeChannel | null = null;
let channelFor: string | null = null;
let closing: ReturnType<typeof setTimeout> | undefined;
let polling: ReturnType<typeof setInterval> | undefined;

/** While the live connection is down, look for news this often instead. */
const POLL_MS = 20_000;
const isLive = () => channel?.state === "joined";

const tell = (signal: LiveSignal) => listeners.forEach((listener) => listener(signal));

function close() {
  clearInterval(polling);
  if (channel) void createSupabaseBrowserClient().removeChannel(channel);
  channel = null;
  channelFor = null;
}

function open(memberId: string) {
  clearTimeout(closing);
  if (channelFor === memberId) return;
  close();
  const supabase = createSupabaseBrowserClient();
  const topic = supabase.channel(`member:${memberId}`, { config: { private: true } });
  for (const type of ["message", "read", "closed"] as const) {
    topic.on("broadcast", { event: type }, ({ payload }) => {
      const matchId = (payload as { match_id?: unknown } | undefined)?.match_id;
      if (typeof matchId === "string") tell({ type, matchId });
    });
  }
  channel = topic;
  channelFor = memberId;
  polling = setInterval(() => {
    if (!isLive() && document.visibilityState === "visible") tell({ type: "online" });
  }, POLL_MS);
  void supabase.realtime.setAuth().then(() => {
    if (channel !== topic) return; // closed meanwhile
    topic.subscribe((status) => {
      if (status === "SUBSCRIBED") tell({ type: "online" });
    });
  });
}

/** Calls `onSignal` for live changes while the component is on screen. */
export function useLiveSignals(memberId: string, onSignal: Listener) {
  const listener = useEffectEvent(onSignal);

  useEffect(() => {
    const own: Listener = (signal) => listener(signal);
    listeners.add(own);
    open(memberId);
    // Already connected: "online" won't come again, and the page may have been
    // hidden for a while (Next.js keeps earlier pages).
    if (isLive()) own({ type: "online" });
    // Phones cut connections in the background: catch up on return.
    const onVisible = () => {
      if (document.visibilityState === "visible") own({ type: "online" });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      listeners.delete(own);
      document.removeEventListener("visibilitychange", onVisible);
      // Kept for a moment, so moving between pages doesn't reconnect
      clearTimeout(closing);
      closing = setTimeout(() => {
        if (listeners.size === 0) close();
      }, 2000);
    };
  }, [memberId]);
}
