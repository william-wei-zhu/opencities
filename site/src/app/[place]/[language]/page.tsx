import type { Metadata } from "next";
import { MapPage } from "@/components/map";
import Passport from "../../passport/page";
import Pets from "../../pets/page";
import { type Language, MAPS, OTHERS, PAGES, pathOf } from "@/lib/language";
import { metaIn } from "@/lib/meta";
import { allPlaces } from "@/lib/places";

type Props = { params: Promise<{ place: string; language: string }> };
export const dynamicParams = false;
/** Every place in another language, such as /boston/zh, and the map's pages in other languages, such as /zh/use. There the language comes first. */
export const generateStaticParams = async () => { const places = await allPlaces(); return OTHERS.flatMap((l) => [...places.map((p) => ({ place: pathOf(p.id).slice(1), language: l as string })), ...PAGES.map((page) => ({ place: l as string, language: page as string }))]); };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { place, language } = await params, p = (await allPlaces()).find((q) => pathOf(q.id) === `/${place}`);
  return p ? metaIn(language as Language, pathOf(p.id), p) : metaIn(place as Language, `/${language}`);
}
/** A place in a language, as /boston/zh, or a page in one, as /zh/use. */
async function mapOf(place: string, language: string) {
  const id = (await allPlaces()).find((p) => pathOf(p.id) === `/${place}`)?.id;
  return id ? { id, language: language as Language } : { language: place as Language, page: MAPS.find((m) => m === language) };
}
/** The passport and the pets stand on their own. The other pages open beside the map. */
export default async function Page({ params }: Props) {
  const { place, language } = await params;
  return language === "passport" ? <Passport /> : language === "pets" ? <Pets /> : <MapPage {...await mapOf(place, language)} away={language === "explore" || language === "contribute"} />;
}
