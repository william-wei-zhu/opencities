"use client";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import type { CityView } from "opencities/engine";
import { GUIDES, type Guide, reportLink, TERMS, WHY, type Why, WORDS } from "@/lib/local-guides";
import { guidePrompt } from "@/lib/prompts";

/** Only in English while this is a trial. They move to `site/src/i18n` in every language before it goes on the site. */
const SAY = { title: "Guides", note: "Avatars that contributors left here. They aren't online now.", leave: "Leave a guide here", terms: "Before you leave a guide", agree: "I agree, copy the prompt", cancel: "Cancel", copied: "Prompt copied. Paste it to your coding agent", uncopied: "Copying didn't work", by: "Guide by", report: "Report", why: "What is wrong with it?", offensive: "Offensive or hateful", ad: "An ad or spam", private: "About a private person", other: "Something else", sent: "Thank you. A maintainer looks at it, and you won't see this guide again.", failed: "The report didn't arrive, but you won't see this guide again.", github: "Report it on GitHub", close: "Close", show: "Show the way to", stop: "Stop showing the way" };
/** What stands below a guide's words in the city. */
const BELOW = { report: SAY.report, by: "by @{name}" };
const EVERY = 5 * 60_000;

/** Brings a city's guides to whoever roams there, and looks again every five minutes. `place` changes when they go on to the next city. */
export function useGuides(city: RefObject<CityView | null>, place: string, on: boolean) {
  const [list, setList] = useState<Guide[]>([]);
  useEffect(() => {
    if (!GUIDES || !on) return;
    let gone = false, last = "";
    const look = async () => {
      if (document.hidden) return;
      const text = await fetch(`/api/guides/${place}`).then((r) => (r.ok ? r.text() : null)).catch(() => null);
      // Without an answer, whoever is there stays.
      if (gone || text === null || text === last) return;
      try { const next = JSON.parse(text) as Guide[]; await city.current?.guide(shown(next), BELOW); if (!gone) { last = text; setList(next); } } catch { /* The next look tries again. */ }
    };
    // After the street around them, which they came to see.
    const soon = setTimeout(look, 1500), every = setInterval(look, EVERY);
    return () => { gone = true; clearTimeout(soon); clearInterval(every); setList([]); };
  }, [city, place, on]);
  // Someone who reports a guide stops seeing them right away.
  const [hides, setHides] = useState(0), left = useMemo(() => (void hides, shown(list)), [list, hides]);
  useEffect(() => {
    const look = () => { setHides((n) => n + 1); void city.current?.guide(shown(list), BELOW); };
    addEventListener(HIDDEN, look);
    return () => removeEventListener(HIDDEN, look);
  }, [city, list]);
  return left;
}

/** The nearest guides, below the people who are here. Choosing one shows the way, and nobody is moved. */
export function GuideList({ city, place, far, onDone }: { city: RefObject<CityView | null>; place: { id: string; name: string }; /** Writes a distance in the visitor's language. */ far: (meters: number) => string; onDone: () => void }) {
  type Near = { id: string; avatar: string; far: number };
  const [near, setNear] = useState<Near[]>([]), [sought, setSought] = useState<string | null>(null), [said, setSaid] = useState(""), [terms, setTerms] = useState(false);
  useEffect(() => {
    const look = () => { const me = city.current?.walker(); setNear(me?.guidesNear(8) ?? []); setSought(me?.sought() ?? null); };
    look();
    const every = setInterval(look, 1000);
    return () => clearInterval(every);
  }, [city]);
  const leave = async () => {
    const spot = city.current?.spot();
    if (!spot) return;
    try { await navigator.clipboard.writeText(guidePrompt({ place, ...spot })); setSaid(SAY.copied); setTerms(false); } catch { setSaid(SAY.uncopied); }
  };
  return (
    <div className="mt-3 border-t border-black/15 pt-3">
      <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#0b3a5e]"><Sign />{SAY.title}</h3>
      <p className="mt-0.5 text-[13px] leading-snug">{SAY.note}</p>
      {terms ? (
        <section aria-label={SAY.terms} className="mt-2 rounded-lg bg-[#ecf6ff] p-3 text-[#0b3a5e]">
          <h4 className="text-[15px] font-semibold">{SAY.terms}</h4>
          <ul className="mt-1.5 list-disc space-y-1 ps-4.5 text-[14px] leading-snug">{TERMS.map((t) => <li key={t}>{t}</li>)}</ul>
          <button onClick={() => void leave()} onMouseDown={(e) => e.preventDefault()} className="mt-3 min-h-11 w-full rounded-lg bg-[#0b3a5e] px-3 text-[15px] font-semibold text-white hover:brightness-125"><span aria-live="polite">{said === SAY.uncopied ? said : SAY.agree}</span></button>
          <button onClick={() => setTerms(false)} onMouseDown={(e) => e.preventDefault()} className="mt-1 min-h-11 w-full text-[14px] underline">{SAY.cancel}</button>
        </section>
      ) : <button onClick={() => { setSaid(""); setTerms(true); }} onMouseDown={(e) => e.preventDefault()} className="mt-2 min-h-11 w-full shrink-0 rounded-lg bg-black/6 px-3 text-[15px] font-medium hover:bg-black/12"><span aria-live="polite">{said || SAY.leave}</span></button>}
      {near.length > 0 && <ul className="mt-1">
        {near.map((g) => { const on = sought === g.id; return (
          <li key={g.id}><button aria-pressed={on} title={on ? SAY.stop : `${SAY.show} ${g.id}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { city.current?.walker()?.seek(on ? null : g.id); setSought(on ? null : g.id); if (!on) onDone(); }} className={`flex min-h-12 w-full touch-manipulation items-center gap-3 rounded-lg px-1 text-start ${on ? "bg-[#d6ecfd]" : "hover:bg-black/6"}`}>
            <img src={`/avatars/looks/${g.avatar.split("+")[0]}.jpg`} alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg border-2 border-[#4db5ff] object-cover" />
            <span dir="ltr" className="min-w-0 flex-1 truncate text-[15px] font-medium">{g.id}</span>
            <span className="shrink-0 text-[14px] tabular-nums">{far(g.far)}</span>
          </button></li>); })}
      </ul>}
    </div>
  );
}

const Sign = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="shrink-0" aria-hidden><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /></svg>;

/** Guides that this browser reported, with their words. If the words change, the guide comes back. */
const HIDDEN = "opencities-hidden-guides", keyOf = (g: Guide) => `${g.id} ${g.says}`;
function hidden(): string[] { try { const x: unknown = JSON.parse(localStorage.getItem(HIDDEN) ?? "[]"); return Array.isArray(x) ? x.filter((k) => typeof k === "string") : []; } catch { return []; } }
const hide = (g: Guide) => { try { localStorage.setItem(HIDDEN, JSON.stringify([...hidden().filter((k) => k !== keyOf(g)), keyOf(g)].slice(-200))); } catch { /* They stay away until the page loads again. */ } gone.add(keyOf(g)); dispatchEvent(new Event(HIDDEN)); };
const gone = new Set<string>();
const shown = (list: Guide[]) => { const no = new Set([...hidden(), ...gone]); return list.filter((g) => !no.has(keyOf(g))); };

/** What a guide says, who left them, and a way to report them with one tap. The words are always plain text. */
export function GuideCard({ guide, place, reporting = false, onClose }: { guide: Guide; place: string; /** Opens with the reasons to report them. */ reporting?: boolean; onClose: () => void }) {
  const [step, setStep] = useState<"words" | "why" | "sending" | "sent" | "failed">(reporting ? "why" : "words"), sending = useRef("");
  const send = async (why: Why) => {
    setStep("sending");
    sending.current ||= crypto.randomUUID();
    const ok = await fetch("/api/guides/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: sending.current, place, guide: guide.id, why }), signal: AbortSignal.timeout(20_000) }).then((r) => r.ok || r.status === 409).catch(() => false);
    // Whoever reported a guide doesn't have to look at them again, also when the report got lost.
    hide(guide);
    setStep(ok ? "sent" : "failed");
  };
  return (
    <section aria-label={`${SAY.by} ${guide.id}`} className="ph-no-capture absolute top-3 right-17 z-30 w-80 max-w-[calc(100%-5rem)] rounded-lg bg-[#ecf6ff] p-4 text-[15px] text-[#0b3a5e] shadow-2xl max-lg:top-17">
      <div className="flex items-start justify-between gap-2">
        {step === "sent" || step === "failed" ? <p role="status" className="text-[16px] leading-snug font-medium">{SAY[step]}{step === "failed" && <> <a href={reportLink(GUIDES, guide, place)} target="_blank" rel="noopener noreferrer" className="underline">{SAY.github}</a></>}</p>
          : <p dir="auto" lang={guide.language} className="text-lg leading-snug font-medium wrap-anywhere">{guide.says.slice(0, WORDS * 2)}</p>}
        <button onClick={onClose} aria-label={SAY.close} className="-mt-2.5 -me-2.5 grid size-11 shrink-0 place-items-center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </div>
      {step === "words" && <button onClick={() => setStep("why")} className="-ms-2 min-h-11 px-2 text-[14px] underline">{SAY.report}</button>}
      {(step === "why" || step === "sending") && <div role="group" aria-label={SAY.why} className="mt-3 border-t border-black/15 pt-3">
        <p className="font-semibold">{SAY.why}</p>
        <div className="mt-2 grid gap-1.5">{WHY.map((why) => <button key={why} disabled={step === "sending"} onClick={() => void send(why)} className="min-h-11 rounded-lg bg-black/6 px-3 text-start text-[15px] font-medium hover:bg-black/12 disabled:opacity-50">{SAY[why]}</button>)}</div>
      </div>}
      {step === "words" && <p className="flex items-center gap-1.5 text-[14px]"><Sign />{SAY.by} <a href={`https://github.com/${guide.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{guide.id}</a></p>}
    </section>
  );
}
