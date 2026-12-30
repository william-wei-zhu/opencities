"use client";
import { type RefObject, useEffect, useState } from "react";
import type { CityView } from "opencities/engine";
import { fullName, type Listed } from "@/lib/brand";
import { avatarNow, GUIDES, type Guide, reportLink } from "@/lib/local-guides";
import { guidePrompt } from "@/lib/prompts";
import { useText } from "./text";

/** Only in English while this is a trial. They move to `site/src/i18n` in every language before it goes on the site. */
const SAY = { title: "Guides", note: "Avatars of people who built here. They aren't online now.", leave: "Built here? Leave your avatar", how: "It introduces you, welcomes visitors and says your words. Paste the prompt to your coding agent.", looks: "It will look like this. To change it, roam around and choose another avatar.", by: "Guide by", report: "Report", close: "Close", show: "Show the way to", stop: "Stop showing the way" };
/** How every guide begins, before the words of whoever left it. */
const hello = (g: Guide) => `Hi, I'm ${g.by}. Welcome to ${g.name}!`;
/** Brings a city's guides to whoever roams there. `place` changes when they go on to the next city, and `on` is false where nobody left one. */
export function useGuides(city: RefObject<CityView | null>, place: string, on: boolean) {
  const [list, setList] = useState<Guide[]>([]), { t } = useText(), tour = t("tour.see.long");
  useEffect(() => {
    if (!on) return;
    let gone = false;
    // After the street around them, which they came to see.
    const soon = setTimeout(() => void fetch(`/places/${place}/guides.json`, { cache: "no-cache" }).then((r) => r.json() as Promise<Guide[]>).then(async (next) => { if (gone) return; await city.current?.guide(next.map((g) => ({ ...g, says: `${hello(g)}\n${g.says}` })), { report: SAY.report, tour }); if (!gone) setList(next); }).catch(() => {}), 1500);
    return () => { gone = true; clearTimeout(soon); setList([]); };
  }, [city, place, on, tour]);
  return list;
}

/** The nearest guides, below the people who are here. Choosing one shows the way, and nobody is moved. */
export function GuideList({ all, city, far, onDone }: { /** The city's guides. */ all: Guide[]; city: RefObject<CityView | null>; /** Writes a distance in the visitor's language. */ far: (meters: number) => string; onDone: () => void }) {
  type Near = { id: string; by: string; avatar: string; far: number };
  const [near, setNear] = useState<Near[]>([]), [sought, setSought] = useState<string | null>(null);
  useEffect(() => {
    const look = () => { const me = city.current?.walker(); setNear(me?.guidesNear(8) ?? []); setSought(me?.sought() ?? null); };
    look();
    const every = setInterval(look, 1000);
    return () => clearInterval(every);
  }, [city]);
  return (
    <div className="mt-3 border-t border-black/15 pt-3">
      <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#0b3a5e]"><Sign />{SAY.title}</h3>
      <p className="mt-0.5 text-[13px] leading-snug">{SAY.note}</p>
      <ul className="mt-1">
        {near.map((g) => { const on = sought === g.id; return (
          <li key={g.id}><button aria-pressed={on} title={on ? SAY.stop : `${SAY.show} ${g.by}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { city.current?.walker()?.seek(on ? null : g.id); setSought(on ? null : g.id); if (!on) onDone(); }} className={`flex min-h-12 w-full touch-manipulation items-center gap-3 rounded-lg px-1 text-start ${on ? "bg-[#d6ecfd]" : "hover:bg-black/6"}`}>
            <img src={`/avatars/looks/${g.avatar.split("+")[0]}.jpg`} alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg border-2 border-[#4db5ff] object-cover" />
            <span className="min-w-0 flex-1"><span dir="ltr" className="block truncate text-start text-[15px] font-medium">{g.by}</span><span className="block truncate text-[13px] opacity-75">{all.find((x) => x.id === g.id)?.name}</span></span>
            <span className="shrink-0 text-[14px] tabular-nums">{far(g.far)}</span>
          </button></li>); })}
      </ul>
    </div>
  );
}

/** Below the list of everyone who built a place: each of them can leave their avatar there. */
export function LeaveGuide({ place }: { place: Listed }) {
  const { t } = useText(), [said, setSaid] = useState<"" | "done" | "failed">(""), [avatar, setAvatar] = useState<string>();
  // They may choose another one while this is open.
  useEffect(() => { const look = () => setAvatar(avatarNow()); look(); const every = setInterval(look, 1000); return () => clearInterval(every); }, []);
  if (!GUIDES) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(guidePrompt({ id: place.id, name: fullName(place) }, avatarNow())); setSaid("done"); setTimeout(() => setSaid(""), 2500); } catch { setSaid("failed"); }
  };
  return (
    <div className="grid gap-1.5">
      <button onClick={() => void copy()} className="flex min-h-14 items-center justify-center gap-2.5 rounded-lg bg-[#d6ecfd] px-4 text-lg font-semibold text-[#0b3a5e] hover:brightness-95"><Sign /><span aria-live="polite">{said ? t(`copy.${said}`) : SAY.leave}</span></button>
      <p className="text-[15px] text-muted">{SAY.how}</p>
      {avatar && <div className="flex items-center gap-3"><img src={`/avatars/looks/${avatar.replace("+", "-")}.webp`} alt="" className="h-20 w-auto shrink-0" /><p className="text-[15px] text-muted">{SAY.looks}</p></div>}
    </div>
  );
}

const Sign = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="shrink-0" aria-hidden><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /></svg>;

/** What a guide says, who left them, and a way to report them. Whoever built the place also offers the tour. The words are always plain text. */
export function GuideCard({ guide, place, onClose, onTour }: { guide: Guide; place: string; onClose: () => void; /** Starts the tour of the landmarks, or goes on with it. */ onTour?: () => void }) {
  const { t } = useText();
  return (
    <section aria-label={`${SAY.by} ${guide.by}`} className="ph-no-capture absolute top-3 right-17 z-30 w-80 max-w-[calc(100%-5rem)] rounded-lg bg-[#ecf6ff] p-4 text-[15px] text-[#0b3a5e] shadow-2xl max-lg:top-17">
      <div className="flex items-start justify-between gap-2">
        <div className="grid gap-1 text-lg leading-snug font-medium wrap-anywhere"><p>{hello(guide)}</p><p dir="auto" lang={guide.language}>{guide.says}</p></div>
        <button onClick={onClose} aria-label={SAY.close} className="-mt-2.5 -me-2.5 grid size-11 shrink-0 place-items-center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[14px]"><Sign />{SAY.by} <a href={`https://github.com/${guide.by}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{guide.by}</a></p>
      <p className="mt-0.5 text-[14px] wrap-anywhere">{guide.name}</p>
      {!guide.building && onTour && <button onClick={() => { onClose(); onTour(); }} className="mt-3 min-h-12 w-full rounded-lg bg-[#0b5cad] px-4 text-lg font-semibold text-white hover:brightness-110">{t("tour.see.long")}</button>}
      <a href={reportLink(guide, place)} target="_blank" rel="noopener noreferrer" className="-ms-2 flex min-h-11 w-fit items-center px-2 text-[14px] underline">{SAY.report}</a>
    </section>
  );
}
