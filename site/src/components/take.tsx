"use client";
import Link from "next/link";
import { addressIn, pathOf } from "@/lib/language";
import { useText } from "./text";

/** Starts a place's tour, in the visitor's own language. */
export function TakeTour({ place }: { place: string }) {
  const { t, language } = useText();
  return <Link href={addressIn(language, `${pathOf(place)}?tour=1`)} className="flex min-h-14 items-center justify-center gap-2.5 rounded-lg bg-[#f3c56b] px-6 py-2 text-center text-xl font-semibold text-black hover:brightness-105 max-sm:col-span-2">{t("tour.take")}<span aria-hidden className="rtl:-scale-x-100">→</span></Link>;
}

/** The way to every badge a visitor has. */
export function PassportLink() {
  const { t, language } = useText();
  return <Link href={addressIn(language, "/passport")} className="flex min-h-14 items-center justify-center rounded-lg bg-[#0b5cad] px-5 font-semibold text-white hover:brightness-110 max-sm:col-span-2">{t("passport.see")}</Link>;
}

/** Four of the pets side by side, 972 by 300. */
export const Pets = ({ className }: { className: string }) => /* eslint-disable-next-line @next/next/no-img-element */ <img src="/drive/pets/together.webp" alt="" width={972} height={300} loading="lazy" className={className} />;
/** The same way, large and with the pets on it, for those who built something. */
export function PetBanner({ place, user }: { place?: string; user?: string }) {
  const { t, language } = useText(), q = new URLSearchParams({ ...(user && { user }), ...(place && { place: pathOf(place).slice(1) }) });
  return (
    <Link href={`${addressIn(language, "/pets")}${q.size ? `?${q}` : ""}`} prefetch={false} className="flex items-end justify-between gap-x-5 overflow-hidden rounded-xl bg-[#cfe0ea] ps-5 text-black hover:brightness-105 max-sm:flex-col max-sm:items-stretch">
      <span className="flex items-center gap-2.5 self-center py-4 text-xl leading-snug font-semibold max-sm:self-start max-sm:pe-5 max-sm:pb-0">{t("pets.title")}<span aria-hidden className="rtl:-scale-x-100">→</span></span>
      <Pets className="h-auto w-[min(52%,19rem)] shrink-0 self-end pe-4 pt-3 max-sm:w-[min(80%,19rem)]" />
    </Link>
  );
}

/** The way to choose a pet for a city. With `user`, the page shows right away what they built. */
export function PetLink({ place, user, className }: { place: string; user?: string; className: string }) {
  const { t, language } = useText();
  return <Link href={`${addressIn(language, "/pets")}?${new URLSearchParams({ ...(user && { user }), place: pathOf(place).slice(1) })}`} prefetch={false} className={className}>{t("pets")}</Link>;
}
