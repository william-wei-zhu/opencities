import { REPO } from "./brand.ts";

// A place that is on main but not in this version of the site yet, and a picture that came after it. Only a certificate that lacks one of them asks,
// so no other page waits for GitHub. These files are public and need no key, and no new version of the site is built for them.
const MAIN = `${REPO.replace("//github.com/", "//raw.githubusercontent.com/")}/main/places`;
const PLACE = /^[a-z]{2}\/[a-z0-9-]+$/, MOST = 3_000_000;
export type Fresh = { id: string; name: string; maintainers: string[] };

/** One file of a place as it is on main now, or null when it isn't there. It fails when GitHub doesn't answer, so that nothing wrong is kept. */
export async function fromMain(id: string, file: "place.json" | "preview.jpg"): Promise<Buffer | null> {
  if (!PLACE.test(id)) return null;
  const r = await fetch(`${MAIN}/${id}/${file}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(8000) } as RequestInit);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${id}/${file}`);
  const body = Buffer.from(await r.arrayBuffer());
  if (body.length > MOST) throw new Error(`${id}/${file} is too large`);
  return body;
}

/** The name of a place on main and who made it, or null when it isn't there any more. */
export async function freshPlace(id: string): Promise<Fresh | null> {
  const said = JSON.parse((await fromMain(id, "place.json"))?.toString("utf8") ?? "null") as { id?: unknown; name?: unknown; maintainers?: unknown } | null;
  if (said?.id !== id || typeof said.name !== "string" || !said.name) return null;
  return { id, name: said.name, maintainers: Array.isArray(said.maintainers) ? said.maintainers.filter((m) => typeof m === "string") : [] };
}

/** Whether main has a picture of the place. When GitHub doesn't answer, it counts as none, as before. */
export const hasPicture = (id: string) => fromMain(id, "preview.jpg").then((b) => !!b, () => false);
