import { LeavePet } from "@/components/pets";
import { pageMeta } from "@/lib/meta";
import { allPlaces } from "@/lib/places";

export const metadata = pageMeta("/pets", "Leave a pet", "A pet is our thank-you for building a city with us. It lives beside your building and tells a joke to everyone who walks by.");

/** The same page for everyone. What somebody built is asked only once they say who they are. */
export default async function Page() {
  return <LeavePet places={(await allPlaces()).filter((p) => p.kind === "city")} />;
}
