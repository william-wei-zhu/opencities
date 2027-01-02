/** A contributor's pet: whose it is, which one, and where it stands: "start", where people come in, or the map id of a building that they made. */
export type Pet = { by: string; kind: string; on: string };
/** Every pet that somebody can choose. ACTS in pet-acts.ts has the same names. */
export const KINDS = ["chicken", "corgi", "duck", "frog", "cat", "turtle", "pig", "capybara"] as const;

/** Nobody jokes beside a place of worship, a memorial, a cemetery or a hospital. The map often doesn't say what a building is for, so its names count too. A wrong hit only costs one spot, so this rather finds too many. */
const QUIET = [
  /worship|relig|catholic|church(?!ill)|chapel|cathedral|basilica|\bminster|abbey|priory|convent\b|monast[ei]r|friary|parish|temple|mosque|masjid|synagogue|shrine|pagoda|stupa|chedi|gurd?wara|mandir|\bwat\b|minaret|campanile|bell tower|baptister/i,
  /memorial|monument(?!al)|cenotaph|remembrance|holocaust|genocide|martyr|atomic bomb|cemeter|\bgrave|tomb(?!stone)|taj mahal|dargah|imambara|cremator|funer|mausoleum|necropolis|hospital|hospice|clinic|prison/i,
  /[ée]glise|chapelle|cath[ée]drale|abbaye|couvent|monast[èe]re|iglesia|igreja|chiesa|capilla|capela|cappella|catedral|cattedrale|duomo|convento|santu[aá]rio|parroquia|kirche|kapelle|kathedrale|kloster|moschee|friedhof|kirke|kyrka|ko[śs]ci[oóeó][łl]|klasztor|camii|cimeti[èe]re|cementerio|cemit[ée]rio|h[ôo]pital/i,
  /храм|церков|собор|мечет|монастыр|мемориал|кладбищ|больниц|مسجد|كنيسة|ضريح|مستشفى|בית כנסת|כנסיי|מסגד|मंदिर|मन्दिर|मस्जिद|วัด|寺|廟|庙|祠|教堂|教会|神社|神宮|墓|記念碑|纪念碑|病院|医院|성당|교회|사찰|병원/i,
], STREET = /\b(church|chapel|abbey|temple|priory|convent|minster) (street|st|road|rd|lane|ln|avenue|ave|hill|row|walk|gate)\b/gi;
export const quiet = ({ use = "", name = "" }: { use?: string; /** All names that it has, in one text. */ name?: string } = {}) => QUIET.some((w) => w.test(use) || w.test(name.replace(STREET, "")));

/** The pets on one map. A city that needs two maps has one list, and people come in on the first map. */
export async function petsHere<Found extends { list: Pet[] }>({ id, part }: { id: string; part?: string }, read: (city: string) => Promise<Found>): Promise<Found> {
  const found = await read(part ?? id);
  return part ? { ...found, list: found.list.filter((p) => p.on !== "start") } : found;
}
