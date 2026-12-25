"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { SlidersHorizontal } from "lucide-react";

import { Chip, ChipGroup, FieldError, FormAlert, inputClass } from "@/components/nginyo/form";
import { Sheet } from "@/components/nginyo/sheet";
import { Button } from "@/components/ui/button";
import {
  DISTANCES_KM,
  MAX_AGE,
  MAX_AGE_CHOICES,
  MIN_AGE_CHOICES,
  type FiltersData,
} from "@/lib/validation/filters";
import { LOOKING_FOR, SHOW_ME } from "@/lib/validation/onboarding";
import { saveFilters, type FiltersResult } from "./actions";

/** Opens the filters: an icon in the header, or a full button when the deck is empty. */
export function FiltersButton({
  filters,
  variant,
}: {
  filters: FiltersData;
  variant: "icon" | "button";
}) {
  const t = useTranslations("Filters");
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={t("title")}
          className="grid size-11 place-items-center rounded-control text-ink hover:bg-jacaranda-mist"
        >
          <SlidersHorizontal aria-hidden="true" className="size-6" strokeWidth={1.75} />
        </button>
      ) : (
        <Button onClick={() => setOpen(true)} aria-haspopup="dialog">
          {t("change")}
        </Button>
      )}
      {open ? (
        <Sheet title={t("title")} onClose={() => setOpen(false)}>
          <FiltersForm filters={filters} onSaved={() => setOpen(false)} />
        </Sheet>
      ) : null}
    </>
  );
}

function FiltersForm({ filters, onSaved }: { filters: FiltersData; onSaved: () => void }) {
  const t = useTranslations("Filters");
  const basics = useTranslations("Basics");
  const [state, action, pending] = useActionState<FiltersResult, FormData>(async (prev, form) => {
    const result = await saveFilters(prev, form).catch(() => ({
      formError: t("errors.unavailable"),
    }));
    if ("saved" in result && result.saved) onSaved();
    return result;
  }, {});
  const { values, ownCounty, otherCounties, premium } = filters;
  const errors = state.fieldErrors ?? {};
  const ageError = {
    "aria-invalid": errors.age ? true : undefined,
    "aria-describedby": errors.age ? "age-error" : undefined,
  };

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

      <ChipGroup id="filterShowMe" legend={basics("showMe")} error={errors.showMe}>
        {SHOW_ME.map((g) => (
          <Chip
            key={g}
            type="checkbox"
            name="showMe"
            value={g}
            label={basics(`showMeOptions.${g}`)}
            defaultChecked={values.showMe.includes(g)}
          />
        ))}
      </ChipGroup>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">{t("age")}</legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="minAge" className="text-small text-ink-muted">
              {t("from")}
            </label>
            <select
              id="minAge"
              name="minAge"
              defaultValue={values.minAge}
              className={inputClass}
              {...ageError}
            >
              {MIN_AGE_CHOICES.map((age) => (
                <option key={age} value={age}>
                  {age}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="maxAge" className="text-small text-ink-muted">
              {t("to")}
            </label>
            <select
              id="maxAge"
              name="maxAge"
              defaultValue={values.maxAge}
              className={inputClass}
              {...ageError}
            >
              {MAX_AGE_CHOICES.map((age) => (
                <option key={age} value={age}>
                  {age === MAX_AGE ? t("oldest") : age}
                </option>
              ))}
            </select>
          </div>
        </div>
        <FieldError id="age-error">{errors.age}</FieldError>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="filterCounty" className="font-semibold">
          {t("county")}
        </label>
        <select id="filterCounty" name="county" defaultValue={values.county} className={inputClass}>
          <option value="mine">{t("mine", { county: ownCounty })}</option>
          {otherCounties.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
          <option value="all">{t("all")}</option>
        </select>
      </div>

      <ChipGroup id="filterVerified" legend={t("verification")}>
        <Chip
          type="checkbox"
          name="verifiedOnly"
          value="on"
          label={t("verifiedOnly")}
          defaultChecked={values.verifiedOnly}
        />
      </ChipGroup>

      {premium ? (
        <>
          <div className="flex flex-col gap-2">
            <label htmlFor="maxDistanceKm" className="font-semibold">
              {t("distance")}
            </label>
            <select
              id="maxDistanceKm"
              name="maxDistanceKm"
              defaultValue={values.maxDistanceKm ?? ""}
              className={inputClass}
            >
              <option value="">{t("anyDistance")}</option>
              {DISTANCES_KM.map((km) => (
                <option key={km} value={km}>
                  {t("within", { km })}
                </option>
              ))}
            </select>
          </div>
          <ChipGroup id="filterLookingFor" legend={t("lookingFor")} hint={t("lookingForHint")}>
            {LOOKING_FOR.map((value) => (
              <Chip
                key={value}
                type="checkbox"
                name="lookingFor"
                value={value}
                label={basics(`lookingForOptions.${value}`)}
                defaultChecked={values.lookingFor.includes(value)}
              />
            ))}
          </ChipGroup>
          <ChipGroup id="filterActive" legend={t("activity")}>
            <Chip
              type="checkbox"
              name="activeRecently"
              value="on"
              label={t("activeRecently")}
              defaultChecked={values.activeRecently}
            />
          </ChipGroup>
        </>
      ) : (
        <p className="rounded-control border border-line p-3">
          {t("premiumOnly")}{" "}
          <Link href="/premium" className="font-semibold text-jacaranda underline">
            {t("seePremium")}
          </Link>
        </p>
      )}

      <p className="text-small text-ink-muted">{t("bothWays")}</p>

      <Button type="submit" loading={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
