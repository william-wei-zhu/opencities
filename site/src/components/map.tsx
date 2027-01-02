import { Suspense } from "react";
import { firstFiles } from "opencities/opening";
import { dailyOf } from "@/lib/daily";
import { early } from "@/lib/early";
import { allPlaces, placeFile } from "@/lib/places";
import { Plain, type MapPageName } from "./plain";
import { Start } from "./start";
import type { Language } from "@/lib/language";

/** The page with the map. `id` is the place in the address, if there is one. `away` is for pages that cover the map, which don't need it yet. `page` and `language` are what the address names, for the words shown before the scripts run. */
export async function MapPage({ id, away = false, page, language }: { id?: string; away?: boolean; page?: MapPageName; language?: Language }) {
  const places = await allPlaces(), first = away ? [] : await Promise.all((id ? [id] : dailyOf(places)).map(async (p) => firstFiles(await placeFile(p), "/places")));
  return <>{first.some(Boolean) && <script dangerouslySetInnerHTML={{ __html: early(first, !id) }} />}<Suspense fallback={<Plain places={places} id={id} page={page} language={language} />}><Start places={places} /></Suspense></>;
}
