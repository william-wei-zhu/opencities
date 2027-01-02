"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { KINDS, type Pet } from "opencities/pets";
import { type Listed, fullName } from "@/lib/brand";
import { addressIn, type Key, localeOf, pathOf } from "@/lib/language";
import { petName } from "@/lib/pet-name";
import { type Built, formFor, MOST } from "@/lib/pets";
import { Footer, Header } from "./header";
import { usePlaces, useText } from "./text";


type Kind = (typeof KINDS)[number];
type Found = { user: string; built: Built[]; pets: Record<string, Pet[]> };
const FIELD = "h-12 w-full min-w-0 rounded-lg border border-line bg-page px-4", PICK = "h-12 w-full min-w-0 rounded-lg border border-[#8fb4d3] bg-white px-3 font-medium text-black";

const BIG = "flex min-h-14 items-center justify-center gap-2.5 rounded-lg px-6 py-2 text-center text-xl font-semibold hover:brightness-105 max-sm:w-full";
const LINES = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** A person, a pin on the map and a paw, for who, where and how many. */
const SIGNS = [
  { color: "bg-[#0b5cad] text-white", icon: <svg {...LINES}><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6" /></svg> },
  { color: "bg-[#1f6b4a] text-white", icon: <svg {...LINES}><path d="M12 21.5s7-6.3 7-11.7a7 7 0 0 0-14 0c0 5.4 7 11.7 7 11.7z" /><circle cx="12" cy="9.8" r="2.5" /></svg> },
  { color: "bg-[#f3c56b] text-black", icon: <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><ellipse cx="5" cy="11" rx="2" ry="2.6" /><ellipse cx="9.3" cy="6.5" rx="2.1" ry="2.9" /><ellipse cx="14.7" cy="6.5" rx="2.1" ry="2.9" /><ellipse cx="19" cy="11" rx="2" ry="2.6" /><path d="M12 11.5c-3 0-5.6 3.1-5.6 5.7 0 1.9 1.4 2.9 2.9 2.9 1.1 0 1.8-.5 2.7-.5s1.6.5 2.7.5c1.5 0 2.9-1 2.9-2.9 0-2.6-2.6-5.7-5.6-5.7z" /></svg> },
];

/** Where the pet goes until somebody chooses: where the link says, where their pet lives now, or beside their first building. */
function firstSpot(city: Built | undefined, pets: Found["pets"], user: string, want?: string | null) {
  if (!city) return "";
  const lives = pets[city.id] ?? [], own = lives.find((p) => p.by.toLowerCase() === user.toLowerCase()), has = (on?: string | null) => (on === "start" ? city.start && !lives.some((p) => p !== own && p.on === "start") : city.buildings.some((b) => b.id === on));
  return [want, own?.on].find(has) ?? city.buildings[0]?.id ?? (has("start") ? "start" : "");
}

/** Every pet, telling its joke. One of them is chosen. */
function Choose({ kind, onKind }: { kind: Kind; onKind: (kind: Kind) => void }) {
  const { t } = useText(), host = useRef<HTMLDivElement>(null), boxes = useRef(new Map<Kind, HTMLElement>()), show = useRef<{ play(kind: string): void; dispose(): void } | null>(null);
  useEffect(() => {
    let here = true;
    void import("opencities/pet-show").then(({ showPets }) => { if (here && host.current) show.current = showPets(host.current, KINDS.map((k) => ({ kind: k, box: boxes.current.get(k)! })), "/drive/pets/"); }).catch((e) => console.warn("Pets:", e));
    return () => { here = false; show.current?.dispose(); show.current = null; };
  }, []);
  return (
    <div ref={host} role="group" aria-labelledby="pets-pick" className="relative grid grid-cols-2 gap-3 sm:grid-cols-4">
      {KINDS.map((k) => (
        <button key={k} aria-pressed={k === kind} onClick={() => { onKind(k); show.current?.play(k); }} className={`grid overflow-hidden rounded-xl border-4 bg-[#cfe0ea] text-black ${k === kind ? "border-[#0b5cad]" : "border-transparent hover:border-[#7fb2dc]"}`}>
          <span ref={(o) => { if (o) boxes.current.set(k, o); }} className="block aspect-square w-full" />
          <span className={`py-2 text-center text-lg font-semibold ${k === kind ? "bg-[#0b5cad] text-white" : "bg-[#d5e6f4]"}`}>{t(`pets.${k}`)}</span>
        </button>
      ))}
    </div>
  );
}

/** A picture of the button on GitHub's page. GitHub has it in English only. */
const Green = () => <span aria-hidden className="inline-flex h-7 cursor-default items-center rounded-md bg-[#1f883d] px-3 text-sm font-semibold text-white" dir="ltr">Create</span>;
/** What happens after the yellow button, one thing at a time. */
function Steps({ user }: { user: string }) {
  const { t } = useText();
  return <ol className="grid gap-3 pt-2 sm:grid-cols-3">{t("pets.steps", { user }).split("|").map((step, i) => (
    <li key={i} className="flex items-start gap-3 rounded-xl bg-[#d5e6f4] px-4 py-3.5 text-black">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[#0b5cad] font-semibold text-white">{i + 1}</span>
      <span className="grid min-w-0 justify-items-start gap-2 leading-snug"><span className="wrap-anywhere">{step}</span>{i === 1 && <Green />}</span>
    </li>
  ))}</ol>;
}

/** A pet beside its city, as an app stands beside the folder that it goes into. `ready` lets somebody drag it there, `coming` has it float over the city, and `home` lands it. */
function Landing({ kind, label, place, where, state, onDrop }: { kind: Kind; label: string; place: Listed; where: string; state: "ready" | "coming" | "home"; onDrop?: () => void }) {
  const host = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), city = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number } | null>(null), show = useRef<{ play(kind: string): void; dispose(): void } | null>(null);
  const [by, setBy] = useState<{ x: number; y: number } | null>(null), [over, setOver] = useState(false), [way, setWay] = useState({ x: 0, y: 0 });
  useEffect(() => {
    let here = true;
    void import("opencities/pet-show").then(({ showPets }) => { if (here && host.current && box.current) show.current = showPets(host.current, [{ kind, box: box.current }], "/drive/pets/"); }).catch((e) => console.warn("Pets:", e));
    return () => { here = false; show.current?.dispose(); show.current = null; };
  }, [kind]);
  // How far it is from where the pet stands to the city. offsetLeft leaves out how far it has moved already.
  useEffect(() => {
    const measure = () => { const b = box.current, c = city.current; if (b && c) setWay({ x: c.offsetLeft + c.offsetWidth / 2 - b.offsetLeft - b.offsetWidth / 2, y: c.offsetTop + c.offsetHeight / 2 - b.offsetTop - b.offsetHeight / 2 }); };
    const watch = new ResizeObserver(measure); watch.observe(host.current!); measure();
    return () => watch.disconnect();
  }, []);
  // It tells its joke once it has landed.
  useEffect(() => { if (state !== "home") return; const timer = setTimeout(() => show.current?.play(kind), 1300); return () => clearTimeout(timer); }, [state, kind]);
  const inside = (e: React.PointerEvent) => { const c = city.current!.getBoundingClientRect(); return e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom; };
  const drop = (e: React.PointerEvent, goes: boolean) => { if (!from.current) return; from.current = null; setBy(null); setOver(false); if (goes && inside(e)) onDrop?.(); };
  const at = by ? `translate(${by.x}px, ${by.y}px) scale(${over ? 0.8 : 1.05})` : state === "home" ? `translate(${way.x}px, ${way.y + 12}px) scale(.85)` : state === "coming" ? `translate(${way.x * 0.72}px, ${way.y - 26}px) scale(.9)` : "none";
  return (
    <div ref={host} className="relative grid grid-cols-[1fr_auto_1.25fr] items-center gap-2 overflow-hidden rounded-2xl bg-[#cfe0ea] p-4 text-black select-none sm:gap-5 sm:p-7">
      <div className="grid min-w-0 gap-2 text-center">
        {/* The canvas over everything draws the pet wherever this box is. */}
        <div ref={box} style={{ transform: at }} className={`relative z-10 mx-auto aspect-square w-full max-w-60 ${by ? "cursor-grabbing" : "transition-transform duration-700 ease-[cubic-bezier(.3,1.5,.5,1)] motion-reduce:transition-none"} ${state === "ready" ? "touch-none cursor-grab" : ""}`}
          onPointerDown={(e) => { if (state !== "ready" || e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY }; setBy({ x: 0, y: 0 }); }}
          onPointerMove={(e) => { if (from.current) { setBy({ x: e.clientX - from.current.x, y: e.clientY - from.current.y }); setOver(inside(e)); } }}
          onPointerUp={(e) => drop(e, true)} onPointerCancel={(e) => drop(e, false)} />
        <p className="text-base leading-snug font-semibold wrap-anywhere sm:text-lg">{label}</p>
      </div>
      <svg aria-hidden width="64" height="40" viewBox="0 0 64 40" fill="none" stroke="#0b5cad" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className={`w-9 rtl:-scale-x-100 sm:w-16 ${state === "home" ? "opacity-0" : "animate-[way_1.4s_ease-in-out_infinite] motion-reduce:animate-none"}`}><path d="M4 20h10M24 20h10M44 20h14M46 7l13 13-13 13" /></svg>
      <div className="grid min-w-0 gap-2 text-center">
        <div ref={city} className={`aspect-[4/3] w-full overflow-hidden rounded-2xl border-4 bg-[#9fc3dd] shadow-[0_10px_24px_-10px_rgb(0_0_0/.45)] transition duration-300 motion-reduce:transition-none ${over || state === "home" ? "scale-105 border-[#f3c56b]" : "border-white"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {place.picture && <img src={`/places/${place.id}/preview.jpg`} alt="" draggable={false} className="size-full object-cover" />}
        </div>
        <p className="text-base leading-snug wrap-anywhere sm:text-lg"><span className="font-semibold">{place.name}</span><br /><bdi>{where}</bdi></p>
      </div>
    </div>
  );
}

type Sent = { user: string; kind: Kind; at: string; on: string; form: string };
/** After GitHub's form has opened: the pet, large, which moves in once GitHub has the form. It asks only while somebody looks at this page, and for two minutes each time they come back. */
function Arrive({ sent, label, where, place, page, onBack }: { sent: Sent; label: string; where: string; place: Listed; page: string; onBack: () => void }) {
  const { t } = useText(), top = useRef<HTMLHeadingElement>(null), [there, setThere] = useState(false);
  useEffect(() => {
    top.current?.focus({ preventScroll: true }); scrollTo({ top: 0 });
  }, [sent]);
  useEffect(() => {
    if (there) return;
    let timer = 0, left = 0, here = true, busy = false;
    const look = async () => {
      clearTimeout(timer);
      if (!here || busy || document.hidden || left-- <= 0) return;
      busy = true;
      const pets = await fetch("/api/pets/fresh", { method: "POST", body: sent.user }).then((r) => (r.ok ? r.json() as Promise<Found["pets"] | null> : null), () => null);
      busy = false;
      if (!here) return;
      if (pets?.[sent.at]?.some((p) => p.by.toLowerCase() === sent.user.toLowerCase() && p.kind === sent.kind && p.on === sent.on)) setThere(true);
      else timer = window.setTimeout(look, 4000);
    };
    const back = () => { if (!document.hidden) { left = 30; void look(); } };
    document.addEventListener("visibilitychange", back); addEventListener("focus", back);
    // GitHub can also open beside this page, in a window of its own.
    back();
    return () => { here = false; clearTimeout(timer); document.removeEventListener("visibilitychange", back); removeEventListener("focus", back); };
  }, [sent, there]);
  return (
    <section className="grid gap-5">
      <h1 ref={top} tabIndex={-1} aria-live="polite" className="max-w-2xl text-[clamp(2.4rem,7vw,4rem)] leading-none outline-none focus-visible:outline-none!">{t(there ? "pets.there" : "pets.wait")}</h1>
      {!there && <p className="flex flex-wrap items-center gap-3"><Green />{t("pets.wait.text")}</p>}
      <Landing kind={sent.kind} label={label} place={place} where={where} state={there ? "home" : "coming"} />
      <div className="flex flex-wrap gap-3">
        {there ? <Link href={page} className={`${BIG} bg-[#f3c56b] text-black`}>{t("pets.meet")}<span aria-hidden className="rtl:-scale-x-100">→</span></Link> : <a href={sent.form} target="_blank" rel="noopener noreferrer" className={`${BIG} bg-[#f3c56b] text-black`}>{t("pets.send")}<span aria-hidden className="rtl:-scale-x-100">→</span></a>}
        <button onClick={onBack} className="min-h-14 rounded-lg border border-line bg-surface px-6 font-semibold hover:border-muted max-sm:w-full">{t("pets.again")}</button>
      </div>
    </section>
  );
}

/** Where somebody chooses a pet, and one of their own buildings for it. GitHub's form does the rest, so nobody has to approve it. */
export function LeavePet({ places: all }: { places: Listed[] }) {
  const { t, language } = useText(), places = usePlaces(all);
  const [kind, setKind] = useState<Kind>("duck"), [name, setName] = useState(""), [found, setFound] = useState<Found | null>(null), [state, setState] = useState<"" | "asking" | "failed">(""), [at, setAt] = useState(""), [on, setOn] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const turn = useRef(0), wanted = useRef<{ place?: string | null; on?: string | null }>({});
  /** Asks what somebody built. A link can already name a city and a building. */
  const ask = useCallback(async (who: string, want: { place?: string | null; on?: string | null } = {}) => {
    const user = who.trim().replace(/^@/, ""), mine = ++turn.current;
    if (!user) return;
    setState("asking"); setFound(null);
    try {
      const get = async (url: string, how?: RequestInit) => { const r = await fetch(url, how); if (!r.ok) throw new Error(`${r.status}`); return r.json(); };
      const [built, pets] = /^[a-z\d][a-z\d-]{0,38}$/i.test(user) ? await Promise.all([get("/api/pets/built", { method: "POST", body: user }) as Promise<Built[]>, get("/api/pets") as Promise<Found["pets"]>]) : [[], {}];
      if (mine !== turn.current) return;
      const first = built.find((b) => pathOf(b.id) === `/${want.place}`) ?? built[0];
      setFound({ user, built, pets }); setState(""); setAt(first?.id ?? "");
      setOn(firstSpot(first, pets, user, want.on));
    } catch { if (mine === turn.current) setState("failed"); }
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search), user = q.get("user");
    wanted.current = { place: q.get("place"), on: q.get("on") };
    if (!user) return;
    // The name leaves the address again, so nobody passes it on with a link.
    q.delete("user"); history.replaceState(history.state, "", `${location.pathname}${q.size ? `?${q}` : ""}`);
    setName(user); void ask(user, wanted.current);
  }, [ask]);
  const city = found?.built.find((b) => b.id === at), place = places.find((p) => p.id === at), lives = found?.pets[at] ?? [], own = lives.find((p) => p.by.toLowerCase() === found?.user.toLowerCase());
  const taken = lives.some((p) => p !== own && p.on === "start"), full = !own && lives.length >= MOST;
  /** One of each name, in the order of the alphabet, because nobody can tell two of the same name apart in a list. The one that is chosen always stays. */
  const spots = (city?.buildings ?? []).filter((b, i, all) => b.id === on || !all.some((o, k) => o.name && o.name === b.name && (o.id === on || k < i))).sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id, localeOf(language), { numeric: true }));
  const rules = t("pets.rules").split("|").reduce<string[][]>((all, w, i) => (i % 2 ? all[all.length - 1].push(w) : all.push([w]), all), []);
  /** The issue's own words are in English, like the rest of GitHub. */
  const english = all.find((p) => p.id === at)?.name ?? "", kindName = (k: string) => t(`pets.${k}` as Key);
  const form = formFor({ kind, place: at, on, name: english });
  const send = () => setSent({ user: found!.user, kind, at, on, form });
  const spotName = (spot: string) => (spot === "start" ? t("pets.start") : city?.buildings.find((b) => b.id === spot)?.name ?? spot);
  if (sent && place) return (
    <>
      <Header />
      <main className="mx-auto grid max-w-4xl gap-8 px-5 py-6 text-lg sm:py-10">
        <Arrive sent={sent} label={petName(t, language, sent.kind, sent.user)} place={place} where={spotName(sent.on)} page={addressIn(language, `${pathOf(sent.at)}?pet=${sent.user}&beside=${sent.on}`)} onBack={() => { setSent(null); void ask(sent.user, { place: pathOf(sent.at).slice(1), on: sent.on }); }} />
        <Footer />
      </main>
    </>
  );
  return (
    <>
      <Header />
      <main className="mx-auto grid max-w-4xl gap-8 px-5 py-6 text-lg sm:py-10">
        <div className="max-w-2xl"><h1 className="text-[clamp(2.4rem,7vw,4rem)] leading-none">{t("pets.title")}</h1><p className="pt-4">{t("pets.text")}</p></div>
        <dl className="grid gap-3 sm:grid-cols-3">{rules.map(([what, how], i) => (
          <div key={what} className="flex items-start gap-3.5 rounded-xl bg-[#d5e6f4] px-4 py-3.5 text-black">
            <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-full ${SIGNS[i].color}`}>{SIGNS[i].icon}</span>
            <div><dt className="font-semibold">{what}</dt><dd className="leading-snug">{how}</dd></div>
          </div>
        ))}</dl>
        <section className="grid gap-3">
          <h2 className="text-3xl">{t("pets.who")}</h2>
          <form onSubmit={(e) => { e.preventDefault(); void ask(name, wanted.current); }} className="flex flex-wrap gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label={t("pets.who")} placeholder={t("pets.who")} dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={40} className={`${FIELD} ph-no-capture flex-1 basis-60 rtl:text-end`} />
            <button disabled={state === "asking"} className="min-h-12 rounded-lg bg-[#0b5cad] px-5 font-semibold whitespace-nowrap text-white hover:brightness-110 max-sm:flex-1">{t("pets.show")}</button>
          </form>
          <div role="status" className="grid gap-3 empty:-mt-3">
            {state === "failed" && <p>{t("walk.failed")}</p>}
            {found && !found.built.length && <p>{t("pets.nothing", { user: found.user })} <Link href={addressIn(language, "/contribute")} className="text-link underline">{t("contribute")}</Link></p>}
          </div>
        </section>
        {city && place && (
          <section className="grid gap-3">
            <h2 className="text-3xl">{t("pets.where")}</h2>
            <div className="ph-no-capture grid gap-4 rounded-xl bg-[#d5e6f4] p-4 text-black sm:grid-cols-2 sm:p-5">
              <label className="grid min-w-0 gap-1.5"><span className="font-semibold">{t("pets.city")}</span>
                <select value={at} onChange={(e) => { setAt(e.target.value); setOn(firstSpot(found!.built.find((b) => b.id === e.target.value), found!.pets, found!.user)); }} className={PICK}>{found!.built.map((b) => { const p = places.find((q) => q.id === b.id); return <option key={b.id} value={b.id}>{p ? fullName(p) : b.id}</option>; })}</select>
              </label>
              {!full && <label className="grid min-w-0 gap-1.5"><span className="font-semibold">{t("search.building")}</span>
                <select value={on} onChange={(e) => setOn(e.target.value)} className={PICK}>
                  {city.start && !taken && <option value="start">{t("pets.start")}</option>}
                  {spots.map((b) => <option key={b.id} value={b.id}>{b.name || b.id}</option>)}
                </select>
              </label>}
              {full && <p className="self-center">{t("pets.full", { place: place.name, count: MOST })}</p>}
              {own && <p className="border-t border-black/15 pt-3 sm:col-span-2">{t("pets.now", { pet: kindName(own.kind), spot: spotName(own.on) })} <a href={formFor({ kind: null, place: at, on: "", name: english })} target="_blank" rel="noopener noreferrer" className="ms-2 inline-flex min-h-11 items-center font-medium text-[#0059d1] underline">{t("pets.home")}</a></p>}
            </div>
          </section>
        )}
        <section className="grid gap-3"><h2 id="pets-pick" className="text-3xl">{t("pets.pick")}</h2><Choose kind={kind} onKind={setKind} /></section>
        {on && place && !full && (
          <div className="grid gap-4">
            <h2 className="text-3xl">{t("pets.drag")}</h2>
            <Landing kind={kind} label={petName(t, language, kind, found!.user)} place={place} where={spotName(on)} state="ready" onDrop={() => { open(form, "_blank", "noopener"); send(); }} />
            <a href={form} onClick={() => setTimeout(send)} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center gap-2.5 rounded-lg bg-[#f3c56b] px-6 py-2 text-center text-xl font-semibold text-black hover:brightness-105 sm:justify-self-start">{t("pets.send")}<span aria-hidden className="rtl:-scale-x-100">→</span></a>
            <Steps user={found!.user} />
          </div>
        )}
        <Footer />
      </main>
    </>
  );
}
