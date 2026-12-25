import type { ReactNode } from "react";

import { Blossom } from "./brand-mark";

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  /** One button (docs/05, empty states). */
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Blossom className="size-16" petal="var(--jacaranda-mist)" centre="var(--jacaranda)" />
      <h2 className="font-display text-h2 font-semibold">{title}</h2>
      <p className="max-w-[32ch] text-ink-muted">{body}</p>
      {action}
    </div>
  );
}
