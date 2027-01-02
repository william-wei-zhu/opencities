import { MapPage } from "@/components/map";
import { pageMeta } from "@/lib/meta";
import { TITLES } from "@/lib/title";

export const metadata = pageMeta("/use", TITLES.use, "Put a real city in 3D into your own game or app, with three.js or React Three Fiber. Free and open source, with no key and no sign-up.");
export default function Page() { return <MapPage page="use" />; }
