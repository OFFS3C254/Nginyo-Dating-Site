"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Chip, ChipGroup, FieldError, FieldHint, inputClass } from "@/components/nginyo/form";
import { GENDERS, LOOKING_FOR, SHOW_ME } from "@/lib/validation/onboarding";

export type County = { code: number; name: string; towns: { id: string; name: string }[] };

export type ChoiceDefaults = {
  gender: string;
  genderSelfDescribed: string;
  showMe: string[];
  lookingFor: string[];
  townId: string;
  countyCode: number | null;
} | null;

/**
 * Gender, who to see, what they're looking for, and area: shared by the
 * onboarding basics and the edit-profile form.
 */
export function ProfileChoiceFields({
  counties,
  defaults,
  errors,
}: {
  counties: County[];
  defaults: ChoiceDefaults;
  errors: Partial<Record<string, string>>;
}) {
  const t = useTranslations("Basics");
  const [gender, setGender] = useState(defaults?.gender ?? "");
  const [countyCode, setCountyCode] = useState<string>(
    defaults?.countyCode ? String(defaults.countyCode) : "",
  );
  const towns = counties.find((c) => String(c.code) === countyCode)?.towns ?? [];
  const describe = (id: string, hint: boolean, error?: string) =>
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <>
      <div
        // Picks up a choice made before the page finished loading
        ref={(el) => {
          const chosen = el?.querySelector<HTMLInputElement>("input:checked")?.value;
          if (chosen && chosen !== gender) setGender(chosen);
        }}
      >
        <ChipGroup id="gender" legend={t("gender")} error={errors.gender}>
          {GENDERS.map((g) => (
            <Chip
              key={g}
              type="radio"
              name="gender"
              value={g}
              label={t(`genders.${g}`)}
              defaultChecked={defaults?.gender === g}
              onChange={(checked) => checked && setGender(g)}
            />
          ))}
        </ChipGroup>
      </div>

      {gender === "self_described" ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="genderSelfDescribed" className="font-semibold">
            {t("genderSelfDescribed")}
          </label>
          <input
            id="genderSelfDescribed"
            name="genderSelfDescribed"
            maxLength={30}
            defaultValue={defaults?.genderSelfDescribed}
            aria-invalid={errors.genderSelfDescribed ? true : undefined}
            aria-describedby={describe("genderSelfDescribed", false, errors.genderSelfDescribed)}
            className={inputClass}
          />
          <FieldError id="genderSelfDescribed-error">{errors.genderSelfDescribed}</FieldError>
        </div>
      ) : null}

      <ChipGroup id="showMe" legend={t("showMe")} hint={t("showMeHint")} error={errors.showMe}>
        {SHOW_ME.map((g) => (
          <Chip
            key={g}
            type="checkbox"
            name="showMe"
            value={g}
            label={t(`showMeOptions.${g}`)}
            defaultChecked={defaults?.showMe.includes(g)}
          />
        ))}
      </ChipGroup>

      <ChipGroup
        id="lookingFor"
        legend={t("lookingFor")}
        hint={t("lookingForHint")}
        error={errors.lookingFor}
      >
        {LOOKING_FOR.map((l) => (
          <Chip
            key={l}
            type="checkbox"
            name="lookingFor"
            value={l}
            label={t(`lookingForOptions.${l}`)}
            defaultChecked={defaults?.lookingFor.includes(l)}
          />
        ))}
      </ChipGroup>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="county" className="font-semibold">
            {t("county")}
          </label>
          <select
            id="county"
            ref={(el) => {
              if (el && el.value !== countyCode) setCountyCode(el.value);
            }}
            defaultValue={countyCode}
            onChange={(e) => setCountyCode(e.currentTarget.value)}
            aria-invalid={errors.town ? true : undefined}
            className={inputClass}
          >
            <option value="" disabled>
              {t("countyPlaceholder")}
            </option>
            {counties.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="townId" className="font-semibold">
            {t("town")}
          </label>
          <select
            key={countyCode}
            id="townId"
            name="townId"
            defaultValue={towns.some((tw) => tw.id === defaults?.townId) ? defaults?.townId : ""}
            disabled={!countyCode}
            aria-invalid={errors.town ? true : undefined}
            aria-describedby={describe("town", true, errors.town)}
            className={inputClass}
          >
            <option value="" disabled>
              {t("townPlaceholder")}
            </option>
            {towns.map((tw) => (
              <option key={tw.id} value={tw.id}>
                {tw.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <FieldHint id="town-hint">{t("townHint")}</FieldHint>
          <FieldError id="town-error">{errors.town}</FieldError>
        </div>
      </div>
    </>
  );
}
