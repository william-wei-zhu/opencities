"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { Header } from "@/components/header";
import { T, useText } from "@/components/text";
import { REPO } from "@/lib/brand";
import { addressIn, DEV, localeOf, type Key, type Language } from "@/lib/language";
import type { DevPage } from "@/lib/meta";
import { type Queue, type QueuePull, type Result, STATES, type Why } from "@/lib/queue";

// The row that leads from one project page to the next, and the words and pictures of /dev, /dev/queue and /dev/metrics. The pages read GitHub on the server and hand over plain data, so nothing here asks GitHub.

const LINK = "font-medium text-link underline", CARD = "grid gap-3 rounded-xl border border-line bg-surface p-5";
const MARK: Record<Result, string> = { pass: "✓", fail: "✗", wait: "…", none: "–" };
const TONE: Record<Result, string> = { pass: "text-good", fail: "text-bad", wait: "text-muted", none: "text-muted" };
const CLAUDE: Record<QueuePull["claude"], string> = { pass: "text-good", fail: "text-bad", unsure: "text-unsure", reading: "", none: "" };
const number = (language: Language, n: number, digits = 0) => new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: digits }).format(n);
/** How long before `at`, as "3 days ago" in the visitor's language. Counted from when GitHub was asked, so the server and the browser say the same. */
function ago(language: Language, from: string, at: string) {
  const s = (Date.parse(at) - Date.parse(from)) / 1000, say = new Intl.RelativeTimeFormat(localeOf(language), { numeric: "auto" });
  return s < 3600 ? say.format(-Math.round(s / 60), "minute") : s < 86400 ? say.format(-Math.round(s / 3600), "hour") : say.format(-Math.round(s / 86400), "day");
}
/** A moment in UTC, so it reads the same wherever the page is made. */
const when = (language: Language, at: string) => new Intl.DateTimeFormat(localeOf(language), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(at)) + " UTC";
const user = (login: string) => <a className={LINK} href={`https://github.com/${login}`} target="_blank" rel="noopener noreferrer">{login}</a>;

/** Every project page, by the last part of its path. The links are ordinary ones, because /dev/decisions has its own rule for pictures, and a browser keeps the rule of the page it loaded. */
const ALL = DEV.map((path) => ({ path: `/${path}`, page: (path === "dev" ? "all" : path.slice(4)) as DevPage }));
/** The site's header, with a row that leads to every project page. */
export function DevHeader({ page }: { page: DevPage }) {
  const { t, language } = useText(), row = useRef<HTMLElement>(null);
  // On a narrow phone the row can be wider than the screen, so slide it sideways until this page's own name shows.
  useEffect(() => {
    const own = row.current?.querySelector("[aria-current]");
    if (!row.current || !own) return;
    const r = row.current.getBoundingClientRect(), o = own.getBoundingClientRect();
    row.current.scrollLeft += Math.max(0, o.right - r.right) + Math.min(0, o.left - r.left);
  }, [language]);
  return (
    <>
      <Header github={false} />
      <nav ref={row} aria-label={t("dev.all")} className="flex overflow-x-auto border-b border-line bg-page px-2 text-base whitespace-nowrap sm:px-3">
        {ALL.map((d) => <a key={d.page} href={addressIn(language, d.path)} aria-current={d.page === page ? "page" : undefined} className="-mb-px flex min-h-11 items-center border-b-2 border-transparent px-2 text-muted hover:text-ink sm:px-3 aria-[current=page]:border-ink aria-[current=page]:font-medium aria-[current=page]:text-ink">{t(`dev.${d.page}`)}</a>)}
      </nav>
    </>
  );
}
/** What /dev shows: every other project page, with what it is for. */
export function DevPages() {
  const { t, language } = useText();
  return <ul className="grid gap-4">{ALL.filter((d) => d.page !== "all").map((d) => <li key={d.page} className={CARD}><h2 className="text-2xl font-semibold"><a className={LINK} href={addressIn(language, d.path)}>{t(`dev.${d.page}`)}</a></h2><p><T k={`dev.${d.page}.about`} /></p></li>)}</ul>;
}

export function Down({ k }: { k: "dev.down" | "dev.token" }) { return <p className="rounded-xl border border-line bg-surface p-5"><T k={k} /></p>; }

function WhyIs({ why }: { why: Why }) {
  const { t } = useText();
  return "who" in why ? <T k={`dev.why.${why.k}`} values={{ who: why.who }} /> : <>{t(`dev.why.${why.k}` as Key, "name" in why ? { name: `\u2068${t(`dev.check.${why.name}` as Key)}\u2069` } : {})}</>;
}
/** One pull request in two lines: its title, then everything else, so the page answers what needs a person at a glance. */
function Pull({ p, at }: { p: QueuePull; at: string }) {
  const { t, language } = useText();
  return (
    <li className="grid grid-cols-1 gap-0.5 border-b border-line py-2 last:border-0">
      <div className="flex items-baseline gap-x-2">
        <a className={LINK} href={`${REPO}/pull/${p.number}`} target="_blank" rel="noopener noreferrer" dir="ltr">#{p.number}</a>
        <span className="min-w-0 flex-1 truncate font-medium" dir="auto" title={p.title || undefined}>{p.title}</span>
      </div>
      <p className="flex flex-wrap items-baseline gap-x-3 text-sm text-muted">
        <span>{t(`dev.kind.${p.kind}`)} · {ago(language, p.created, at)}{p.author && <> · {user(p.author)}</>}</span>
        <span>{p.checks.map((c) => <span key={c.name} className="me-2" title={t(`dev.result.${c.result}`)}><span className={TONE[c.result]}>{MARK[c.result]}</span>{t(`dev.check.${c.name}` as Key)}</span>)}</span>
        <span>{t("dev.claude")} <span className={CLAUDE[p.claude]}>{t(`dev.claude.${p.claude}`)}</span></span>
        {p.labels.filter((l) => l !== "hold").map((l) => <span key={l} className="rounded-full border border-line px-2" dir="ltr">{l}</span>)}
        {p.why.length > 0 && <span className="text-ink">{p.why.map((w, i) => <span key={i}>{i > 0 && " · "}<WhyIs why={w} /></span>)}</span>}
        {p.assigned.length > 0 && <span>{t("dev.assigned")} {p.assigned.map((a, i) => <span key={a}>{i > 0 && ", "}{user(a)}</span>)}</span>}
      </p>
    </li>
  );
}

/** A group that folds away. Those that wait for a maintainer start open, and a link to its name opens it. */
function Group({ id, title, n, open, children }: { id: string; title: string; n: number; open: boolean; children: ReactNode }) {
  const { language } = useText();
  return (
    <details id={id} open={open} className="group scroll-mt-20 rounded-xl border border-line px-4">
      <summary className="cursor-pointer py-3 text-xl font-semibold">{title} <span className="text-muted">{number(language, n)}</span></summary>
      {children}
    </details>
  );
}
/** The states a maintainer acts on. The others wait for the author, or for nobody. */
const MINE = new Set(["train", "ready", "reviewer"]);

export function QueueView({ q }: { q: Queue }) {
  const { t, count, language } = useText();
  return (
    <>
      <p className="text-base text-muted">{t("dev.read", { when: `\u2068${when(language, q.at)}\u2069` })}</p>
      {q.more && <p>{t("dev.partial", { count: number(language, q.pulls.length) })}</p>}
      <div className={CARD}>
        <p>{q.main ? <><span className={TONE[q.main.result]}>{MARK[q.main.result]}</span> {t(`dev.main.${q.main.result === "none" ? "wait" : q.main.result}`)} <a className={LINK} href={`${REPO}/commit/${q.main.sha}`} target="_blank" rel="noopener noreferrer" dir="ltr">{q.main.sha.slice(0, 7)}</a></> : t("dev.main.none")}{q.running && <> · {t("dev.main.running")}</>}</p>
        {q.behind !== null && <p>{count("dev.behind", q.behind)}</p>}
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          {STATES.map((s) => <a key={s} className="text-ink no-underline hover:underline" href={`#${s}`}>{t(`dev.state.${s}`)}: <b className={MINE.has(s) ? "text-link" : ""}>{number(language, q.pulls.filter((p) => p.state === s).length)}</b></a>)}
          <a className="text-ink no-underline hover:underline" href="#merged">{t("dev.merged")}: <b>{number(language, q.mergedCount)}</b></a>
        </p>
      </div>
      {STATES.map((s) => {
        const some = q.pulls.filter((p) => p.state === s);
        return some.length > 0 && <Group key={s} id={s} title={t(`dev.state.${s}`)} n={some.length} open={MINE.has(s)}><ul>{some.map((p) => <Pull key={p.number} p={p} at={q.at} />)}</ul></Group>;
      })}
      <Group id="merged" title={t("dev.merged")} n={q.mergedCount} open={false}>
        {q.mergedCount > q.merged.length && <p className="text-sm text-muted">{t("dev.newest", { count: number(language, q.merged.length) })}</p>}
        <ul>{q.merged.map((m) => (
          <li key={m.number} className="flex items-baseline gap-x-2 border-b border-line py-1.5 text-sm last:border-0">
            <a className={LINK} href={`${REPO}/pull/${m.number}`} target="_blank" rel="noopener noreferrer" dir="ltr">#{m.number}</a>
            <span className="min-w-0 flex-1 truncate" dir="auto" title={m.title || undefined}>{m.title}</span>
            <span className="shrink-0 text-muted">{ago(language, m.at, q.at)}{m.author && <> · {user(m.author)}</>}</span>
          </li>
        ))}</ul>
      </Group>
      <p className="text-base text-muted"><T k="dev.queue.note" /></p>
    </>
  );
}

/** When GitHub was asked. */
export function Read({ at }: { at: string }) { const { t, language } = useText(); return <p className="text-base text-muted">{t("dev.read", { when: `\u2068${when(language, at)}\u2069` })}</p>; }
