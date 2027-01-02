import { REPO } from "@/lib/brand";
import { EXAMPLES, GAME, INSTALL } from "@/lib/game";
import type { Key } from "@/lib/language";

/** How to start a game in a real city. The same words on the server, for whoever reads the page before its scripts run, and in the panel. */
export const Game = ({ t }: { t: (key: Key) => string }) => (
  <section className="grid gap-3 border-t border-line pt-5">
    <h2 className="text-3xl leading-none">{t("game.title")}</h2>
    <p className="text-lg">{t("game.text")}</p>
    <pre dir="ltr" className="overflow-x-auto rounded-lg bg-ink/5 p-3 text-sm"><code>{INSTALL}</code></pre>
    <pre dir="ltr" className="overflow-x-auto rounded-lg bg-ink/5 p-3 text-sm"><code>{GAME}</code></pre>
    <p className="text-lg">{t("game.more")}</p>
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-lg">
      {EXAMPLES.map((e) => <li key={e.path}><a href={`${REPO}/tree/main/${e.path}`} className="font-medium text-link hover:underline">{e.name}</a></li>)}
    </ul>
  </section>
);
