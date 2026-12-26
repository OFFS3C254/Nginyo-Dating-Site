"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Smartphone } from "lucide-react";

import { checkPayment } from "../../actions";

/** M-Pesa's prompt is on the phone for about this long. */
const PROMPT_SECONDS = 120;

/** Counts down while the member types their PIN, and asks the server for news. */
export function Waiting({ paymentId, startedAt }: { paymentId: string; startedAt: string }) {
  const t = useTranslations("Payment");
  const router = useRouter();
  const [left, setLeft] = useState(PROMPT_SECONDS);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.parse(startedAt);
    const tick = setInterval(
      () => setLeft(Math.max(0, PROMPT_SECONDS - Math.round((Date.now() - started) / 1000))),
      1000,
    );
    const poll = async () => {
      const { done } = await checkPayment(paymentId).catch(() => ({ done: false }));
      if (stopped) return;
      if (done) router.refresh();
      else timer = setTimeout(poll, Date.now() - started > 5 * 60_000 ? 30_000 : 3_000);
    };
    timer = setTimeout(poll, 1_500);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [paymentId, startedAt, router]);

  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div className="flex flex-col gap-4">
      <Smartphone aria-hidden="true" className="size-12 text-jacaranda" strokeWidth={1.5} />
      <h1 className="font-display text-h1 font-bold">{t("waitingTitle")}</h1>
      <p>{t("waitingBody")}</p>
      {left > 0 ? (
        <p role="timer" aria-live="off" className="font-display text-h1 font-bold tabular-nums">
          {clock}
        </p>
      ) : null}
      <p role="status" className="text-ink-muted">
        {left > 0 ? null : t("slow")}
      </p>
    </div>
  );
}
