import { cn } from "@/lib/utils";

/** Acacia circle with a white tick (docs/05). Reserved for verified members. */
export function VerifiedSeal({ label, className }: { label: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
      className={cn("size-6 shrink-0", className)}
    >
      <circle cx="12" cy="12" r="11" fill="var(--acacia)" />
      <path
        d="M7 12.5l3.2 3.2L17 9"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
