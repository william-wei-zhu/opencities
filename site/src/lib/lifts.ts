import { goOf, withoutGo, type Answer, type Outcome, type Release } from "./decide.ts";
import { barred, canRelease, cardKeyOf, type Choice, type Item, type Review } from "./decisions.ts";

type Board = { at: string; queue: Pick<Review["queue"], "tip">; full: string[] };
export type Lift = { number: number; by: string; event: string; record: string; head: string; card: string; approve: boolean; choice: string; read: string; main: string };

export const holdNote = (i: Item) => i.hold && i.record?.event === i.hold.id ? i.record : null;
const choiceFor = (i: Item, b: Board, me: string | null, approve: boolean) => i.state !== "hold" || !i.hold || i.cleared || !canRelease(i, me, b.full) ? null
  : !approve ? "Go" : b.queue.tip && !barred({ ...i, state: "reviewer" }, me, b.full) ? goOf(i) : null;

/** What the reader saw when they chose, not what a newer board says. */
export function liftOf(i: Item, b: Board, me: string | null, approve: boolean): Lift | null {
  const choice = choiceFor(i, b, me, approve);
  return me && i.hold && choice ? { number: i.number, by: me, event: i.hold.id, record: holdNote(i)?.key ?? "", head: i.head, card: cardKeyOf(i), approve, choice, read: b.at, main: b.queue.tip ?? "" } : null;
}

export const keepsLift = (l: Lift, i: Item | undefined, b: Board, me: string | null): boolean => !!i && i.number === l.number && me === l.by && i.head === l.head && i.hold?.id === l.event
  && (holdNote(i)?.key ?? "") === l.record && cardKeyOf(i) === l.card && choiceFor(i, b, me, l.approve) === l.choice;

export const releaseFor = ({ number, by, head, card, choice, read, main, event, record, approve }: Lift, confirmed: boolean): Release => ({
  decision: { number, head, sha: head, card, choice, read, main, note: "" }, by, event, record, approve, confirmed,
});

export type Held = { lift: Lift; i: Item };
export function heldPicks(picks: Record<number, Lift>, items: ReadonlyMap<number, Item>, only?: number): Held[] {
  return (only === undefined ? Object.values(picks) : [picks[only]]).flatMap((lift) => { const i = lift && items.get(lift.number); return i ? [{ lift, i }] : []; });
}

export function afterBack(all: Record<number, Choice>, a: Answer): Record<number, Choice> {
  const had = all[a.number];
  if (!had || !("ok" in a) || a.ok !== "back") return all;
  const next = withoutGo(had);
  return next === had ? all : { ...all, [a.number]: next };
}

/** Releases count in Submit's progress, but never make an ordinary decision wait for Undo. */
export function submitProgress(sent: { answer: Answer | null; wrote?: boolean }[], releases: (Outcome | null)[], finishingOrdinary: boolean) {
  return { ordinaryBusy: finishingOrdinary || sent.some((s) => !s.answer), done: sent.filter((s) => s.answer || s.wrote).length + releases.filter(Boolean).length, total: sent.length + releases.length };
}
