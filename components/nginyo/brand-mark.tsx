import { cn } from "@/lib/utils";

/** Five-petal jacaranda blossom. Decorative only. */
export function Blossom({
  className,
  petal,
  centre,
}: {
  className?: string;
  petal: string;
  centre: string;
}) {
  return (
    <svg
      viewBox="-30 -30 60 60"
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0", className)}
    >
      <g fill={petal}>
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse key={deg} cx="0" cy="-14" rx="8" ry="14" transform={`rotate(${deg})`} />
        ))}
      </g>
      <circle r="5" fill={centre} />
    </svg>
  );
}
