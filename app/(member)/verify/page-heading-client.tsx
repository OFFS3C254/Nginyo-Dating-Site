/** PageHeading for client components (same markup as AppShell's). */
export function PageHeadingClient({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-display text-h1 font-bold">{title}</h1>
      {intro ? <p className="text-ink-muted">{intro}</p> : null}
    </div>
  );
}
