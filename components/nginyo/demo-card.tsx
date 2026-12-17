import { getTranslations } from "next-intl/server";
import { Heart, X } from "lucide-react";

import { VerifiedSeal } from "./verified-seal";

/**
 * A picture of the real Discover screen for the landing page. Not
 * interactive. The silhouette stands in for a member's own photo
 * (docs/05: real app screens, never stock photos of couples).
 */
export async function DemoCard() {
  const t = await getTranslations("DemoCard");

  return (
    <figure
      aria-label={t("label")}
      className="mx-auto w-full max-w-[360px] rounded-card border border-line bg-paper p-4"
    >
      <div className="relative aspect-[328/400] overflow-hidden rounded-card bg-jacaranda-mist shadow-card">
        <svg
          viewBox="0 0 328 400"
          aria-hidden="true"
          className="absolute inset-0 size-full"
          preserveAspectRatio="xMidYMax slice"
        >
          <g fill="var(--jacaranda)" opacity="0.3">
            <circle cx="164" cy="160" r="66" />
            <path d="M44 400c8-98 56-142 120-142s112 44 120 142z" />
          </g>
        </svg>
        <div aria-hidden="true" className="absolute inset-x-4 top-3 flex gap-1">
          <span className="h-[3px] flex-1 rounded-full bg-[#FFFFFF]" />
          <span className="h-[3px] flex-1 rounded-full bg-[#FFFFFF]/50" />
          <span className="h-[3px] flex-1 rounded-full bg-[#FFFFFF]/50" />
        </div>
        {/* Photo scrim: the one gradient the design allows (docs/05) */}
        <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-b from-[rgb(34_24_46/0)] to-[rgb(34_24_46/0.78)] px-5 pt-12 pb-5 text-[#FFFFFF]">
          <span className="flex items-center gap-2">
            <span className="font-display text-h1 font-bold">{t("name")}</span>
            <VerifiedSeal label={t("verified")} />
          </span>
          <span className="block text-small">{t("place")}</span>
        </figcaption>
      </div>
      <div aria-hidden="true" className="flex justify-center gap-10 pt-5 pb-1">
        <span className="flex size-16 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <X className="size-[26px]" strokeWidth={2.25} />
        </span>
        <span className="flex size-16 items-center justify-center rounded-full bg-flame text-[#FFFFFF]">
          <Heart className="size-7" fill="currentColor" strokeWidth={0} />
        </span>
      </div>
    </figure>
  );
}
