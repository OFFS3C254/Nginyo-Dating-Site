"use client";

import { startTransition, useActionState } from "react";
import { useTranslations } from "next-intl";

import { FieldError, FieldHint, FormAlert, inputClass } from "@/components/nginyo/form";
import { Button } from "@/components/ui/button";
import { startPayment, type PayResult } from "./actions";
import { useReady } from "@/lib/use-ready";

export type PlanChoice = {
  id: string;
  name: string;
  price: number;
  priceText: string;
  perDayText: string;
  bestRate: boolean;
};

/** Choose a plan, confirm the M-Pesa number, pay (docs/04). */
export function PayForm({ plans, chosen }: { plans: PlanChoice[]; chosen?: string }) {
  const t = useTranslations("Premium");
  const ready = useReady();
  const [state, action, pending] = useActionState<PayResult, FormData>(startPayment, {});

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        // Submitted by hand so the fields keep their values after an error.
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-6"
    >
      <FormAlert>{state.formError}</FormAlert>
      <fieldset
        className="flex flex-col gap-3"
        aria-describedby={state.planError ? "plan-error" : undefined}
      >
        <legend className="mb-3 font-semibold">{t("choose")}</legend>
        {plans.map((plan) => (
          <label
            key={plan.id}
            className="flex cursor-pointer items-center gap-3 rounded-control border-2 border-line bg-surface p-4 has-checked:border-jacaranda has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-jacaranda"
          >
            <input
              type="radio"
              name="plan"
              value={`${plan.id}:${plan.price}`}
              defaultChecked={plan.id === chosen}
              className="size-5 shrink-0 accent-jacaranda"
            />
            <span className="flex flex-1 flex-col">
              <span className="font-semibold">{plan.name}</span>
              <span className="text-small text-ink-muted">{plan.perDayText}</span>
              {plan.bestRate ? (
                <span className="text-small font-semibold text-jacaranda">{t("bestRate")}</span>
              ) : null}
            </span>
            <span className="font-display text-h3 font-bold">{plan.priceText}</span>
          </label>
        ))}
        <FieldError id="plan-error">{state.planError}</FieldError>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="phone" className="font-semibold">
          {t("phone")}
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          aria-invalid={state.phoneError ? true : undefined}
          aria-describedby={state.phoneError ? "phone-hint phone-error" : "phone-hint"}
          className={inputClass}
        />
        <FieldHint id="phone-hint">{t("phoneHint")}</FieldHint>
        <FieldError id="phone-error">{state.phoneError}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Button type="submit" disabled={!ready} loading={pending}>
          {t("pay")}
        </Button>
        <p className="text-small text-ink-muted">{t("noRenewal")}</p>
      </div>
    </form>
  );
}
