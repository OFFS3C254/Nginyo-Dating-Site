"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Ban, Flag, HeartOff, MoreVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import { blockMember, reportMember, unmatch, type SafetyResult } from "@/lib/safety/actions";
import { REPORT_REASONS } from "@/lib/safety/reasons";
import { Chip, ChipGroup, FormAlert } from "./form";
import { Sheet } from "./sheet";

type Done = "blocked" | "reported" | "reportedAndBlocked";
type Step = "menu" | "unmatch" | "block" | "report" | Done;

/**
 * Unmatch, block and report (docs/04): one tap away in every chat, and block
 * and report on every profile. Each says what it does before doing it.
 */
export function SafetyMenu({
  memberId,
  name,
  matchId,
  leaveTo,
  variant,
}: {
  memberId: string;
  name: string;
  /** Only in a chat: adds "Unmatch". */
  matchId?: string;
  /** Where to go once this person is out of reach. */
  leaveTo: "/chats" | "/discover" | "/settings/past-matches";
  variant: "icon" | "button";
}) {
  const t = useTranslations("SafetyMenu");
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<string>();
  const [reasonError, setReasonError] = useState<string>();
  const [pending, start] = useTransition();

  const go = (next: Step | null) => {
    setError(undefined);
    setReasonError(undefined);
    setStep(next);
  };
  const close = () => {
    const gone = step === "blocked" || step === "reportedAndBlocked";
    go(null);
    if (gone) router.replace(leaveTo);
    if (gone || step === "reported") router.refresh(); // when already on that page
  };

  function run(action: () => Promise<SafetyResult>, onDone: () => void) {
    setError(undefined);
    start(async () => {
      const result = await action().catch((): SafetyResult => ({ status: "failed" }));
      if (result.status === "done") onDone();
      else setError(t(result.status === "limit" ? "errors.limit" : "errors.failed"));
    });
  }

  function report(form: FormData) {
    const reason = REPORT_REASONS.find((r) => r === form.get("reason"));
    if (!reason) return setReasonError(t("errors.reason"));
    setReasonError(undefined);
    const block = form.get("block") === "on";
    const details = String(form.get("details") ?? "");
    run(
      () => reportMember({ memberId, reason, details, block }),
      () => setStep(block ? "reportedAndBlocked" : "reported"),
    );
  }

  const title: Record<Step, string> = {
    menu: t("menuTitle", { name }),
    unmatch: t("unmatchTitle", { name }),
    block: t("blockTitle", { name }),
    report: t("reportTitle", { name }),
    blocked: t("blockedTitle", { name }),
    reported: t("reportedTitle"),
    reportedAndBlocked: t("reportedTitle"),
  };
  const choices = [
    ...(matchId ? [{ key: "unmatch", Icon: HeartOff } as const] : []),
    { key: "block", Icon: Ban } as const,
    { key: "report", Icon: Flag } as const,
  ];

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => go("menu")}
          aria-haspopup="dialog"
          aria-label={t("open", { name })}
          className="grid size-11 shrink-0 place-items-center rounded-control text-ink hover:bg-jacaranda-mist"
        >
          <MoreVertical aria-hidden="true" className="size-6" strokeWidth={1.75} />
        </button>
      ) : (
        <Button variant="ghost" onClick={() => go("menu")} aria-haspopup="dialog">
          {t("openLong", { name })}
        </Button>
      )}

      {step ? (
        <Sheet title={title[step]} onClose={close}>
          <FormAlert>{error}</FormAlert>

          {step === "menu" ? (
            <ul className="flex flex-col gap-1">
              {choices.map(({ key, Icon }) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => go(key)}
                    className="flex min-h-12 w-full items-center gap-3 rounded-control px-2 text-left font-semibold hover:bg-jacaranda-mist"
                  >
                    <Icon aria-hidden="true" className="size-6" strokeWidth={1.75} />
                    {t(key)}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {step === "unmatch" || step === "block" ? (
            <>
              <p>{t(`${step}Body`)}</p>
              <Button
                loading={pending}
                onClick={() =>
                  step === "block"
                    ? run(
                        () => blockMember(memberId),
                        () => setStep("blocked"),
                      )
                    : run(
                        () => unmatch(matchId!),
                        () => {
                          go(null);
                          router.replace(leaveTo);
                        },
                      )
                }
              >
                {t(step)}
              </Button>
              <Button variant="secondary" onClick={() => go(null)}>
                {t("cancel")}
              </Button>
            </>
          ) : null}

          {step === "report" ? (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                report(new FormData(e.currentTarget));
              }}
              className="flex flex-col gap-6"
            >
              <ChipGroup
                id="reportReason"
                legend={t("reason")}
                hint={t("reasonHint")}
                error={reasonError}
              >
                {REPORT_REASONS.map((r) => (
                  <Chip key={r} type="radio" name="reason" value={r} label={t(`reasons.${r}`)} />
                ))}
              </ChipGroup>
              <div className="flex flex-col gap-2">
                <label htmlFor="reportDetails" className="font-semibold">
                  {t("details")}
                </label>
                <textarea
                  id="reportDetails"
                  name="details"
                  maxLength={1000}
                  rows={3}
                  className="w-full rounded-control bg-jacaranda-mist px-3.5 py-3 text-body text-ink"
                />
              </div>
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  name="block"
                  defaultChecked
                  className="size-6 shrink-0 accent-jacaranda"
                />
                {t("alsoBlock", { name })}
              </label>
              <Button type="submit" loading={pending}>
                {t("sendReport")}
              </Button>
            </form>
          ) : null}

          {step === "blocked" || step === "reported" || step === "reportedAndBlocked" ? (
            <>
              <p role="status">{t(`${step}Body`)}</p>
              <Button onClick={close}>{t("done")}</Button>
            </>
          ) : null}
        </Sheet>
      ) : null}
    </>
  );
}
