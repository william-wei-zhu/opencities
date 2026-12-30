"use client";
import { useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, type Ref, useEffect, useMemo, useRef, useState } from "react";
import { SignIn, useAccount } from "@/components/account";
import { ago, LINK, MARK, number, TONE, user } from "@/components/dev";
import { distinctRules, kindsText, undoRule, useRules, type RulePlan, type RuleResult } from "@/components/rules";
import { Because, Confirm, decide, First, MAIN, Name, SECOND, UndoIt, whereTo, type One as Decided, type Sent } from "@/components/submit";
import { Swipe } from "@/components/swipe";
import { T, useText } from "@/components/text";
import { alone } from "@/lib/ask";
import { ALL, boxOf, filtering, FIRST, fits, goFor, goOff, backOf, isAfter, partOf, stepped, unstepped, versionOf, type Box, type Filter, type Seen, type Step } from "@/lib/batch";
import { REPO } from "@/lib/brand";
import { aged, closedSince, doesOf, goOf, isSent, saidOf, withoutGo, type Answer, type No } from "@/lib/decide";
import { answers, barred, cardKeyOf, clashes, copied, glanceOf, keptOf, optionsOf, PLAIN, pointsOf, refreshed, restore, SECTIONS, shaOf, withPoint, type Choice, type Item, type Review } from "@/lib/decisions";
import { addressIn, type Key } from "@/lib/language";
import { GITHUB } from "@/lib/logos";
import { type Claude, type Kind, type LiveAnswer, type Merged, type Tab, TABS, type Why } from "@/lib/queue";
import { FIXED, kindsBy, mayChoose, offers, offersRule, rulesTab, standsNow, type Changed, type Choice as RuleChoice, type RuleItem, type RulesNow } from "@/lib/rules";

// The list of /dev/queue: what needs a person as short rows in four parts, each of which opens to its card, and everything else as rows that fold open to one. While the page is open, it asks /api/queue where each one stands now.
// Everything a card says came from a comment on GitHub, so it is shown as plain text, never as Markdown or HTML, and in the language its agent wrote it in.
// The choices and notes stay in this browser's storage until the reader submits or forgets them. Somebody who is signed in and in "Who can merge" can submit them (submit.tsx), and everybody can copy them.
// The whole list is `ph-no-capture`, and analytics.ts doesn't start on this page at all.

const KEY = "opencities.decisions", WHO = "opencities.decisions.who", EVERY = 30_000;
const CHIP = "rounded-md border border-line px-1.5 py-0.5 font-mono text-xs uppercase tracking-wide text-muted", PILL = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-base font-medium text-ink no-underline aria-[current=true]:border-ink aria-[current=true]:bg-ink aria-[current=true]:text-page";
const WORD: Record<(typeof PLAIN)[number], Key> = { "Go": "dev.decisions.choice.go", "Not yet": "dev.decisions.choice.notyet", "No": "dev.decisions.choice.no" };
const read = <V,>(key: string, or: V): V => { try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? or; } catch { return or; } };
const keep = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is blocked */ } };
type Shown = Tab | "all";
/** Moves the keyboard on when the button that it was on goes away. */
const focus = (to: string) => setTimeout(() => document.querySelector<HTMLElement>(to)?.focus(), 50);
const KINDS = ["place", "building", "site"] as const, SAYS = ["pass", "unsure", "reading", "fail", "none"] as const, MENU = "min-h-11 min-w-0 sm:max-w-52 rounded-full border border-line bg-surface px-3.5 text-start text-ink max-sm:px-2.5";
type Now = LiveAnswer & { at: string };
type RulePick = { checked: boolean; mode: "known" | "kinds"; words: string };
/** What the box beside a Go needs. */
type Rulable = { now: RulesNow | null; rulesAllowed: boolean; rule: RulePick | undefined; setRule: (pick: RulePick) => void };
type RuleAction = { busy?: boolean; error?: string; done?: boolean };
const rulePickKey = (i: Pick<Item, "number" | "head">) => `${i.number}@${i.head}`;
const rulesChanged = (answer: Changed | null): answer is RulesNow => !!answer && "rules" in answer;

/** Where every pull request stands now, asked again every 30 seconds while somebody looks at the page, and at once when they come back to it or `again` is called. `down` says that the last try got no answer. */
function useLive(b: Review): { live: Now | null; down: boolean; again: () => void } {
  const again = useRef(() => {}), router = useRouter(), [live, setLive] = useState<Now | null>(null), [down, setDown] = useState(false), older = b.queue.at < b.at ? b.queue.at : b.at, list = useRef(older);
  useEffect(() => { if (older > list.current) list.current = older; }, [older]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined, asking = false, over = false;
    const ask = async () => {
      if (asking || document.hidden) return;
      clearTimeout(timer);
      asking = true;
      try {
        const r = await fetch("/api/queue");
        if (!r.ok) throw new Error(String(r.status));
        const now = await r.json() as Now;
        if (over) return;
        // What landed or closed leaves the server's next list before this page has it, so it is remembered until then.
        setLive((was) => ({ ...now, pulls: { ...Object.fromEntries(Object.entries(was?.pulls ?? {}).filter(([, p]) => p.landing || p.closed)), ...now.pulls } })); setDown(false);
        // The server has read the whole list again, with new pull requests and cards. Each such reading is fetched once.
        if (now.read > list.current) { list.current = now.read; router.refresh(); }
      } catch { if (!over) setDown(true); }
      asking = false;
      if (!over) timer = setTimeout(ask, EVERY);
    };
    again.current = () => void ask();
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => { over = true; clearTimeout(timer); document.removeEventListener("visibilitychange", ask); };
  }, [router]);
  return { live: live && live.at > b.queue.at ? live : null, down, again: () => again.current() };
}

function WhyIs({ why }: { why: Why }) {
  const { t } = useText();
  return "who" in why ? <T k={`dev.why.${why.k}`} values={{ who: why.who }} /> : <>{t(`dev.why.${why.k}` as Key, "name" in why ? { name: `\u2068${t(`dev.check.${why.name}` as Key)}\u2069` } : {})}</>;
}
const DOT = { good: "text-good", bad: "text-bad", unsure: "text-unsure", go: "text-link", off: "text-muted" };
function Dot({ tone, children }: { tone: keyof typeof DOT; children: ReactNode }) {
  return <span className={`flex items-baseline gap-2 text-[15px] font-medium ${DOT[tone]}`}><span aria-hidden="true" className="size-[9px] shrink-0 rounded-full bg-current" /><span>{children}</span></span>;
}
/** Where an open pull request stands, in a few words beside a dot. */
function Status({ i }: { i: Item }) {
  const { t } = useText();
  if (i.state === "hold") return <Dot tone="off">{t("dev.state.hold")}</Dot>;
  if (i.state === "author") return <Dot tone="bad">{i.why.map((w, n) => <span key={n}>{n > 0 && " · "}<WhyIs why={w} /></span>)}</Dot>;
  if (i.state === "train") return <Dot tone="go">{i.why.map((w, n) => <span key={n}>{n > 0 && " · "}<WhyIs why={w} /></span>)}</Dot>;
  if (i.slow) return <Dot tone="unsure">{t("dev.status.slow")}</Dot>;
  if (i.checks.some((c) => c.name !== "sizes" && c.result !== "pass")) return <Dot tone="go">{t("dev.status.checks")}</Dot>;
  if (i.claude === "unsure") return <Dot tone="unsure">{t("dev.status.unsure")}</Dot>;
  return i.claude === "pass" ? <Dot tone="good">{t("dev.status.ready")}</Dot> : <Dot tone="go">{t("dev.status.claude")}</Dot>;
}
/** Who made it, when, and what the checks say. */
function Facts({ i, at }: { i: Item; at: string }) {
  const { t, language } = useText();
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 text-sm text-muted">
      <span>{i.author && <>{user(i.author)} · </>}{ago(language, i.created, at)} · <a className="text-inherit no-underline hover:underline" href={`${REPO}/pull/${i.number}/commits/${i.head}`} target="_blank" rel="noopener noreferrer" dir="ltr">{i.head.slice(0, 7)}</a></span>
      <span>{i.checks.map((c) => <span key={c.name} className="me-2" title={t(`dev.result.${c.result}`)}><span className={TONE[c.result]}>{MARK[c.result]}</span>{t(`dev.check.${c.name}` as Key)}</span>)}</span>
      <span>{t("dev.claude")} {t(`dev.claude.${i.claude}`)}</span>
      {i.labels.filter((l) => l !== "hold").map((l) => <span key={l} className="rounded-full border border-line px-2" dir="ltr">{l}</span>)}
      {i.assigned.length > 0 && <span>{t("dev.assigned")} <span dir="ltr">{i.assigned.join(", ")}</span></span>}
    </p>
  );
}
const ASKS = { card: "dev.decisions.why.card", approved: "dev.why.approved", started: "dev.here.started", ready: "dev.here.ready", answered: "dev.here.answered" } as const;
function Asks({ i, now }: { i: RuleItem; now: RulesNow | null }) {
  const text = useText(), { t } = text, a = i.ask;
  if (a && i.ruleAsk && now) return <>{i.ruleAsk === "kinds" ? t("dev.rules.reason", { kinds: kindsText(kindsBy(i, now), text) }) : t(`dev.rules.${i.ruleAsk}.reason`)}</>;
  return !a ? null : "who" in a ? <T k={ASKS[a.k]} values={{ who: a.who }} /> : <>{t(a.k === "kind" ? clashes(i) ? "dev.why.conflicts" : `dev.here.${i.kind}` : a.k === "slow" ? "dev.status.slow" : "dev.decisions.why.unsure")}</>;
}
function Why({ i, now }: { i: RuleItem; now: RulesNow | null }) {
  const { t } = useText();
  return i.ask && <p className="border-s-4 border-unsure ps-3 text-base"><b>{t("dev.here")}</b> <Asks i={i} now={now} /></p>;
}
// The plain choices are the site's own words, so they are translated, on a card too. A card's own choices are shown as its agent wrote them.
const Label = ({ o }: { o: string }) => (Object.hasOwn(WORD, o) ? <T k={WORD[o as keyof typeof WORD]} /> : <span dir="auto">{o}</span>);
/** Why a Go would be refused as things are now, said before anybody chooses one. */
const NoGo = ({ no }: { no: No }) => <><b className="font-semibold"><T k="dev.decisions.nogo" /></b> <Because no={no} /></>;

function RuleOffer({ i, chosen, now, allowed, pick, set }: { i: Item; chosen: Choice | undefined; now: RulesNow | null; allowed: boolean; pick: RulePick | undefined; set: (pick: RulePick) => void }) {
  const text = useText(), { t } = text, unsure = i.claude === "unsure";
  if (!now || doesOf(chosen?.choice ?? "") !== "go" || !offersRule(i, now, allowed)) return null;
  const kinds = offers(i, now) ?? [];
  const value = pick ?? { checked: false, mode: "known", words: "" }, kindWords = kindsText(kinds, text, true), known = unsure && (value.mode === "known" || !kinds.length), short = value.checked && known && value.words.trim().length < 10;
  return (
    <div className="grid gap-3 rounded-lg border border-line bg-page p-4 text-base">
      <label className="flex items-start gap-2 font-semibold"><input type="checkbox" className="mt-1 accent-link" checked={value.checked} onChange={(e) => set({ ...value, checked: e.target.checked })} /><span>{t(unsure ? "dev.rules.this" : "dev.rules.choose", { kinds: kindWords })}</span></label>
      {value.checked && !unsure && <p>{t("dev.rules.lands")}</p>}
      {value.checked && unsure && (
        <div className="grid gap-3">
          {kinds.length > 0 ? <label className="flex items-start gap-2"><input type="radio" className="mt-1 accent-link" name={`rule-${i.number}`} checked={value.mode === "known"} onChange={() => set({ ...value, mode: "known" })} /><span>{t("dev.rules.only")}</span></label> : <p>{t("dev.rules.only")}</p>}
          {known && <input type="text" dir="auto" maxLength={140} className="ph-no-capture w-full rounded-lg border border-line bg-transparent px-3 py-2" placeholder={t("dev.rules.placeholder")} value={value.words} onChange={(e) => set({ ...value, words: e.target.value })} />}
          {short && <p className={`text-sm ${value.words ? "text-bad" : "text-muted"}`}>{t("dev.rules.short")}</p>}
          {kinds.length > 0 && <label className="flex items-start gap-2"><input type="radio" className="mt-1 accent-link" name={`rule-${i.number}`} checked={value.mode === "kinds"} onChange={() => set({ ...value, mode: "kinds" })} /><span>{t("dev.rules.every", { kinds: kindWords })}</span></label>}
        </div>
      )}
    </div>
  );
}

/** Whether whoever is signed in made it. */
const useMine = (i: Item) => { const login = useAccount()?.who?.login; return !!login && login.toLowerCase() === i.author?.toLowerCase(); };
const toAuthor = (choice = "") => ["not yet", "no"].includes(doesOf(choice) ?? "");
/** The note that goes with a new choice. Not yet and No start with the card's own draft to the author, which goes again with a Go, unless somebody has changed it. */
const noteFor = (i: Item, choice: string, note: string) => (toAuthor(choice) ? (note.trim() ? note : i.card?.draft ?? "") : note === i.card?.draft ? "" : note);
/** The note that goes with a choice, and one tap for each thing that a card found or asks. */
function Note({ i, c, set, field }: { i: Item; c: Choice | undefined; set: (c: Choice) => void; field?: Ref<HTMLTextAreaElement> }) {
  const { t } = useText(), may = !!useAccount()?.who?.may, mine = useMine(i), note = c?.note ?? "", back = answers(c, i) && toAuthor(c.choice), tells = may && back, points = back ? pointsOf(i) : [];
  const write = (words: string) => set({ ...(c ?? { sha: shaOf(i), card: cardKeyOf(i), head: i.head, choice: "" }), note: words });
  return (
    <div className="grid gap-2">
      <textarea ref={field} className="ph-no-capture field-sizing-content max-h-[70dvh] min-h-20 w-full resize-y rounded-lg border border-line bg-page px-3 py-2 text-base" rows={Math.min(14, 2 + Math.floor(note.length / 60))} dir="auto" maxLength={4000}
        aria-label={t("dev.decisions.note")} placeholder={t(tells && !mine ? "dev.cannot.note" : "dev.decisions.note")} value={note} onChange={(e) => write(e.target.value)} />
      {points.length > 0 && (
        <div className="grid gap-1.5 text-base">
          <p className="text-sm text-muted"><T k="dev.decisions.add" /></p>
          {points.map((p) => { const has = note.includes(p); return <button key={p} type="button" aria-pressed={has} className="flex min-h-11 items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-start aria-pressed:border-link" onClick={() => write(withPoint(note, p))}><span aria-hidden="true" className="w-4 shrink-0 text-center font-semibold text-link">{has ? "✓" : "+"}</span><span dir="auto">{p}</span></button>; })}
        </div>
      )}
      {tells && i.author && <p className="text-sm text-muted"><T k="dev.submit.author" values={{ who: `\u2068@${i.author}\u2069` }} /></p>}
    </div>
  );
}
/** Everything a decision needs: what the card says, its pictures, and the choices. `next` is called after a choice by hand that needs nothing more, and `brief` leaves out all but the choices. */
function Body({ i, c, set, now, rulesAllowed, rule, setRule, no, next, brief }: Rulable & { i: Item; c: Choice | undefined; set: (c: Choice) => void; no?: No | null; next?: () => void; brief?: boolean }) {
  const { t } = useText(), may = !!useAccount()?.who?.may, card = i.card, sha = shaOf(i), key = cardKeyOf(i), options = optionsOf(i), chosen = answers(c, i) ? c : undefined, view = `${sha} ${key}`, [saw, setSaw] = useState(view);
  const fresh: Choice = { sha, card: key, head: i.head, choice: chosen?.choice ?? "", note: c?.note ?? "" }, byHand = useRef(false), field = useRef<HTMLTextAreaElement>(null);
  // A choice is about what is on screen now. A note alone doesn't renew one that is about something older.
  const put = (more: Partial<Choice>) => { setSaw(view); set({ ...fresh, ...more }); };
  // The arrow keys choose too, on the way to another choice, so only a pointer goes on to the next one. Sending back stays for its note, and so does closing without one, and a Go beside which "Don't ask me again" appears.
  const mine = useMine(i), pick = (o: string) => {
    const does = doesOf(o), words = may ? noteFor(i, o, fresh.note) : fresh.note;
    put({ choice: o, note: words });
    if (byHand.current && ((does === "go" && !offersRule(i, now, rulesAllowed)) || (does === "no" && (!may || words.trim())))) next?.();
    // It can't be sent without one, so the field opens at once.
    else if (byHand.current && may && toAuthor(o) && !words.trim() && !mine) field.current?.focus();
  };
  return (
    <>
      {i.group === "stale" && card && <p className="rounded-lg border border-unsure p-3 text-base"><T k="dev.decisions.stale" values={{ card: `\u2066${card.sha.slice(0, 9)}\u2069`, head: `\u2066${i.head.slice(0, 9)}\u2069` }} /> <a className={LINK} href={`${REPO}/pull/${i.number}/files/${card.sha}..${i.head}`} target="_blank" rel="noopener noreferrer">{t("dev.submit.changed")}</a></p>}
      {((c?.choice && !chosen) || saw !== view) && <p role="status" className="rounded-lg border border-unsure p-3 text-base">{t(saw === view && c?.card === "old" ? "dev.cannot.old" : "dev.decisions.moved")}</p>}
      {!brief && <>
      {card?.claude && <p className="rounded-lg border border-line p-3 text-base text-muted"><T k="dev.decisions.claude" values={{ take: t("dev.decisions.take") }} /></p>}
      {card ? <p dir="auto">{card.summary}</p> : <p className="text-base text-muted"><T k="dev.decisions.nocard" /></p>}
      {i.pictures.length > 0 ? (
        <div className={`grid gap-3 ${i.pictures.length >= 3 ? "sm:grid-cols-3" : i.pictures.length === 2 ? "sm:grid-cols-2" : ""}`}>
          {i.pictures.map((p) => (
            <figure key={p.url} className="m-0 grid gap-1">
              <a href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt={p.caption} loading="lazy" referrerPolicy="no-referrer" className="block w-full rounded-lg border border-line" /></a>
              {p.caption && <figcaption className="text-sm text-muted" dir="auto">{p.caption}</figcaption>}
            </figure>
          ))}
        </div>
      ) : <p className="text-base text-muted"><T k="dev.decisions.nopicture" /></p>}
      {card && card.evidence.length > 0 && <ul className="list-disc ps-5 text-base">{card.evidence.map((e, n) => <li key={n} dir="auto">{e}</li>)}</ul>}
      {card?.risk && <p className="text-base"><b><T k="dev.decisions.risk" /></b> <span dir="auto">{card.risk}</span></p>}
      {card?.first && <First says={card.first} />}
      {card && card.questions.length > 0 && (
        <div className="grid gap-1.5 text-base">
          <p className="font-bold"><T k="dev.decisions.questions" /></p>
          <ul className="list-disc ps-5">{card.questions.map((q, n) => <li key={n} dir="auto">{q}</li>)}</ul>
        </div>
      )}
      {(card?.recommendation || card?.why) && <p className={`text-base ${card.claude ? "" : "text-good"}`}><b><T k={card.claude ? "dev.decisions.suggests" : "dev.decisions.recommendation"} /></b> <span dir="auto">{[card.recommendation, card.why].filter(Boolean).join(". ")}</span></p>}
      {card?.draft && (
        <details className="text-base">
          <summary className="cursor-pointer font-medium"><T k="dev.decisions.draft" /></summary>
          <p className="mt-1.5 select-all rounded-lg border border-line p-3" dir="auto">{card.draft}</p>
        </details>
      )}
      </>}
      {no ? <p className="rounded-lg border border-unsure p-3 text-base"><NoGo no={no} /></p> : clashes(i) && <p className="rounded-lg border border-line p-3 text-base"><b><T k="dev.why.conflicts" />.</b> {t("dev.conflicts.go")}</p>}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={i.title || `#${i.number}`} onPointerDown={() => { byHand.current = true; }} onKeyDown={() => { byHand.current = false; }}>
        {[...options, ""].map((o) => (
          <label key={o || "later"} className="flex min-h-11 cursor-pointer items-center rounded-full border border-line px-3.5 font-medium has-[:disabled]:cursor-default has-[:disabled]:opacity-45 has-[:checked]:border-link has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-link)]">
            <input type="radio" className="me-1.5 accent-link" name={`c-${i.number}`} value={o} checked={(chosen?.choice ?? "") === o} disabled={may && !!no && doesOf(o) === "go"} onChange={() => pick(o)} />
            {o ? <Label o={o} /> : <span className="font-normal text-muted"><T k="dev.decisions.later" /></span>}
            {o && o === card?.recommendation && <span className={`ms-1.5 text-xs ${card.claude ? "text-muted" : "font-semibold text-good"}`}><T k={card.claude ? "dev.decisions.suggested" : "dev.decisions.recommended"} /></span>}
          </label>
        ))}
      </div>
      <RuleOffer i={i} chosen={chosen} now={now} allowed={rulesAllowed} pick={rule} set={setRule} />
      <Note i={i} c={c} set={set} field={field} />
    </>
  );
}
type One = Rulable & { i: RuleItem; at: string; c: Choice | undefined; set: (c: Choice) => void; writes: boolean };
const Pull = ({ n }: { n: number }) => <a className="text-link no-underline hover:underline" href={`${REPO}/pull/${n}`} target="_blank" rel="noopener noreferrer" dir="ltr">#{n}</a>;
const VOICE = { pass: "good", unsure: "unsure", fail: "bad", reading: "go", none: "off" } as const;
/** What is in question or what changes, or else why a person is asked. */
const Line = ({ i, now }: { i: RuleItem; now: RulesNow | null }) => { const says = i.section === "answered" ? "" : glanceOf(i); return says ? <span dir="auto">{says}</span> : <Asks i={i} now={now} />; };
const Voice = ({ i }: { i: Item }) => { const { t } = useText(); return <span className={DOT[VOICE[i.claude]]}>{t("dev.claude")} {t(`dev.claude.${i.claude}`)}</span>; };
const Chosen = ({ o }: { o: string }) => <span className="max-w-full truncate rounded-full border border-link px-2.5 font-medium text-link"><Label o={o} /></span>;
const TAG = "inline-flex items-center rounded-full border border-line px-2 text-[13px] leading-5 whitespace-nowrap", FACE: Record<Kind, string> = { building: "🏛️", place: "🌆", site: "🛠️" };
/** What it is, what Claude says and what to know first, each as a small tag. */
function Tags({ i }: { i: Item }) {
  const { t } = useText();
  return <><span className={TAG}>{t(`dev.kind.${i.kind}`)}</span><span className={TAG}>{i.claude === "unsure" ? <span className="text-unsure">{t("dev.status.unsure")}</span> : <Voice i={i} />}</span>{!!i.card?.questions.length && <span className={TAG}>{t("dev.tag.question")}</span>}{clashes(i) && <span className={TAG}>{t("dev.why.conflicts")}</span>}</>;
}
/** One labelled part of an opened card. */
function Part({ k, children }: { k: Key; children: ReactNode }) {
  const { t } = useText();
  return <div className="grid gap-0.5"><dt className="text-sm font-semibold text-muted">{t(k).replace(/\s*[:：]\s*$/, "")}</dt><dd className="m-0">{children}</dd></div>;
}
/** An opened card: its picture, and beside it only what a decision needs. The rest is one tap away. */
function Opened({ i, at, now }: { i: RuleItem; at: string; now: RulesNow | null }) {
  const { t } = useText(), card = i.card, [first, ...others] = i.pictures;
  return (
    <>
      {i.group === "stale" && card && <p className="rounded-lg border border-unsure p-3 text-base"><T k="dev.decisions.stale" values={{ card: `\u2066${card.sha.slice(0, 9)}\u2069`, head: `\u2066${i.head.slice(0, 9)}\u2069` }} /> <a className={LINK} href={`${REPO}/pull/${i.number}/files/${card.sha}..${i.head}`} target="_blank" rel="noopener noreferrer">{t("dev.submit.changed")}</a></p>}
      {i.ruleAsk && <Why i={i} now={now} />}
      <div className={`grid items-start gap-4 ${first ? "md:grid-cols-2" : ""}`}>
        {first && <a href={first.url} target="_blank" rel="noopener noreferrer"><img src={first.url} alt={first.caption} loading="lazy" referrerPolicy="no-referrer" className="block max-h-72 w-full rounded-lg border border-line object-cover" /></a>}
        <dl className="m-0 grid gap-3 text-base">
          <Part k="dev.card.what">{card ? <span dir="auto">{card.summary}</span> : <T k="dev.decisions.nocard" />}</Part>
          {card?.first && <Part k="dev.decisions.first"><span dir="auto">{card.first}</span></Part>}
          {card && card.questions.length > 0 && <Part k="dev.decisions.questions"><ul className="list-disc ps-5">{card.questions.map((q, n) => <li key={n} dir="auto">{q}</li>)}</ul></Part>}
          {card?.risk && <Part k="dev.decisions.risk"><span dir="auto">{card.risk}</span></Part>}
          {card?.recommendation && <Part k={card.claude ? "dev.decisions.suggests" : "dev.decisions.recommendation"}><Label o={card.recommendation} /></Part>}
        </dl>
      </div>
      <details className="rounded-lg border border-line px-3 text-base">
        <summary className="min-h-11 cursor-pointer content-center font-medium"><T k="dev.swipe.all" /></summary>
        <div className="grid gap-3 pb-3">
          <Status i={i} />
          <Facts i={i} at={at} />
          {!i.ruleAsk && <Why i={i} now={now} />}
          {card?.why && <p dir="auto">{card.why}</p>}
          {card && card.evidence.length > 0 && <ul className="list-disc ps-5">{card.evidence.map((e, n) => <li key={n} dir="auto">{e}</li>)}</ul>}
          {card?.draft && <div><p className="font-medium"><T k="dev.decisions.draft" /></p><p className="mt-1.5 select-all rounded-lg border border-line p-3" dir="auto">{card.draft}</p></div>}
          {others.length > 0 && <div className="grid gap-3 sm:grid-cols-3">{others.map((p) => <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt={p.caption} loading="lazy" referrerPolicy="no-referrer" className="block w-full rounded-lg border border-line" /></a>)}</div>}
          {card?.claude && <p className="text-sm text-muted"><T k="dev.decisions.claude" values={{ take: t("dev.decisions.take") }} /></p>}
        </div>
      </details>
    </>
  );
}
const EDGE = { "go": "border-good", "not yet": "border-unsure", "no": "border-bad", "": "border-ink/45" }, PICK = "min-h-11 w-full border-b border-ink/25 px-1 text-sm leading-tight font-medium last:border-0 enabled:cursor-pointer disabled:opacity-35 sm:min-h-9";
/** One that needs a person: Go, No go or Review at its start, then its picture, its tags and one reason, and what it opens to. */
function Card({ i, at, c, set, now, rulesAllowed, rule, setRule, open, turn, next, no, box, pick }: One & { open: boolean; turn: () => void; next: () => void; no: No | null; box: Box; pick: (choice: string) => void }) {
  const { t } = useText(), picture = i.pictures[0], chosen = answers(c, i) ? c.choice : "", does = doesOf(chosen), [noting, setNoting] = useState(false), field = useRef<HTMLTextAreaElement>(null);
  // Whoever has it open sees what changed, and may choose again. Its row alone doesn't show that.
  const shut = box === "moved" && !open, go = goOf(i), back = backOf(i), own = optionsOf(i).some((o) => !(PLAIN as readonly string[]).includes(o)), told = toAuthor(chosen) || noting || (open && !!c?.note);
  const three = [
    { on: does === "go", k: "dev.decisions.choice.go", tone: "bg-good text-page", off: shut || (does !== "go" && (!!no || !go)), to: () => { if (does !== "go") pick(go!); if (open && !offersRule(i, now, rulesAllowed)) next(); } },
    { on: does === "not yet", k: "dev.choice.nogo", tone: "bg-unsure text-page", off: shut || !back, to: () => { if (does !== "not yet") pick(back!); setTimeout(() => field.current?.focus(), 50); } },
    { on: !chosen, k: "dev.choice.review", tone: "bg-ink text-page", off: false, to: () => pick("") },
  ] as const;
  return (
    <li id={`pr-${i.number}`} className={`scroll-mt-20 flex overflow-hidden rounded-xl border-2 bg-surface ${EDGE[does ?? ""]}`}>
      <div role="group" aria-label={`#${i.number} ${i.title}`} aria-describedby={open ? undefined : `why-${i.number}`} className="flex w-24 shrink-0 flex-col border-e border-ink/25 bg-page max-sm:w-[4.75rem]">
        {three.map((x) => <button key={x.k} type="button" aria-pressed={x.on} disabled={x.off} onClick={x.to} className={`${PICK} ${x.on ? x.tone : "text-ink"}`}>{t(x.k)}</button>)}
      </div>
      <div className="min-w-0 flex-1 px-4 max-sm:px-3">
        <h3 className="m-0 font-normal">
          <button type="button" aria-expanded={open} onClick={turn} className="flex min-h-11 w-full cursor-pointer items-start gap-3 py-3 text-start">
            {open ? null : picture ? <img src={picture.url} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-[4.5rem] w-24 shrink-0 rounded-md border border-line object-cover max-sm:hidden" /> : <span aria-hidden="true" className="grid h-[4.5rem] w-24 shrink-0 place-items-center rounded-md bg-line/50 text-2xl max-sm:hidden">{FACE[i.kind]}</span>}
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className={`text-base font-semibold ${open ? "" : "line-clamp-2"}`}><span className="font-normal text-muted" dir="ltr">#{i.number}</span> <span dir="auto">{i.title || t(`dev.kind.${i.kind}`)}</span></span>
              <span className="flex flex-wrap items-center gap-1.5 py-0.5 text-sm text-muted">{chosen && (does === "no" || !does || own) && <Chosen o={chosen} />}<Tags i={i} />{i.author && <span className="ms-0.5" dir="ltr">{i.author}</span>}</span>
              {(!open || box === "moved" || no) && <span id={`why-${i.number}`} className={`text-sm ${box === "moved" || box === "which" ? "" : "sm:truncate max-sm:line-clamp-2"}`}>{box === "moved" ? <span role="status" className="text-unsure">{t(c?.card === "old" ? "dev.cannot.old" : "dev.decisions.moved")}</span> : no ? <span className="text-unsure"><NoGo no={no} /></span> : box === "which" ? <span className="text-unsure">{t("dev.batch.which")}</span> : <Line i={i} now={now} />}</span>}
            </span>
            <span aria-hidden="true" className={`mt-1 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
          </button>
        </h3>
        {(open || told) && (
          <div className="grid grid-cols-1 gap-4 pb-4">
            {open && <Opened i={i} at={at} now={now} />}
            {open && !own && <RuleOffer i={i} chosen={answers(c, i) ? c : undefined} now={now} allowed={rulesAllowed} pick={rule} set={setRule} />}
            {open && own ? <Body i={i} c={c} set={set} now={now} rulesAllowed={rulesAllowed} rule={rule} setRule={setRule} no={no} next={next} brief /> : told && <Note i={i} c={c} set={set} field={field} />}
            {open && <p className="flex flex-wrap items-center gap-x-5 text-base *:inline-flex *:min-h-11 *:items-center"><a className={LINK} href={`${REPO}/pull/${i.number}`} target="_blank" rel="noopener noreferrer">{t("dev.submit.see")}</a>{!own && !told && <button type="button" className="text-link underline" onClick={() => { setNoting(true); setTimeout(() => field.current?.focus(), 50); }}>{t("dev.note.add")}</button>}{!own && does !== "no" && <button type="button" className="text-muted underline" onClick={() => { pick("No"); setTimeout(() => field.current?.focus(), 50); }}>{t("dev.choice.close")}</button>}</p>}
          </div>
        )}
      </div>
    </li>
  );
}
/** Sets every row of a part that can get a Go to Go, or back to Review. Beside it stands how many can't. */
function Whole({ part, off, on, skipped, all }: { part: string; off: number; on: number; skipped: number; all: (go: boolean) => void }) {
  const { t, language } = useText();
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px]">
      {skipped > 0 && <span className="text-muted">{t("dev.decisions.nogo")} {number(language, skipped)}</span>}
      {off + on > 0 && <span role="group" aria-describedby={part} className="flex items-center gap-2 font-medium">{t("dev.batch.all", { n: number(language, off + on) })}
        <span className="flex overflow-hidden rounded-lg border-2 border-ink/25">{([[true, !off, "dev.decisions.choice.go", "bg-good text-page"], [false, !on, "dev.choice.review", "bg-ink text-page"]] as const).map(([go, is, k, tone]) => <button key={k} type="button" aria-pressed={is} disabled={is} className={`min-h-10 px-3 text-sm enabled:cursor-pointer ${is ? tone : "bg-page"}`} onClick={() => all(go)}>{t(k)}</button>)}</span>
      </span>}
    </span>
  );
}
/** One pull request in a few lines, which folds open to its card. The card is only made then, because there can be hundreds. */
function Row({ i, at, c, set, now, writes, rulesAllowed, rule, setRule, open, stay, undone, automatic, action, first }: One & { open: boolean; stay: () => void; undone: (a: NonNullable<Sent["answer"]>) => void; automatic: boolean; action: RuleAction | undefined; first: () => void }) {
  const text = useText(), { t } = text, may = !!useAccount()?.who?.may, [shown, setShown] = useState(open);
  useEffect(() => { if (open) setShown(true); }, [open]);
  return (
    <li id={`pr-${i.number}`} className="scroll-mt-20 border-b border-line py-3 last:border-0">
      <details open={shown} onToggle={(e) => { setShown(e.currentTarget.open); if (e.currentTarget.open) stay(); }}>
        <summary className="cursor-pointer text-base font-medium"><Pull n={i.number} /> <span dir="auto">{i.title}</span> <span className="text-sm font-normal text-muted">{t(`dev.kind.${i.kind}`)}</span></summary>
        {shown && <div className="grid grid-cols-1 gap-3 py-3 text-lg"><Why i={i} now={now} /><Body i={i} c={c} set={set} now={now} rulesAllowed={rulesAllowed} rule={rule} setRule={setRule} /></div>}
      </details>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><Status i={i} />{may && i.state === "train" && <UndoIt u={{ number: i.number, sha: i.head, what: "back" }} done={undone} />}</div>
      {automatic && now && <p className="text-sm text-muted">{kindsText(kindsBy(i, now), text)}</p>}
      {automatic && now && writes && i.state !== "train" && <button type="button" disabled={action?.busy} onClick={first} className="mt-2 min-h-10 w-fit rounded-lg border border-line px-4 font-semibold text-link disabled:opacity-50">{t("dev.rules.first")}</button>}
      {action?.error && <p role="alert" className="mt-1 text-sm text-bad">{action.error}</p>}
      <Facts i={i} at={at} />
    </li>
  );
}
/** One that landed: whether the site has it yet, and whose word let it in. */
function Done({ m, at, live, now, writes, action, next }: { m: Merged; at: string; live: boolean; now: RulesNow | null; writes: boolean; action: RuleAction | undefined; next: (kinds: RuleChoice[]) => void }) {
  const text = useText(), { t, language } = text, kinds = now && m.how === "itself" ? kindsBy(m, now) : [], show = kinds.length > 0 && !kinds.some((k) => (FIXED as readonly string[]).includes(k)), active = show ? kinds.filter((k): k is RuleChoice => (k in now!.rules.kinds) && standsNow(k as RuleChoice, now!).on) : [];
  return (
    <li className="grid gap-0.5 border-b border-line py-3 last:border-0">
      <p className="text-base font-medium"><Pull n={m.number} /> <span dir="auto">{m.title}</span></p>
      <Dot tone={live ? "good" : "go"}>{t(live ? "dev.landed.live" : "dev.tab.landed")} <span className="font-normal text-muted">{ago(language, m.at, at)}</span></Dot>
      <p className="text-sm text-muted">{m.author && <>{user(m.author)} · </>}<bdi>{m.how === "itself" ? t("dev.landed.itself") : m.by ? <T k={m.how === "go" ? "dev.landed.go" : "dev.landed.hand"} values={{ who: m.by }} /> : t("dev.landed.asked")}</bdi></p>
      {show && <p className="text-sm text-muted">{kindsText(kinds, text)}</p>}
      {show && writes && active.length > 0 && <button type="button" disabled={action?.busy} onClick={() => next(active)} className="mt-2 min-h-10 w-fit rounded-lg border border-line px-4 font-semibold text-link disabled:opacity-50">{t("dev.rules.next")}</button>}
      {show && action?.done && active.length === 0 && <p role="status" className="mt-1 text-sm text-muted">{t("dev.rules.undone")}</p>}
      {action?.error && <p role="alert" className="mt-1 text-sm text-bad">{action.error}</p>}
    </li>
  );
}
/** main's newest checks and how far the release is behind it. */
function Main({ q }: { q: Review["queue"] }) {
  const { t, count } = useText();
  return <p className="text-[15px] text-muted">{q.main ? <><span className={TONE[q.main.result]}>{MARK[q.main.result]}</span> {t(`dev.main.${q.main.result === "none" ? "wait" : q.main.result}`)} <a className={LINK} href={`${REPO}/commit/${q.main.sha}`} target="_blank" rel="noopener noreferrer" dir="ltr">{q.main.sha.slice(0, 7)}</a></> : t("dev.main.none")}{q.running && <> · {t("dev.main.running")}</>}{q.behind !== null && <> · {count("dev.behind", q.behind)}</>}</p>;
}

/** For this long after an answer, it says more than GitHub's own lists, which come a little later. */
const NEW = 90_000;
/** What became of every decision that was submitted here. `all` are the open pull requests, and `landed` those that landed. */
function Happened({ sent, rules, all, landed, live, clock, saw, undone, undoRuleResult, close }: { sent: Sent[]; rules: RuleResult[]; all: Item[]; landed: Merged[]; live: Now | null; clock: number; saw: (s: Sent) => void; undone: (s: Sent, a: Sent["answer"]) => void; undoRuleResult: (rule: RuleResult) => void; close: () => void }) {
  const text = useText(), { t } = text, SMALL = "rounded-lg border border-line px-3 py-1.5 text-base font-medium text-link no-underline";
  return (
    <section role="status" className="grid gap-1 rounded-xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-semibold">{t("dev.submit.done")}</h2>{sent.every((s) => s.answer) && rules.every((r) => r.answer) && <button type="button" className="px-2 py-1 text-base text-muted underline" onClick={close}>{t("walk.close")}</button>}</div>
      <ul>
        {sent.map((s) => {
          const n = s.said.number, a = s.answer, i = all.find((x) => x.number === n), m = landed.find((x) => x.number === n), recent = clock - s.at < NEW;
          const see = (href: string, k: Key = "dev.submit.see") => <a className={SMALL} href={href} target="_blank" rel="noopener noreferrer" onClick={() => saw(s)}>{t(k)}</a>, undo = (what: "back" | "open") => <UndoIt u={{ number: n, sha: s.said.sha, what }} done={(x) => { if ("ok" in x) undone(s, x); }} />;
          const [state, more, buttons]: [ReactNode, ReactNode?, ReactNode?] = !a ? [<Dot key="s" tone="go">{t("dev.submit.sending")}</Dot>]
            : m && (!("why" in a) || a.why === "still") ? [<Dot key="s" tone={landedLive(m, live) ? "good" : "go"}>{t(landedLive(m, live) ? "dev.landed.live" : "dev.tab.landed")}</Dot>]
            : "why" in a ? [a.why === "down" || a.why === "still" ? <Dot key="s" tone="unsure"><Because no={a} /></Dot> : <Dot key="s" tone="bad">{t("dev.submit.failed")} <Because no={a} /></Dot>, null, a.why === "still" ? <>{see(whereTo(s.said, a, i?.head))}{undo("back")}</> : a.why === "down" || a.why === "signin" ? null : see(whereTo(s.said, a, i?.head), a.why === "moved" ? "dev.submit.changed" : undefined)]
            : a.ok === "back" || a.ok === "open" ? [<Dot key="s" tone="off">{t(a.ok === "back" ? "dev.submit.taken" : "dev.submit.reopened")}</Dot>]
            : closedSince(a, live?.pulls[n]) ? [<Dot key="s" tone="off">{t("dev.submit.closed")}</Dot>, null, see(whereTo(s.said, { why: "closed" }))]
            // Later GitHub's own word counts, as when somebody pushed, or took it off the train.
            : !recent && i && i.state !== (a.ok === "closed" ? "" : a.ok) ? [<Status key="s" i={i} />]
            : a.ok === "train" ? [<Dot key="s" tone="go">{t("dev.submit.waiting")}</Dot>, t(a.conflicts ? "dev.conflicts.go" : "dev.submit.usually"), undo("back")]
            : a.ok === "author" ? [<Dot key="s" tone="unsure">{t("dev.tab.author")}</Dot>, null, a.url && see(a.url)]
            : [<Dot key="s" tone="off">{t("dev.submit.closed")}</Dot>, null, <>{a.url && see(a.url)}{undo("open")}</>];
          return (
            <li key={n} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3 first:border-0">
              <div className="grid min-w-60 flex-1 gap-0.5"><p className="text-base font-medium"><Name o={s} /></p>{state}{more && <p className="text-sm text-muted">{more}</p>}</div>
              {buttons && <div className="flex flex-wrap items-center gap-2">{buttons}</div>}
            </li>
          );
        })}
      </ul>
      {rules.length > 0 && <ul className="border-t border-line">{rules.map((rule) => {
        const answer = rule.answer, okay = rulesChanged(answer), name = "kind" in rule.change ? kindsText([rule.change.kind], text) : "known" in rule.change ? t("dev.rules.learns", { words: rule.change.words ?? "" }) : "", state = !answer ? <Dot tone="go">{t("dev.submit.sending")}</Dot> : okay ? <Dot tone={rule.undone ? "off" : "good"}>{t(rule.undone ? ("known" in rule.change ? "dev.rules.removed" : "dev.rules.undone") : "known" in rule.change ? "dev.rules.known" : "dev.rules.saved")}</Dot> : <Dot tone="bad">{answer && "why" in answer && answer.why === "role" ? t("dev.cannot.role") : t("dev.rules.failed")}</Dot>;
        return <li key={rule.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"><div className="grid min-w-60 flex-1 gap-0.5"><p className="text-base font-medium" dir="auto">{name}</p>{state}{rule.error && <p role="alert" className="text-sm text-bad">{rule.error}</p>}</div>{okay && !rule.undone && <button type="button" disabled={rule.busy} onClick={() => undoRuleResult(rule)} className={SMALL}>{t("dev.rules.undo")}</button>}</li>;
      })}</ul>}
    </section>
  );
}
const landedLive = (m: Merged, live: Now | null) => !!m.commit && !!live?.waiting && !live.waiting.includes(m.commit);

export function ReviewQueue({ b }: { b: Review }) {
  const { t, language } = useText(), { live, down, again } = useLive(b), account = useAccount(), { now: rulesNow, off: rulesOff, set: setRule } = useRules(), may = !!account?.who?.may && !!b.queue.tip;
  const [asking, setAsking] = useState<Decided[] | null>(null), [sent, setSent] = useState<Sent[]>([]);
  const [choices, setChoices] = useState<Record<number, Choice>>({}), [who, setWho] = useState(""), [said, setSaid] = useState<"" | "copied" | "manual">(""), [text, setText] = useState("");
  const [picked, setPicked] = useState<Shown | "">("person"), [open, setOpen] = useState(0), [stay, setStay] = useState<Record<number, Tab>>({}), [how, setHow] = useState<"" | "itself" | "asked">(""), [clock, setClock] = useState(0);
  const [rulePicks, setRulePicks] = useState<Record<string, RulePick>>({}), [ruleSent, setRuleSent] = useState<RuleResult[]>([]), [ruleActions, setRuleActions] = useState<Record<string, RuleAction>>({}), alive = useRef(true);
  const [filters, setFilters] = useState<Filter>(ALL), [full, setFull] = useState<string[]>([]), [step, setStep] = useState<Step | null>(null), [seen, setSeen] = useState<Seen>({});
  const sending = sent.some((s) => !s.answer) || ruleSent.some((r) => !r.answer);
  useEffect(() => () => { alive.current = false; }, []);
  // What this browser kept. Read after the first paint, so the server's page and the browser's agree. Where storage is blocked, a new reading of the list keeps what is on the page.
  useEffect(() => { setChoices((all) => aged(restore(b.items, { ...all, ...read(KEY, {}) }), b.at)); setWho(String(read(WHO, ""))); }, [b.items]);
  // What another tab keeps or takes back is so in this one too, and never comes back from here.
  useEffect(() => {
    const other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) setChoices(aged(restore(b.items, read(KEY, {})), b.at)); };
    addEventListener("storage", other);
    return () => removeEventListener("storage", other);
  }, [b.items]);
  useEffect(() => { const tick = () => setClock(Date.now()), timer = setInterval(tick, 5000); tick(); return () => clearInterval(timer); }, [live]);

  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [sending]);

  const all = useMemo(() => b.items.filter((i) => !live?.pulls[i.number]?.landing && !live?.pulls[i.number]?.closed).map((i) => rulesTab(refreshed(i, live?.pulls[i.number]), rulesNow, Date.parse(live?.at ?? b.queue.at))), [b.items, b.queue.at, live, rulesNow]);
  // One that is being sent, or was a moment ago, shows under "What happened" and not as a question again.
  const items = useMemo(() => all.filter((i) => {
    const s = sent.find((x) => x.said.number === i.number), a = s?.answer;
    return !s || (!!a && ("why" in a || a.ok === "back" || a.ok === "open" || i.tab !== "person" || i.head !== s.said.head || clock - s.at >= NEW));
  }), [all, sent, clock]);
  const landed = useMemo(() => {
    const known = new Set(b.queue.merged.map((m) => m.number));
    return [...b.items.flatMap((i) => { const l = live?.pulls[i.number]?.landing; return l && !known.has(i.number) ? [{ number: i.number, title: i.title, author: i.author, ...l }] : []; }), ...b.queue.merged].sort((x, y) => y.at.localeCompare(x.at));
  }, [b, live]);
  // Somebody's answer brings a pull request to Needs a person, also when a new commit sends it elsewhere. One that they opened or answered stays where it is until they change the tab, so that it doesn't vanish from under their hands.
  const answered = (i: Item) => !!(choices[i.number]?.choice || choices[i.number]?.note), home = (i: Item): Tab => stay[i.number] ?? (answered(i) ? "person" : i.tab);
  // The open tab is in the address, as in #landed, and #pr-123 opens the tab where that pull request is, whoever is chosen under "Show".
  // #swipe opens them one at a time, and going back closes that.
  const [swiping, setSwiping] = useState(false), [more, setMore] = useState(false), show = (to: Shown | "", n = 0) => { setPicked(to); setOpen(n); setStay({}); };
  useEffect(() => {
    const go = () => { const h = location.hash.slice(1); setSwiping(h === "swipe"); const n = +(/^pr-(\d+)$/.exec(h)?.[1] ?? 0); if (n) show("", n); else show(h === "all" || (TABS as readonly string[]).includes(h) ? h as Shown : "person"); };
    go();
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  const target = items.find((i) => i.number === open), tab: Shown = picked || (target ? home(target) : "landed"), theirs = (i: Item) => i.assigned.some((a) => a.toLowerCase() === who), filter = who && target && !theirs(target) ? "" : who;
  // The card above it closes when another one opens, so the page goes to where that one is now. One that opens in full view stays put.
  useEffect(() => {
    const row = open ? document.getElementById(`pr-${open}`) : null, top = row?.getBoundingClientRect().top ?? 0;
    if (row && (top < 80 || top > innerHeight / 2)) row.scrollIntoView();
  }, [open, tab]);

  // One that changes after somebody opened or marked it can't be ticked until they open it again.
  const look = (i: Item) => setSeen((old) => ({ ...old, [i.number]: versionOf(i) })), opened = !!target;
  useEffect(() => { if (target) look(target); }, [open, opened]);
  const hold = (i: Item) => setStay((all) => (all[i.number] ? all : { ...all, [i.number]: home(i) }));
  const change = (i: Item, c: Choice) => {
    hold(i);
    if (c.choice && answers(c, i)) look(i);
    if (doesOf(c.choice) !== "go") setRulePicks((all) => { const next = { ...all }; delete next[rulePickKey(i)]; return next; });
    setChoices((all) => { const next = { ...all, [i.number]: keptOf(c, b) }; keep(KEY, next); return next; });
  };
  const saidIn = (list: Decided[], a: Answer) => list.find((o) => o.said.number === a.number)!.said;
  // One that is about an older card, or a main of long ago, has to be chosen again beside what is on the page now. Its note stays.
  const told = (a: Answer, list: Decided[]) => { const s = saidIn(list, a); if ("why" in a && (a.why === "card" || a.why === "old")) setChoices((all) => { if (!isSent(all[a.number], s)) return all; const next = { ...all, [a.number]: { ...all[a.number], card: a.why === "old" ? "old" : "?" } }; keep(KEY, next); return next; }); };
  const undone = (a: NonNullable<Sent["answer"]>) => { if ("ok" in a && a.ok === "back") setChoices((all) => { if (!all[a.number]) return all; const next = { ...all, [a.number]: withoutGo(all[a.number]) }; keep(KEY, next); return next; }); };
  // Somebody who opened what was said since they chose has seen it, so it no longer stands in the way.
  const saw = (n: number, at: number) => setChoices((all) => { if (!all[n] || !at) return all; const next = { ...all, [n]: { ...all[n], read: new Date(at).toISOString() } }; keep(KEY, next); return next; });
  const forgetOne = <V,>(all: Record<number, V>, n: number) => Object.fromEntries(Object.entries(all).filter(([k]) => +k !== n)) as Record<number, V>;
  const plansFor = (i: Item): RulePlan[] => {
    const pick = rulePicks[rulePickKey(i)];
    if (!rulesNow || !pick?.checked) return [];
    const offered = offers(i, rulesNow) ?? [];
    if (i.claude === "unsure" && (pick.mode === "known" || !offered.length)) {
      const words = pick.words.replace(/\s+/g, " ").trim();
      return words.length >= 10 ? [{ source: i.number, change: { known: i.number, words } }] : [];
    }
    return offered.map((kind) => ({ source: i.number, change: { kind, on: true } }));
  };
  const sentOf = (i: RuleItem): Decided => ({ i, said: saidOf(i, choices[i.number], b.at), rules: plansFor(i) });
  const send = async (list: Decided[], asked: number) => {
    const numbers = new Set(list.map((o) => o.said.number)), answersNow = new Map<number, Answer>(), work = async () => {
      await decide(asked, list.map((o) => o.said), (a, heard) => {
        answersNow.set(a.number, a);
        if (!alive.current) return;
        setSent((old) => old.map((s) => (s.said.number === a.number ? { ...s, answer: a, at: Date.now(), heard } : s)));
        const s = saidIn(list, a);
        told(a, list);
        if ("ok" in a) {
          setChoices((all) => { if (!isSent(all[a.number], s)) return all; const next = forgetOne(all, a.number); keep(KEY, next); return next; });
          setStay((all) => forgetOne(all, a.number));
          setRulePicks((all) => { const next = { ...all }; delete next[rulePickKey(list.find((o) => o.said.number === a.number)!.i)]; return next; });
        }
      });
      const works = distinctRules(list.flatMap((o) => o.rules)).filter((rule) => rule.sources.some((n) => { const answer = answersNow.get(n); return !!answer && "ok" in answer && answer.ok === "train"; }));
      for (const rule of works) {
        if (!alive.current) return;
        setRuleSent((old) => [...old.filter((r) => r.key !== rule.key), { ...rule, answer: null }]);
        const answer = await setRule(rule.change);
        if (alive.current) setRuleSent((old) => old.map((r) => r.key === rule.key ? { ...r, answer } : r));
      }
    };
    setSent((old) => [...list.map((o) => ({ ...o, answer: null, at: 0, heard: 0 })), ...old.filter((s) => !numbers.has(s.said.number))]);
    setSaid(""); setText(""); setStep(null);
    scrollTo({ top: 0 });
    await alone(work);
    again();
  };
  const shown = items.filter((i) => !filter || theirs(i)), decided = (i: Item) => answers(choices[i.number], i) && !!choices[i.number].choice;
  const me = may ? account!.who!.login : null, no = (i: Item) => barred(i, me, b.full);
  // The menus only hide rows. What somebody has chosen stays theirs, and Submit still counts it. A link to one row shows it whatever they say.
  const passing = shown.filter((i) => i.number === open || fits(i, filters, no));
  const inTab = (x: Tab) => passing.filter((i) => home(i) === x), mine = shown.filter((i) => home(i) === "person" || answered(i)), done = mine.filter(decided).length;
  const taken = (i: Item) => !!i.card?.recommendation && i.group === "decide" && !(doesOf(i.card.recommendation) === "go" && no(i));
  // What Submit can send now. The others still need a note to the author, or something that a Go can't get past.
  const sends = (i: Item) => { const does = doesOf(choices[i.number].choice); return does === "go" ? !no(i) : !toAuthor(choices[i.number].choice) || !!choices[i.number].note.trim() || i.author?.toLowerCase() === me?.toLowerCase(); }, stuck = may ? mine.filter((i) => decided(i) && !sends(i)) : [], ready = done - stuck.length;
  // The button names what it sends: "Submit: 8 Go, 1 No go".
  const does = mine.filter((i) => decided(i) && (!may || sends(i))).map((i) => doesOf(choices[i.number].choice)), tally = ([["go", "dev.decisions.choice.go"], ["not yet", "dev.choice.nogo"], ["no", "dev.decisions.choice.no"], [null, "dev.decisions.more"]] as const).flatMap(([x, k]) => { const n = does.filter((d) => d === x).length; return n ? [`${number(language, n)} ${t(k)}`] : []; });
  const says = tally.length ? t("dev.submit.what", { what: tally.join(" · ") }) : t("dev.submit.yes");
  // What a Go can't land yet comes last in its part. One that somebody opened or answered doesn't move.
  const last = (i: Item) => +(!stay[i.number] && !!no(i));
  const parts = SECTIONS.map((x) => ({ x, some: inTab("person").filter((i) => i.section === x).sort((a, b) => last(a) - last(b)) })).filter((p) => p.some.length), order = parts.flatMap((p) => p.some);
  const turn = (i: Item) => { hold(i); setPicked(tab); setOpen(open === i.number ? 0 : i.number); };
  // After a choice: the next one that still waits for one. Those that a maintainer has answered wait for their author, so the way doesn't lead into them.
  const next = (i: Item) => { setPicked(tab); setOpen(order.slice(order.indexOf(i) + 1).find((n) => !decided(n) && (n.section !== "answered" || i.section === "answered"))?.number ?? 0); };
  // To swipe through: those that nobody has answered, and last the ones that can't take a Go.
  const easy = order.filter((i) => i.section !== "answered"), deck = [...easy.filter((i) => !no(i)), ...easy.filter(no)], left = deck.filter((i) => !decided(i)).length;
  // Through history.pushState, because Next.js doesn't notice a plain link to #swipe: the next refresh would drop it from the address, and Back would leave the page.
  const swipe = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); history.pushState(null, "", "#swipe"); setSwiping(true); };
  const stop = () => { if (location.hash === "#swipe") history.replaceState(null, "", "#person"); setSwiping(false); };
  const mark = (i: Item, choice: string) => change(i, { sha: shaOf(i), card: cardKeyOf(i), head: i.head, choice, note: may ? noteFor(i, choice, choices[i.number]?.note ?? "") : choices[i.number]?.note ?? "" });
  const back = (n: number, before: Choice | undefined) => {
    setRulePicks((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith(`${n}@`))));
    setChoices((all) => { const next = before ? { ...all, [n]: before } : forgetOne(all, n); keep(KEY, next); return next; });
  };
  // A whole part at once, and back again. Its rows all show then, so that nobody marks what they can't see.
  // What stood beside a Go, such as "Don't ask me again", goes with it.
  const unrule = (s: Step) => { const gone = new Set(s.map((x) => String(x.n))); setRulePicks((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !gone.has(k.split("@")[0])))); };
  const run = (s: Step) => { unrule(s); for (const { n } of s) { const i = items.find((x) => x.number === n); if (i) { hold(i); look(i); } } setStep(s); setChoices((all) => { const next = stepped(all, s); keep(KEY, next); return next; }); };
  const whole = (x: string, { off, on }: { off: Item[]; on: Item[] }, go: boolean) => { setFull((all) => [...all, x]); setPicked(tab); setOpen(0); run(go ? goFor(off, choices, (i, o) => (may ? noteFor(i, o, choices[i.number]?.note ?? "") : choices[i.number]?.note ?? ""), (c) => keptOf(c, b)) : goOff(on, choices)); };
  const still = (step ?? []).filter((s) => isAfter(choices[s.n], s));
  const unstep = () => { if (step) { unrule(step); setChoices((all) => { const next = unstepped(all, step); keep(KEY, next); return next; }); } setStep(null); };
  const ask = () => setAsking(mine.filter((i) => decided(i) && sends(i)).map(sentOf));
  const take = () => setChoices((all) => {
    const next = { ...all };
    for (const i of mine) if (passing.includes(i) && i.card?.recommendation && taken(i) && !(answers(next[i.number], i) && next[i.number].choice)) next[i.number] = { sha: shaOf(i), card: cardKeyOf(i), head: i.head, read: b.at, main: b.queue.tip ?? "", choice: i.card.recommendation, note: may ? noteFor(i, i.card.recommendation, next[i.number]?.note ?? "") : next[i.number]?.note ?? "" };
    keep(KEY, next);
    return next;
  });
  const copy = async () => {
    const json = JSON.stringify(copied(b, mine, choices, filter || null, new Date()), null, 2);
    setText(json);
    try { await navigator.clipboard.writeText(json); setSaid("copied"); } catch { setSaid("manual"); }
  };
  const forget = () => { try { localStorage.removeItem(KEY); } catch { /* storage is blocked */ } setChoices({}); setRulePicks({}); setText(""); setSaid(""); setStep(null); };
  const main = may ? "submit" : account?.on && !account.who && b.queue.tip ? "signin" : "copy";
  const people = [...new Set([...b.trusted, ...b.items.flatMap((i) => i.assigned.map((a) => a.toLowerCase()))])].sort();
  const at = live?.at ?? b.queue.at, since = clock ? new Date(Math.max(clock, Date.parse(at))).toISOString() : at;
  const extra = landed.length - b.queue.merged.length, counts: Record<Shown, number> = { person: inTab("person").length, auto: inTab("auto").length, author: inTab("author").length, landed: b.queue.mergedCount + extra, all: passing.length + b.queue.mergedCount + extra };
  const runRules = async (key: string, changes: Parameters<typeof setRule>[0][]) => {
    setRuleActions((all) => ({ ...all, [key]: { busy: true } }));
    let failed = false, refused: Changed | null = null;
    for (const change of changes) { const answer = await setRule(change); if (!rulesChanged(answer)) { failed = true; refused = answer; break; } }
    if (!alive.current) return false;
    setRuleActions((all) => ({ ...all, [key]: failed ? { error: refused && "why" in refused && refused.why === "role" ? t("dev.cannot.role") : t("dev.rules.failed") } : { done: true } }));
    return !failed;
  };
  const undoRuleResult = async (rule: RuleResult) => {
    setRuleSent((all) => all.map((r) => r.key === rule.key ? { ...r, busy: true, error: "" } : r));
    const answer = await setRule(undoRule(rule.change));
    if (!alive.current) return;
    setRuleSent((all) => all.map((r) => r.key !== rule.key ? r : rulesChanged(answer) ? { ...r, busy: false, undone: true } : { ...r, busy: false, error: answer && "why" in answer && answer.why === "role" ? t("dev.cannot.role") : t("dev.rules.failed") }));
  };
  const writes = mayChoose(account?.who, rulesNow, false), rulesAllowed = mayChoose(account?.who, rulesNow) && !!account?.who?.may;
  const oneProps = (i: RuleItem) => ({ i, at, c: choices[i.number], set: (c: Choice) => change(i, c), now: rulesNow, writes, rulesAllowed, rule: rulePicks[rulePickKey(i)], setRule: (pick: RulePick) => setRulePicks((all) => ({ ...all, [rulePickKey(i)]: pick })) });
  const rows = (some: RuleItem[], automatic = false) => <ul>{some.map((i) => <Row key={i.number} {...oneProps(i)} open={open === i.number} stay={() => hold(i)} undone={undone} automatic={automatic} action={ruleActions[`first:${i.number}`]} first={() => void runRules(`first:${i.number}`, [{ first: i.number, on: true }]).then((moved) => { if (moved) setStay((all) => forgetOne(all, i.number)); })} />)}</ul>;
  const landedRows = (some: Merged[]) => <ul>{some.map((m) => <Done key={m.number} m={m} at={at} live={landedLive(m, live)} now={rulesNow} writes={writes} action={ruleActions[`next:${m.number}`]} next={(kinds) => void runRules(`next:${m.number}`, kinds.map((kind) => ({ kind, on: false })))} />)}</ul>;
  const nothing = <p className="rounded-xl border border-line bg-surface p-5 text-base">{t(filtering(filters) && tab !== "landed" ? "dev.filter.none" : tab === "person" ? "dev.decisions.none" : "dev.empty")}</p>;
  // How many a menu would leave, beside each of its lines, in the tab that is open and with the other menus as they are.
  const choose = (more: Partial<Filter>) => { setPicked(tab); setOpen(0); setStay({}); setFilters({ ...filters, ...more }); };
  const fitting = (more: Partial<Filter>) => number(language, shown.filter((i) => (tab === "all" || home(i) === tab) && fits(i, { ...filters, ...more }, no)).length);
  const box = "rounded-xl border border-line bg-surface px-5 py-2", itself = landed.filter((m) => m.how === "itself"), asked = landed.filter((m) => m.how !== "itself"), listed = how === "itself" ? itself : how === "asked" ? asked : landed;
  return (
    <div className="ph-no-capture grid grid-cols-1 gap-5">
      {(sent.length > 0 || ruleSent.length > 0) && <Happened sent={sent} rules={ruleSent} all={all} landed={landed} live={live} clock={clock} saw={(s) => saw(s.said.number, s.heard)} undone={(s, a) => { setSent((old) => old.map((x) => (x === s ? { ...x, answer: a, at: Date.now() } : x))); if (a) undone(a); again(); }} undoRuleResult={(rule) => void undoRuleResult(rule)} close={() => { setSent([]); setRuleSent([]); }} />}
      {asking && account?.who && <Confirm list={asking} me={account.who.login} now={rulesNow} needs={shown.filter((i) => home(i) === "person")} close={() => setAsking(null)} saw={(d, at) => saw(d.number, at)} told={(a) => told(a, asking)} undone={undone} send={(list, asked) => void send(list, asked)} />}
      {tab === "person" && left > 0 && <a href="#swipe" onClick={swipe} className={`hidden min-h-14 items-center justify-center text-lg no-underline max-sm:flex pointer-coarse:flex ${MAIN}`}>{t("dev.swipe", { n: number(language, left) })}</a>}
      <nav aria-label={t("dev.queue")} className="flex flex-wrap gap-2">
        {([...TABS, "all"] as const).map((x) => <a key={x} href={`#${x}`} aria-current={x === tab} className={PILL} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); history.pushState(null, "", `#${x}`); show(x); }}>{t(`dev.tab.${x}`)} <b className="font-normal opacity-70">{number(language, counts[x])}</b></a>)}
      </nav>
      <div className="grid grid-cols-2 gap-2 text-[15px] sm:flex sm:flex-wrap sm:items-center">
        <select id="show" className={MENU} aria-label={t("dev.decisions.who")} value={filter} onChange={(e) => { setWho(e.target.value); setPicked(tab); setOpen(0); keep(WHO, e.target.value); }}>
          <option value="">{t("dev.decisions.who")} {t("dev.decisions.everyone")}</option>
          {people.map((p) => <option key={p} value={p}>{t("dev.decisions.mine", { who: p })}</option>)}
        </select>
        {tab !== "landed" && <>
          <select className={MENU} aria-label={t("dev.filter.kind")} value={filters.kind} onChange={(e) => choose({ kind: e.target.value as Kind | "" })}>
            <option value="">{t("dev.filter.kind")}</option>
            {KINDS.map((k) => <option key={k} value={k}>{t(`dev.kind.${k}`)} ({fitting({ kind: k })})</option>)}
          </select>
          <select className={MENU} aria-label={t("dev.filter.claude")} value={filters.claude} onChange={(e) => choose({ claude: e.target.value as Claude | "" })}>
            <option value="">{t("dev.filter.claude")}</option>
            {SAYS.map((k) => <option key={k} value={k}>{t("dev.claude")} {t(`dev.claude.${k}`)} ({fitting({ claude: k })})</option>)}
          </select>
          <button type="button" aria-pressed={filters.go} className={`${MENU} cursor-pointer aria-pressed:border-link aria-pressed:text-link`} onClick={() => choose({ go: !filters.go })}>{filters.go && "✓ "}{t("dev.filter.go")} <span className="opacity-70">{fitting({ go: true })}</span></button>
        </>}
        {filtering(filters) && <button type="button" className="min-h-11 px-2 text-start text-muted underline" onClick={() => { choose(ALL); focus("#show"); }}>{t("dev.filter.clear")}</button>}
        <p className="flex items-baseline gap-2 text-muted max-sm:col-span-2 sm:ms-auto"><span aria-hidden="true" className={`size-[9px] shrink-0 rounded-full ${live && !down ? "bg-good" : "bg-muted"}`} />{t(live && !down ? "dev.live" : "dev.live.old", { ago: `\u2068${ago(language, at, since)}\u2069` })}</p>
      </div>
      {(rulesNow || (rulesOff && account?.who)) && <p className="-mt-3 text-base"><a className={LINK} href={addressIn(language, "/dev/queue/rules")}>{t("dev.rules")}</a>{rulesOff && <span className="text-muted"> · {t("dev.rules.off")}</span>}</p>}
      {b.cut && <p className="text-base text-muted"><T k="dev.decisions.cut" /></p>}
      {(tab === "landed" || tab === "all") && <Main q={b.queue} />}
      {tab === "auto" && inTab("auto").length > 0 && <p className="text-base text-muted">{t("dev.auto")}</p>}
      {swiping && <Swipe order={deck} find={(n) => items.find((i) => i.number === n)} choices={choices} can={(i) => (no(i) ? "no" : goOf(i) ? "yes" : "which")} set={mark} back={back} done={ready} says={says} submit={may && !sending ? () => { stop(); ask(); } : null} close={stop}
        line={(i) => { const x = no(i); return x ? <span className="text-unsure"><NoGo no={x} /></span> : <Line i={i} now={rulesNow} />; }} word={(i) => <Voice i={i} />} mark={(i) => (decided(i) ? <Chosen o={choices[i.number].choice} /> : null)}
        sheet={(i, all, next) => <>{all && <><Facts i={i} at={at} /><Why i={i} now={rulesNow} /></>}<Body {...oneProps(i)} no={no(i)} next={next} brief={!all} />{all && <p><a className={LINK} href={`${REPO}/pull/${i.number}`} target="_blank" rel="noopener noreferrer">{t("dev.submit.see")}</a></p>}</>} />}
      {tab === "person" && (order.length ? parts.map(({ x, some }) => {
        // Only the first rows show, and in the two parts that are ready only those that can get a Go. What somebody opened or answered always does.
        const easy = x === "ready" || x === "go", rows = some.filter((i, n) => (n < FIRST && !(easy && no(i))) || full.includes(x) || open === i.number || !!stay[i.number] || answered(i)), part = partOf(some.filter((i) => fits(i, filters, no)), choices, no, seen);
        return (
        <section key={x} className="grid grid-cols-1 gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-5">
            <h2 id={`part-${x}`} className="text-2xl font-semibold">{t(`dev.part.${x}`)} <span className="text-muted">{number(language, some.length)}</span></h2>
            {easy && <Whole part={`part-${x}`} off={part.off.length} on={part.on.length} skipped={part.skipped} all={(go) => whole(x, part, go)} />}
          </div>
          {rows.length > 0 && <ul className="grid grid-cols-1 gap-3">{rows.map((i) => { const box = boxOf(i, choices[i.number], no(i), seen[i.number]); return <Card key={i.number} {...oneProps(i)} open={open === i.number} turn={() => turn(i)} next={() => next(i)} no={no(i)} box={box} pick={(o) => mark(i, o)} />; })}</ul>}
          {rows.length < some.length && <button type="button" className="min-h-11 justify-self-start px-1 text-base font-medium text-link" onClick={() => { const n = some.find((i) => !rows.includes(i))!.number; setFull([...full, x]); focus(`#pr-${n} h3 button`); }}>{t("dev.batch.more", { n: number(language, some.length - rows.length) })}</button>}
        </section>
        );
      }) : nothing)}
      {(tab === "auto" || tab === "author") && (inTab(tab).length ? <div className={box}>{rows(inTab(tab), tab === "auto")}</div> : nothing)}
      {tab === "landed" && (
        <>
          <div className="flex flex-wrap gap-2">
            {([["itself", itself], ["asked", asked]] as const).map(([x, some]) => <button key={x} type="button" aria-current={how === x} className={`${PILL} cursor-pointer`} onClick={() => setHow(how === x ? "" : x)}>{t(`dev.landed.${x}`)} <b className="font-normal opacity-70">{number(language, some.length)}</b></button>)}
          </div>
          {b.queue.mergedCount > b.queue.merged.length && <p className="text-sm text-muted">{t("dev.newest", { count: number(language, b.queue.merged.length) })}</p>}
          {listed.length ? <div className={box}>{landedRows(listed)}</div> : nothing}
        </>
      )}
      {tab === "all" && TABS.map((x) => (
        <section key={x} className="grid grid-cols-1 gap-3">
          <h2 className="text-2xl font-semibold">{t(`dev.tab.${x}`)} <span className="text-muted">{number(language, counts[x])}</span></h2>
          {counts[x] > 0 && <div className={box}>{x === "landed" ? landedRows(landed) : rows(inTab(x), x === "auto")}</div>}
        </section>
      ))}
      {said === "manual" && <textarea readOnly dir="ltr" className="h-64 w-full rounded-lg border border-line bg-surface p-3 font-mono text-sm" value={text} onFocus={(e) => e.target.select()} aria-label={t("dev.decisions.manual")} />}
      {mine.length > 0 && (tab === "person" || done > 0) && (
        <div className="fixed inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-center gap-x-3 border-t border-line bg-surface px-4 py-3 text-base max-sm:justify-between max-sm:py-1.5">
          <span className={`text-muted sm:min-w-36 ${still.length ? "max-sm:sr-only" : ""}`}><span className="max-sm:sr-only">{t("dev.decisions.decided", { done: number(language, done), all: number(language, mine.length) })}</span><span className="sm:hidden" aria-hidden="true">{number(language, done)}/{number(language, mine.length)}</span></span>
          {still.length > 0 && <span role="status" className="flex items-center gap-1"><span className="max-sm:sr-only">{t(still[0].after.choice ? "dev.batch.done" : "dev.submit.taken", { n: number(language, still.filter((s) => !s.after.choice || items.some((i) => i.number === s.n && decided(i))).length) })}</span><button type="button" className="min-h-11 px-2 font-medium text-link underline" onClick={() => { unstep(); focus("#more"); }}>{t("dev.swipe.undo")}</button></span>}
          {/* One line: the rest is behind a button. */}
          <div className={`order-last w-full flex-wrap justify-center gap-x-4 max-sm:justify-start ${more ? "flex" : "hidden"}`}>
            {mine.some((i) => taken(i) && passing.includes(i)) && <button type="button" className={`max-sm:min-h-11 max-sm:border-0 max-sm:px-0 ${SECOND}`} onClick={take}><T k="dev.decisions.take" /></button>}
            {main !== "copy" && <button type="button" className="order-3 min-h-11 px-2 text-muted underline max-sm:px-0" onClick={copy}><T k="dev.decisions.copy" /></button>}
            {Object.keys(choices).length > 0 && <button type="button" className="order-3 min-h-11 px-2 text-muted underline max-sm:px-0" onClick={forget}><T k="dev.decisions.forget" /></button>}
          </div>
          {stuck.length > 0 && <button type="button" className="min-h-11 px-2 text-unsure underline max-sm:px-0" onClick={() => { const [first] = stuck; hold(first); setFilters(ALL); setPicked("person"); setOpen(first.number); setTimeout(() => (document.querySelector(`#pr-${first.number} textarea`) ?? document.getElementById(`pr-${first.number}`))?.scrollIntoView({ block: "center" }), 50); }}>{t("dev.submit.stuck", { n: number(language, stuck.length) })}</button>}
          <div className="flex items-center gap-1">
            {main === "submit" ? <button type="button" className={`min-h-11 ${MAIN}`} disabled={!ready || sending} onClick={ask}>{says}</button>
              : main === "signin" ? <SignIn className={`flex min-h-11 items-center gap-2 no-underline ${MAIN}`}><svg className="max-sm:hidden" width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden><path d={GITHUB} /></svg>{t("dev.submit.signin")}</SignIn>
              : <button type="button" className={`min-h-11 ${MAIN}`} onClick={copy}><T k="dev.decisions.copy" /></button>}
            <button id="more" type="button" aria-expanded={more} aria-label={t("dev.decisions.more")} title={t("dev.decisions.more")} className="flex size-11 items-center justify-center text-xl text-muted" onClick={() => setMore(!more)}>⋯</button>
          </div>
          {said && <span role="status" className="order-last w-full text-center text-sm">{t(said === "copied" ? "dev.decisions.copied" : "dev.decisions.manual")}</span>}
        </div>
      )}
    </div>
  );
}
