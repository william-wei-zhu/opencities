import { checkApproaches } from "../../packages/opencities/src/check-district.mjs";

/** Apply the authored grade only to an exact source deck. Reject stale alignments on rebuild. */
export function joinApproaches(decks, entries) {
  checkApproaches(decks, entries);
  const matches = entries.map(({ source, replacement }) => {
    const deck = decks.find(row => row.length === source.length && row.every((v, i) => v === source[i]));
    return [deck, replacement];
  });
  for (const [deck, row] of matches) deck.splice(0, deck.length, ...row);
}
