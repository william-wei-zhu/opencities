import Link from "next/link";
import { fullName, type Listed, placeIn } from "@/lib/brand";
import { whole } from "@/lib/find";
import { addressIn, type Key, type Language, textIn, type Words } from "@/lib/language";
import { Game } from "./game";
import { Header } from "./header";

/** One of the pages that open beside the map. */
export type MapPageName = "use" | "explore" | "contribute";

/**
 * What the map pages say before their scripts run: the same words as the panel that replaces it.
 * Visitors see it while the map loads, and search engines and agents that don't run scripts read it.
 */
export async function Plain({ places, id, page, language = "en" }: { places: Listed[]; id?: string; page?: MapPageName; language?: Language }) {
  const words: Words = (await import(`../i18n/${language}.json`)).default, { t, count } = textIn(words, language), at = id && places.find((p) => p.id === id);
  const title = page === "use" ? t("use") : page === "contribute" ? t("contribute") : page === "explore" ? count("explore.title", whole(places).length) : at ? fullName(placeIn(at, language)) : t("tagline");
  const links: [string, string][] = [["/explore", count("explore.title", whole(places).length)], ["/use", t("use")], ["/contribute", t("contribute")], ["/about", t("footer.about")]];
  return (
    <div className="flex h-dvh flex-col">
      <Header />
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5 lg:w-[430px] lg:border-r lg:border-line rtl:lg:self-end">
        <div className="mx-auto grid max-w-xl gap-4">
          <h1 className="text-[clamp(1.6rem,5.2vw,2.2rem)] leading-[1.08]">{title}</h1>
          <p className="text-lg">{t("intro.what")}</p>
          <nav><ul className="grid gap-1 text-lg">{links.filter(([to]) => to !== `/${page}`).map(([to, name]) => <li key={to}><Link href={to === "/about" ? to : addressIn(language, to)} className="font-medium text-link hover:underline">{name}</Link></li>)}</ul></nav>
          {page === "use" && <Game t={(k: Key) => t(k)} />}
        </div>
      </main>
    </div>
  );
}
