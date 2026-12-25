import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

/** Input look from docs/05: jacaranda-mist fill, 48 px tall, 12 px corners. */
export const inputClass =
  "h-12 w-full min-w-0 rounded-control bg-jacaranda-mist px-3.5 text-body text-ink placeholder:text-ink-muted aria-invalid:border-2 aria-invalid:border-flame aria-invalid:bg-surface disabled:opacity-60";

/** Error text: always an icon and words, never colour alone (docs/05). */
export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="flex items-start gap-2 text-small text-flame">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-[18px] shrink-0" strokeWidth={2} />
      <span>{children}</span>
    </p>
  );
}

export function FieldHint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-small text-ink-muted">
      {children}
    </p>
  );
}

/** A form-level message, announced to screen readers. */
export function FormAlert({ children }: { children?: ReactNode }) {
  return (
    <div role="alert" aria-live="assertive">
      {children ? (
        <p className="flex items-start gap-2 rounded-control border-2 border-flame bg-surface p-3 text-flame">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2} />
          <span>{children}</span>
        </p>
      ) : null}
    </div>
  );
}

/** Polite status line (for "Photo added." and similar). */
export function FormStatus({ children }: { children?: ReactNode }) {
  return (
    <p role="status" className={cn("text-small text-ink-muted", !children && "sr-only")}>
      {children}
    </p>
  );
}

type ChoiceProps = {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  label: string;
  defaultChecked?: boolean;
  describedBy?: string;
  onChange?: (checked: boolean) => void;
};

/** A chip from docs/05: fully round; selected is jacaranda-mist with jacaranda text. */
export function Chip({
  type,
  name,
  value,
  label,
  defaultChecked,
  describedBy,
  onChange,
}: ChoiceProps) {
  return (
    <label className="relative inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-surface px-4 has-checked:border-transparent has-checked:bg-jacaranda-mist has-checked:font-semibold has-checked:text-jacaranda has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-jacaranda">
      <input
        type={type}
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        aria-describedby={describedBy}
        onChange={onChange ? (e) => onChange(e.currentTarget.checked) : undefined}
        className="peer sr-only"
      />
      {label}
    </label>
  );
}

/** A group of chips with a legend, hint and error. */
export function ChipGroup({
  legend,
  hint,
  error,
  id,
  children,
}: {
  legend: string;
  hint?: string;
  error?: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <fieldset
      className="flex flex-col gap-2"
      aria-describedby={
        [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined
      }
    >
      <legend className="mb-2 font-semibold">{legend}</legend>
      {hint ? <FieldHint id={`${id}-hint`}>{hint}</FieldHint> : null}
      <div className="flex flex-wrap gap-2">{children}</div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}
