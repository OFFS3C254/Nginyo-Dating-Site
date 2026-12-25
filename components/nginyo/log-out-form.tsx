"use client";

import type { ReactNode } from "react";

import { logOut } from "@/lib/auth/actions";
import { stopPushHere } from "./push";

/** Logs out, and first stops this phone's notifications: phones are often shared. */
export function LogOutForm({ children }: { children: ReactNode }) {
  return (
    <form
      action={async () => {
        // Nothing here may get in the way of logging out.
        await Promise.race([
          stopPushHere().catch(() => null),
          new Promise((resolve) => setTimeout(resolve, 1500)),
        ]);
        await logOut();
      }}
    >
      {children}
    </form>
  );
}
