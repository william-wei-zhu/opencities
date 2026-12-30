import { doesOf, goOf, type No } from "./decide.ts";
import { answers, cardKeyOf, shaOf, type Choice, type Item } from "./decisions.ts";
import type { Claude, Kind } from "./queue.ts";

// The boxes and filters of /dev/queue: which rows can be marked as Go with a tick, one or a whole part at once, and which rows show.
// A tick only marks, exactly as a swipe or a choice on the card does. Nothing goes to GitHub before Submit, which asks again.

type Choices = Record<number, Choice | undefined>;
type Barred = (i: Item) => No | null;
/** What somebody sees when they open one: its newest commit and its card. */
export const versionOf = (i: Item) => `${i.head} ${cardKeyOf(i)}`;
/** The version of each one that somebody opened or marked last on this page. */
export type Seen = Record<number, string>;
/**
 * The box beside a row. `on` and `off` can be changed with a tick. The others can't: `no` has something in the way of a Go, `which` has a card with more than one Go,
 * or none, `other` is already sent back or closed, and `moved` has changed since somebody answered or opened it, so they have to open it and look again.
 */
export type Box = "on" | "off" | "no" | "which" | "other" | "moved";
export function boxOf(i: Item, c: Choice | undefined, no: No | null, seen?: string): Box {
  if (c?.choice) return !answers(c, i) ? "moved" : doesOf(c.choice) === "go" ? "on" : "other";
  if (seen && seen !== versionOf(i)) return "moved";
  return no ? "no" : goOf(i) ? "off" : "which";
}
/** What the box over a part covers: those that a tick would mark, and those that are marked. The rest stays as it is. */
export function partOf(items: Item[], choices: Choices, no: Barred, seen: Seen = {}): { off: Item[]; on: Item[]; skipped: number } {
  const box = (x: Box) => items.filter((i) => boxOf(i, choices[i.number], no(i), seen[i.number]) === x), off = box("off"), on = box("on");
  return { off, on, skipped: items.length - off.length - on.length };
}

/** What one tick over a part did, to take it back: what each one had before, and what it has since. */
export type Step = { n: number; before: Choice | undefined; after: Choice }[];
/** A Go for each of them, on the very commit and card that are on the page. `note` says which note goes with it, and `keep` adds when the page was read. */
export const goFor = (items: Item[], choices: Choices, note: (i: Item, choice: string) => string, keep: (c: Choice) => Choice): Step => items.flatMap((i) => {
  const choice = goOf(i);
  return choice ? [{ n: i.number, before: choices[i.number], after: keep({ sha: shaOf(i), card: cardKeyOf(i), head: i.head, choice, note: note(i, choice) }) }] : [];
});
/** Their Go taken off again. The notes stay. */
export const goOff = (items: Item[], choices: Choices): Step => items.flatMap((i) => { const c = choices[i.number]; return c ? [{ n: i.number, before: c, after: { ...c, choice: "" } }] : []; });
const put = (all: Record<number, Choice>, some: [number, Choice | undefined][]) => {
  const next = { ...all };
  for (const [n, c] of some) if (c) next[n] = c; else delete next[n];
  return next;
};
export const stepped = (all: Record<number, Choice>, step: Step) => put(all, step.map((s) => [s.n, s.after]));
/** Whether one is still as the step left it. */
export const isAfter = (a: Choice | undefined, { after: b }: Step[number]) => !!a && a.sha === b.sha && a.head === b.head && a.card === b.card && a.choice === b.choice && a.note === b.note;
/** The whole step taken back. One that somebody has changed since keeps what they chose. */
export const unstepped = (all: Record<number, Choice>, step: Step) => put(all, step.filter((s) => isAfter(all[s.n], s)).map((s) => [s.n, s.before]));

/** What the menus over the list ask for. Nothing chosen shows everything. */
export type Filter = { kind: Kind | ""; claude: Claude | ""; go: boolean };
export const ALL: Filter = { kind: "", claude: "", go: false };
export const filtering = (f: Filter) => !!f.kind || !!f.claude || f.go;
/** Whether one shows. `go` leaves out what can't get a Go yet. */
export const fits = (i: Item, f: Filter, no: Barred) => (!f.kind || i.kind === f.kind) && (!f.claude || i.claude === f.claude) && (!f.go || !no(i));

/** So many rows of a part show at first. */
export const FIRST = 6;
