import { getTranslations } from "next-intl/server";
import { Clock, MapPin } from "lucide-react";

import { SealButton } from "./seal-button";

export type ProfileViewData = {
  firstName: string;
  age: number;
  isVerified: boolean;
  gender: string;
  genderSelfDescribed: string | null;
  lookingFor: string[];
  bio: string | null;
  town: string;
  county: string;
  /** Kilometres between areas; null when hidden; undefined on your own profile. */
  distanceKm?: number | null;
  photos: { url: string; pending?: boolean }[];
};

/** A member's profile as others see it: used on /u/[id] and on your own /profile. */
export async function ProfileView({ profile }: { profile: ProfileViewData }) {
  const t = await getTranslations("ProfileView");
  const basics = await getTranslations("Basics");
  const [main, ...more] = profile.photos;
  const name = t("nameAge", { name: profile.firstName, age: profile.age });
  const gender =
    profile.gender === "self_described" && profile.genderSelfDescribed
      ? profile.genderSelfDescribed
      : basics(`genders.${profile.gender as "woman"}`);

  return (
    <article className="relative flex flex-col gap-6">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-card bg-jacaranda-mist">
        {main ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links
          <img
            src={main.url}
            alt={t("photoAlt", { name: profile.firstName, n: 1 })}
            className="size-full object-cover"
          />
        ) : null}
        {/* Photo scrim: the one gradient the design allows (docs/05) */}
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-b from-[rgb(34_24_46/0)] to-[rgb(34_24_46/0.78)] px-4 pt-16 pb-4 text-[#FFFFFF]">
          <div className="flex items-center gap-1">
            <h1 className="font-display text-h1 font-bold">{name}</h1>
            {profile.isVerified ? <SealButton /> : null}
          </div>
        </div>
        {main?.pending ? <PendingBadge label={t("pending")} /> : null}
      </div>

      <dl className="flex flex-col gap-1 text-ink-muted">
        <div className="flex items-center gap-2">
          <MapPin aria-hidden="true" className="size-5 shrink-0" />
          <dt className="sr-only">{t("area")}</dt>
          <dd>
            {t("place", { town: profile.town, county: profile.county })}
            {typeof profile.distanceKm === "number"
              ? ` · ${profile.distanceKm < 2 ? t("nearby") : t("distance", { km: profile.distanceKm })}`
              : null}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">{t("gender")}</dt>
          <dd>{gender}</dd>
        </div>
      </dl>

      {profile.bio ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-h3 font-semibold">{t("about")}</h2>
          <p className="whitespace-pre-line">{profile.bio}</p>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-h3 font-semibold">{t("lookingFor")}</h2>
        <ul className="flex flex-wrap gap-2">
          {profile.lookingFor.map((l) => (
            <li
              key={l}
              className="rounded-full bg-jacaranda-mist px-4 py-2 font-semibold text-jacaranda"
            >
              {basics(`lookingForOptions.${l as "relationship"}`)}
            </li>
          ))}
        </ul>
      </section>

      {more.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3">
          {more.map((photo, i) => (
            <li
              key={photo.url}
              className="relative aspect-[3/4] overflow-hidden rounded-card bg-jacaranda-mist"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links */}
              <img
                src={photo.url}
                alt={t("photoAlt", { name: profile.firstName, n: i + 2 })}
                className="size-full object-cover"
              />
              {photo.pending ? <PendingBadge label={t("pending")} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function PendingBadge({ label }: { label: string }) {
  return (
    <span className="absolute top-3 left-3 flex items-center gap-1 rounded-full bg-marigold px-3 py-1 text-small font-semibold text-on-marigold">
      <Clock aria-hidden="true" className="size-4" />
      {label}
    </span>
  );
}
