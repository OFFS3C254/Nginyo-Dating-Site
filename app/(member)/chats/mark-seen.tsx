"use client";

import { useEffect } from "react";

import { markMatchesSeen } from "@/lib/matches/actions";

/** Clears the "new" marks once the list has really been on screen, not when it is prefetched. */
export function MarkSeen() {
  useEffect(() => {
    void markMatchesSeen().catch(() => {});
  }, []);
  return null;
}
