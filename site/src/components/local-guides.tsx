"use client";
import { type RefObject, useEffect, useState } from "react";
import type { CityView } from "opencities/engine";
import { BESIDE, type Guide, type Made, reportLink, TERMS } from "@/lib/local-guides";
import { guidePrompt } from "@/lib/prompts";

/** Only in English while this is a trial. They move to `site/src/i18n` in every language before it goes on the site. */
const SAY = { title: "Guides", note: "Avatars that contributors left at buildings they made. They aren't online now.", leave: "Leave a guide here", terms: "Before you leave a guide", agree: "I agree, copy the prompt", cancel: "Cancel", copied: "Prompt copied. Paste it to your coding agent", uncopied: "Copying didn't work", land: "Go on foot first. A guide only stands there", walk: "Walk up to a building that you made", join: "Nothing of yours here yet? Click a building and improve it. Once that is merged, you can leave a guide there.", at: "Your guide will stand here, at", made: "Made or improved by", by: "Guide by", report: "Report", close: "Close", show: "Show the way to", stop: "Stop showing the way" };
/** The button on the bar with the weather: a speech bubble with a plus. */
export const LEAVE = SAY.leave, PLACE = "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12 7.500v6M9 10.500h6";
/** What stands below a guide's words in the city. */
const BELOW = { report: SAY.report, by: "by @{name}" };
const read = <T,>(place: string, file: string): Promise<T> => fetch(`/places/${place}/${file}.json`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); });

/** Brings a city's guides to whoever roams there. `place` changes when they go on to the next city, and `on` is false where nobody left one. */
export function useGuides(city: RefObject<CityView | null>, place: string, on: boolean) {
  const [list, setList] = useState<Guide[]>([]);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    // After the street around them, which they came to see.
    const soon = setTimeout(() => void read<Guide[]>(place, "guides").then(async (next) => { if (gone) return; await city.current?.guide(next, BELOW); if (!gone) setList(next); }).catch(() => {}), 1500);
    return () => { gone = true; clearTimeout(soon); setList([]); };
  }, [city, place, on]);
  return list;
}

/** The nearest guides, below the people who are here. Choosing one shows the way, and nobody is moved. */
export function GuideList({ all, city, leaving, onFoot, place, avatar, far, onDone }: { /** The city's guides. */ all: Guide[]; city: RefObject<CityView | null>; /** Whether it opens at the rules, as with the key Q. */ leaving: boolean; /** Only someone on foot leaves a guide, because it stands just as they do. */ onFoot: boolean; place: { id: string; name: string }; /** What the visitor wears now. */ avatar: string; /** Writes a distance in the visitor's language. */ far: (meters: number) => string; onDone: () => void }) {
  type Near = { id: string; by: string; avatar: string; far: number };
  const [near, setNear] = useState<Near[]>([]), [sought, setSought] = useState<string | null>(null), [said, setSaid] = useState(""), [terms, setTerms] = useState(leaving);
  /** The contributed buildings here, which load once someone wants to leave a guide, and the one they stand at. */
  const [made, setMade] = useState<Made | null>(null), [here, setHere] = useState<string | null>(null);
  useEffect(() => { if (!terms) return; let on = true; void read<Made>(place.id, "made").catch(() => ({})).then((m) => { if (on) setMade(m); }); return () => { on = false; }; }, [terms, place.id]);
  useEffect(() => {
    if (!made) return;
    const ids = new Set(Object.keys(made)), look = () => setHere(city.current?.beside(ids, BESIDE) ?? null);
    look();
    const every = setInterval(look, 500);
    return () => clearInterval(every);
  }, [city, made]);
  const [name, ...makers] = (here && made?.[here]) || [];
  useEffect(() => {
    const look = () => { const me = city.current?.walker(); setNear(me?.guidesNear(8) ?? []); setSought(me?.sought() ?? null); };
    look();
    const every = setInterval(look, 1000);
    return () => clearInterval(every);
  }, [city]);
  const leave = async () => {
    const spot = city.current?.spot();
    if (!spot || !onFoot || !here || !name) return;
    try { await navigator.clipboard.writeText(guidePrompt({ place, building: { id: here, name }, avatar, ...spot })); setSaid(SAY.copied); setTerms(false); } catch { setSaid(SAY.uncopied); }
  };
  return (
    <div className="mt-3 border-t border-black/15 pt-3">
      <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#0b3a5e]"><Sign />{SAY.title}</h3>
      <p className="mt-0.5 text-[13px] leading-snug">{SAY.note}</p>
      {terms ? (
        <section aria-label={SAY.terms} className="mt-2 rounded-lg bg-[#ecf6ff] p-3 text-[#0b3a5e]">
          <h4 className="text-[15px] font-semibold">{SAY.terms}</h4>
          <ul className="mt-1.5 list-disc space-y-1 ps-4.5 text-[14px] leading-snug">{TERMS.map((t) => <li key={t}>{t}</li>)}</ul>
          {name ? <p className="mt-2.5 text-[14px] leading-snug">{SAY.at} <strong className="wrap-anywhere">{name}</strong>. {SAY.made} <span dir="ltr" className="wrap-anywhere">{makers.map((m) => `@${m}`).join(", ")}</span>.</p> : made && <p className="mt-2.5 text-[14px] leading-snug">{SAY.join}</p>}
          <button disabled={!onFoot || !name} onClick={() => void leave()} onMouseDown={(e) => e.preventDefault()} className="mt-3 min-h-11 w-full rounded-lg bg-[#0b3a5e] px-3 text-[15px] font-semibold text-white enabled:hover:brightness-125 disabled:opacity-60"><span aria-live="polite">{!onFoot ? SAY.land : !name ? SAY.walk : said === SAY.uncopied ? said : SAY.agree}</span></button>
          <button onClick={() => setTerms(false)} onMouseDown={(e) => e.preventDefault()} className="mt-1 min-h-11 w-full text-[14px] underline">{SAY.cancel}</button>
        </section>
      ) : <button onClick={() => { setSaid(""); setTerms(true); }} onMouseDown={(e) => e.preventDefault()} className="mt-2 min-h-11 w-full shrink-0 rounded-lg bg-black/6 px-3 text-[15px] font-medium hover:bg-black/12"><span aria-live="polite">{said || SAY.leave}</span>{!said && <kbd className="ms-2.5 rounded border border-black/40 px-1.5 text-[12px] leading-5 max-lg:hidden pointer-coarse:hidden" aria-hidden>Q</kbd>}</button>}
      {near.length > 0 && <ul className="mt-1">
        {near.map((g) => { const on = sought === g.id; return (
          <li key={g.id}><button aria-pressed={on} title={on ? SAY.stop : `${SAY.show} ${g.by}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { city.current?.walker()?.seek(on ? null : g.id); setSought(on ? null : g.id); if (!on) onDone(); }} className={`flex min-h-12 w-full touch-manipulation items-center gap-3 rounded-lg px-1 text-start ${on ? "bg-[#d6ecfd]" : "hover:bg-black/6"}`}>
            <img src={`/avatars/looks/${g.avatar.split("+")[0]}.jpg`} alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg border-2 border-[#4db5ff] object-cover" />
            <span className="min-w-0 flex-1"><span dir="ltr" className="block truncate text-start text-[15px] font-medium">{g.by}</span><span className="block truncate text-[13px] opacity-75">{all.find((x) => x.id === g.id)?.name}</span></span>
            <span className="shrink-0 text-[14px] tabular-nums">{far(g.far)}</span>
          </button></li>); })}
      </ul>}
    </div>
  );
}

const Sign = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="shrink-0" aria-hidden><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /></svg>;

/** What a guide says, who left them, and a way to report them. The words are always plain text. */
export function GuideCard({ guide, place, onClose }: { guide: Guide; place: string; onClose: () => void }) {
  return (
    <section aria-label={`${SAY.by} ${guide.by}`} className="ph-no-capture absolute top-3 right-17 z-30 w-80 max-w-[calc(100%-5rem)] rounded-lg bg-[#ecf6ff] p-4 text-[15px] text-[#0b3a5e] shadow-2xl max-lg:top-17">
      <div className="flex items-start justify-between gap-2">
        <p dir="auto" lang={guide.language} className="text-lg leading-snug font-medium wrap-anywhere">{guide.says}</p>
        <button onClick={onClose} aria-label={SAY.close} className="-mt-2.5 -me-2.5 grid size-11 shrink-0 place-items-center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[14px]"><Sign />{SAY.by} <a href={`https://github.com/${guide.by}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{guide.by}</a></p>
      <p className="mt-0.5 text-[14px] wrap-anywhere">{guide.name}</p>
      <a href={reportLink(guide, place)} target="_blank" rel="noopener noreferrer" className="-ms-2 flex min-h-11 w-fit items-center px-2 text-[14px] underline">{SAY.report}</a>
    </section>
  );
}
