import { Footer } from "@/components/header";
import { DecisionBoard } from "@/components/decisions";
import { DevHeader } from "@/components/dev";
import { T } from "@/components/text";
import { board, recorded } from "@/lib/decided";
import { devMeta } from "@/lib/meta";

// The pull requests that wait on a maintainer's decision, as cards, with one button that copies the choices as JSON for the reader's own agent.
// Only the project's own pages link here, and search engines are asked to leave it alone. It shows only what GitHub shows anyone, and sends nothing.
export const generateMetadata = () => devMeta("en", "decisions");
export const dynamic = "force-dynamic";

export default async function Decisions() {
  const fixed = await recorded().catch((e: Error) => (console.warn(`/dev/decisions: ${e.message}`), null));
  const b = fixed ?? (process.env.GITHUB_TOKEN ? await board().catch((e: Error) => (console.warn(`/dev/decisions: ${e.message}`), null)) : null);
  return (
    <>
      <DevHeader page="decisions" />
      <main className="mx-auto grid w-full max-w-5xl gap-5 px-5 py-10 pb-40 text-lg wrap-anywhere">
        <h1 className="text-[clamp(2.25rem,5vw,3.5rem)] leading-none"><T k="dev.decisions" /></h1>
        <p className="max-w-3xl"><T k="dev.decisions.about" /></p>
        <p className="max-w-3xl text-base text-muted"><T k="dev.decisions.private" /></p>
        <p className="max-w-3xl text-base text-muted"><T k="dev.decisions.trusted" /> <T k="dev.decisions.format" links={{ a: "https://github.com/william-wei-zhu/opencities/blob/main/docs/decision-cards.md" }} /></p>
        {b ? <DecisionBoard b={b} /> : <p className="rounded-xl border border-line bg-surface p-5"><T k={process.env.GITHUB_TOKEN ? "dev.down" : "dev.decisions.token"} /></p>}
        <Footer />
      </main>
    </>
  );
}
