import { petsKnown } from "@/lib/contributors";
import { builtBy } from "@/lib/pets";

// What one person built, so they can choose where their pet lives. The name comes in the request and not in its address, because addresses end up in logs, and the privacy page promises that we don't save it.
export async function POST(request: Request) {
  const user = (await request.text()).slice(0, 50);
  return /^[a-z\d][a-z\d-]{0,38}$/i.test(user) ? Response.json(builtBy(user, await petsKnown()), { headers: { "Cache-Control": "no-store" } }) : new Response("Not found", { status: 404 });
}
