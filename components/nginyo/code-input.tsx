"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * What was just typed into a box. Typing over a filled box gives two
 * characters (old and new), so the new one is kept; anything longer is a
 * pasted or autofilled code and is kept whole.
 */
export function typedText(value: string, previous: string): string {
  if (previous && value.length === 2) {
    return value[0] === previous ? value[1] : value[0];
  }
  return value;
}

/**
 * Six boxes for the staff authenticator code (docs/05): typing moves to the
 * next box, paste or autofill fills them all, Backspace goes back. The joined
 * code is sent as one "code" field.
 */
export function CodeInput({ invalid, describedBy }: { invalid?: boolean; describedBy?: string }) {
  const t = useTranslations("CodeInput");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  function fillFrom(index: number, text: string) {
    const incoming = text
      .replace(/\D/g, "")
      .slice(0, 6 - index)
      .split("");
    if (incoming.length === 0) return;
    setDigits((current) => {
      const next = [...current];
      incoming.forEach((d, i) => (next[index + i] = d));
      return next;
    });
    boxes.current[Math.min(index + incoming.length, 5)]?.focus();
  }

  return (
    <div className="flex gap-2" role="group" aria-describedby={describedBy}>
      <input type="hidden" name="code" value={digits.join("")} />
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          value={digit}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          aria-label={t("digit", { n: i + 1 })}
          aria-invalid={invalid || undefined}
          autoFocus={i === 0}
          className="h-[52px] w-11 min-w-0 rounded-control bg-jacaranda-mist text-center font-display text-[22px] font-semibold text-ink focus:border-2 focus:border-jacaranda focus:bg-surface aria-invalid:border-2 aria-invalid:border-flame aria-invalid:bg-surface"
          onChange={(e) => {
            const value = e.currentTarget.value;
            if (value === "") {
              setDigits((current) => current.map((d, j) => (j === i ? "" : d)));
            } else {
              fillFrom(i, typedText(value, digit));
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            fillFrom(i, e.clipboardData.getData("text"));
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digit && i > 0) {
              e.preventDefault();
              setDigits((current) => current.map((d, j) => (j === i - 1 ? "" : d)));
              boxes.current[i - 1]?.focus();
            } else if (e.key === "ArrowLeft" && i > 0) {
              boxes.current[i - 1]?.focus();
            } else if (e.key === "ArrowRight" && i < 5) {
              boxes.current[i + 1]?.focus();
            }
          }}
        />
      ))}
    </div>
  );
}
