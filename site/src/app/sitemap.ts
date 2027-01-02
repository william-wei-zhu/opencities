import type { MetadataRoute } from "next";
import { SITE } from "@/lib/brand";
import { addressIn, MAPS, OTHERS, pathOf } from "@/lib/language";
import { allPlaces } from "@/lib/places";

const everywhere = (rest: string) => ({ languages: Object.fromEntries(OTHERS.map((l) => [l, `${SITE}${addressIn(l, rest)}`])) });

/** The home page, the map's pages and every place, each with its address in the other languages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const places = await allPlaces(), rests = ["/", ...MAPS.map((m) => `/${m}`), ...places.map((p) => pathOf(p.id))];
  return [...rests.map((rest) => ({ url: `${SITE}${rest === "/" ? "" : rest}`, alternates: everywhere(rest) })), ...["/about", "/contributors", "/privacy"].map((rest) => ({ url: `${SITE}${rest}` }))];
}
