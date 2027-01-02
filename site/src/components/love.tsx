"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Listed } from "@/lib/brand";
import { addressIn, localeOf, pathOf } from "@/lib/language";
import { firstToday, givenTo, LOVE, type Love, type Loved, remember, type Sent, shownOf } from "@/lib/love";
import { Face, useMakers } from "./makers";
import { useText } from "./text";

const store = () => localStorage;
const tell = (sent: Sent) => fetch("/api/love", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent), keepalive: true }).then((r) => r.ok, () => false);

/** The last place that was asked about, because every touch of the map asks. */
let counted = "";
/** Counts that somebody explores a place, once a day in each browser. Only looking at the page that opened doesn't count. */
export const explored = (place: string) => { if (!LOVE || counted === place) return; counted = place; if (firstToday(store, place)) void tell({ what: "visit", place }); };

/** The hearts of a place and its visitors, and whether this browser gave it a heart. It asks once the map is there, so the map always comes first. */
function useLove(id: string, ready: boolean) {
  const [got, setGot] = useState<{ id: string; love: Love | null; /** Its total includes the heart of this browser. */ with: boolean } | null>(null), [mine, setMine] = useState<{ id: string; heart: string | null }>({ id: "", heart: null }), [busy, setBusy] = useState(false);
  useEffect(() => { setMine({ id, heart: LOVE ? givenTo(store, id) : null }); }, [id]);
  useEffect(() => {
    if (!LOVE || !ready) return;
    let here = true;
    fetch(`/api/love/${id}`).then((r) => (r.ok ? r.json() as Promise<Love> : null)).catch(() => null).then((love) => { if (here) setGot({ id, love, with: givenTo(store, id) !== null }); });
    return () => { here = false; };
  }, [id, ready]);
  const given = mine.id === id && mine.heart !== null;
  const turn = useCallback(async () => {
    const was = givenTo(store, id), heart = was ?? crypto.randomUUID();
    // Without a place to remember it, nobody could take it back, and every visit could give one more.
    if (busy || !remember(store, id, was ? null : heart)) return;
    setBusy(true); setMine({ id, heart: was ? null : heart });
    if (!(await tell({ what: was ? "back" : "heart", place: id, id: heart }))) { remember(store, id, was); setMine((m) => (m.id === id ? { id, heart: was } : m)); }
    setBusy(false);
  }, [id, busy]);
  const love = got?.id === id && got.love ? shownOf({ hearts: Math.max(0, got.love.hearts + Number(given) - Number(got.with)), week: got.love.week }) : { hearts: 0, week: 0 };
  return { ...love, given, turn };
}

const HEART = <path d="M12 20.500S3.500 15.600 3.500 9.400a4.600 4.600 0 0 1 8.500-2.500 4.600 4.600 0 0 1 8.500 2.500c0 6.200-8.500 11.100-8.500 11.100Z" />;

/** A place's name over its map, with a heart to give it, who built it and how many people came this week. While someone roams there is only the name and the heart. */
export function PlaceName({ place, ready, roaming, onMakers, className = "" }: { place: Listed; ready: boolean; roaming: boolean; onMakers: () => void; className?: string }) {
  const { t, count, language } = useText(), { hearts, week, given, turn } = useLove(place.id, ready), people = useMakers(place.id)?.people ?? [], first = people[0];
  return (
    <div className={`mt-1.5 w-fit max-w-full text-white [text-shadow:0_1px_3px_rgb(0_0_0/.75),0_0_10px_rgb(0_0_0/.55)] rtl:mr-auto rtl:ml-0 group-has-data-open/top:invisible ${className}`}>
      <div className="flex items-center gap-1">
        {/* The room around the words is for their shadow, which would be cut off with a long name. */}
        <p className={`-m-2 min-w-0 truncate p-2 text-xl leading-snug font-semibold ${roaming ? "max-sm:text-lg" : ""}`}>{place.name}</p>
        {LOVE && <button onClick={() => void turn()} aria-pressed={given} title={t("love.heart")} className="group/heart pointer-events-auto [text-shadow:inherit] -my-2 flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 text-base font-semibold tabular-nums">
          <svg viewBox="0 0 24 24" className={`size-5.5 shrink-0 drop-shadow-[0_1px_2px_rgb(0_0_0/.7)] transition-transform group-hover/heart:scale-115 group-active/heart:scale-90 motion-reduce:transition-none ${given ? "fill-[#ff4d6a] stroke-[#ff4d6a]" : "fill-black/25 stroke-white"}`} strokeWidth="2" strokeLinejoin="round" aria-hidden>{HEART}</svg>
          <span className="sr-only">{t("love.heart")}</span>
          {hearts > 0 && <span>{new Intl.NumberFormat(localeOf(language)).format(hearts)}</span>}
        </button>}
      </div>
      {!roaming && ready && (first || week > 0) && (
        <p className="flex flex-wrap items-center gap-x-3 text-[15px] leading-snug font-medium">
          {first && <button onClick={onMakers} className="pointer-events-auto [text-shadow:inherit] -my-1.5 flex min-h-11 max-w-full items-center gap-1.5 hover:underline">
            <Face user={first.user} size={22} /><span className="-m-2 min-w-0 truncate p-2">{/* The two signs keep a name in Latin letters apart from the words around it, from right to left too. */}{t("love.by", { user: `\u2068${first.user}\u2069` })}</span>{people.length > 1 && <span dir="ltr">+{people.length - 1}</span>}
          </button>}
          {week > 0 && <span>{count("love.week", week)}</span>}
        </p>
      )}
    </div>
  );
}

/** How many places someone's page lists before the rest is left out. */
const MOST = 6;
/** What people think of what one person built, on their page under Contributors: the hearts of each place and who came this week. It shows nothing until there is something nice to say. */
export function Thanks({ user, places }: { user: string; places: Map<string, Listed> }) {
  const { count, t, language } = useText(), [got, setGot] = useState<{ user: string; loved: Loved[] } | null>(null);
  useEffect(() => {
    if (!LOVE) return;
    let here = true;
    fetch(`/api/love/by/${encodeURIComponent(user)}`).then((r) => (r.ok ? r.json() as Promise<Loved[]> : [])).catch(() => []).then((loved) => { if (here) setGot({ user, loved }); });
    return () => { here = false; };
  }, [user]);
  const rows = (got?.user === user ? got.loved : []).flatMap((l) => { const place = places.get(l.place); return place ? [{ ...l, at: place }] : []; }).slice(0, MOST);
  if (!rows.length) return null;
  return (
    <ul aria-label={t("privacy.love")} className="grid gap-x-6 rounded-lg bg-surface px-4 py-1.5 text-base">
      {rows.map(({ place, hearts, week, at }) => (
        <li key={place} className="flex min-h-11 flex-wrap items-center gap-x-4">
          <Link href={addressIn(language, pathOf(place))} className="min-w-0 flex-1 truncate font-semibold hover:underline">{at.name}</Link>
          {week > 0 && <span className="text-muted tabular-nums">{count("love.week", week)}</span>}
          {hearts > 0 && <span className="flex items-center gap-1.5 font-semibold tabular-nums"><svg viewBox="0 0 24 24" className="size-5 fill-[#e5304f]" aria-hidden>{HEART}</svg>{new Intl.NumberFormat(localeOf(language)).format(hearts)}</span>}
        </li>
      ))}
    </ul>
  );
}
