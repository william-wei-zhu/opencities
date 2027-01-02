# Hearts and visitors

Whoever builds a place should see that people enjoy it. So the name over a map has a heart to tap, the total, who built the place, and how many people explored it this week. Nobody needs an account.

![A name, a heart with its total, who built it and the visitors of this week](hearts.jpg)

## What everyone sees

- **The heart** is there from the start. Its total shows from 3 hearts, and this week's visitors from 10 (`FROM` in `site/src/lib/love.ts`), because a smaller number only looks lonely
- **One heart for each place in a browser.** Another tap takes it back
- **"Built by"** names the person who added the place, and how many more people built there. It opens the list of them
- **A visitor** is a browser that moved the map or roamed on that day. Only opening a page doesn't count. Someone who comes on three days of a week counts three times
- While someone roams, only the name and the heart stay

A place's answer is up to five minutes old, and one answer serves everybody.

## What builders see

![Someone's page with the hearts and visitors of their place](hearts-page.jpg)

- **Their page,** at `/contributors#username`, lists the places they added or built in, those they added first, with the hearts and this week's visitors of each. The same small numbers stay out, and a page with nothing to say shows nothing. An answer is up to an hour old
- **A note on GitHub** when a place reaches a milestone. See below

### Milestones

At 100, 1,000 and 10,000 hearts (`MILESTONES` in `site/src/lib/love.ts`), whoever put the place on the map gets one comment on the pull request that added it. GitHub sends them an email, so we need no address.

- **Once for each milestone.** A hidden mark in the comment says which one it was, so hearts that are taken back and given again don't repeat it. A place that passed two at once gets only the bigger one
- **At most 10 in one run.** The rest wait for the next day
- **Nobody is told** about a pull request that was taken back, or a place that came without one
- **It is off** until the repository variable `MILESTONES` is `on`. Until then the daily job only says what it would write. Try it with `node site/scripts/milestones.mjs`

## What is stored

| List | What it holds |
| --- | --- |
| `loves` | One document for each heart: the place and when, under a random id that the browser made for it. Deleted when the heart is taken back |
| `hearts` | The total of each place. It changes together with `loves`, or not at all |
| `visits` | How many visitors a place had on one day. Deleted after about a week, by the same daily job as old city requests |
| `limits` | How often a connection sent something, under a code made from its address. It is shared with the [reports](reports.md) and deleted after a day |

The browser keeps which hearts it gave and which places it explored today.

One connection can give or take back 60 hearts in an hour, and give one place 10 in a day, because homes and schools share a connection. It counts as at most 20 visitors of one place in a day. These limits stop a flood, not somebody who really wants to cheat, so never give anything away for hearts.

## Where things are

| Part | File |
| --- | --- |
| The name, the heart and the line under it | `site/src/components/love.tsx` |
| What a page may send, when a number shows, and what the browser remembers | `site/src/lib/love.ts` |
| Someone's own numbers on their page | `Thanks` in `site/src/components/love.tsx`, and `site/src/app/api/love/by` |
| The notes on GitHub | `site/scripts/milestones.mjs` and `.github/workflows/milestones.yml` |
| Taking, counting and deleting, and the limits | `site/src/lib/hearts.ts` and `site/src/app/api/love` |

## What to keep

- **Nothing says who gave a heart or who came,** and nothing about it goes into logs
- **No ranking by hearts.** They thank people, and a small town shouldn't lose against Paris
- **The browser never talks to the database.** `firestore.rules` refuses everyone

If you change what is stored, or what a page shows, change `privacy.love` in every language too.

## Settings

Hearts are there wherever the site has a database, as for the [reports](reports.md#settings). Forks and local copies have none, so they show only the name and who built the place.

## Trying it without real services

```sh
gcloud emulators firestore start --host-port=127.0.0.1:8085
FIRESTORE_PROJECT=demo-test FIRESTORE_HOST=http://127.0.0.1:8085 npm run dev
```
