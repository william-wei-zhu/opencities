import { fullName, PACKAGE, REPO, SITE } from "@/lib/brand";
import { EXAMPLES, GAME, INSTALL } from "@/lib/game";
import { whole } from "@/lib/find";
import { allPlaces } from "@/lib/places";

export const dynamic = "force-static";

/** A short plain-text guide to the site, in the llms.txt format, for agents and people who read it without scripts. */
export async function GET() {
  const places = whole(await allPlaces()).toSorted((a, b) => a.id.localeCompare(b.id));
  const text = `# OpenCities

> Real cities and national parks in 3D, free and open source, with no key and no sign-up. Load one into your own three.js or React Three Fiber game or app, use it as plain data in any engine, or show the finished map.

OpenCities has ${places.length} places, with their buildings, streets, parks, water, bridges, trees, hills and landmarks at their real positions on Earth. The map data is open, and its license asks you to show a credit, which \`city.credit.html\` gives you.

## Build a game in a real city

\`\`\`sh
${INSTALL}
\`\`\`

\`\`\`js
${GAME}
\`\`\`

## Docs

- [The package's guide](${REPO}/blob/main/packages/opencities/npm/README.md): loadCity for three.js, loadCityData for plain data, mountCity for the finished map, and listPlaces
- [opencities on npm](${PACKAGE})
${EXAMPLES.map((e) => `- [Complete ${e.name} example](${REPO}/tree/main/${e.path})`).join("\n")}
- [Use in your project](${SITE}/use): the same guide on the site, and an MCP server at ${SITE}/api/mcp for coding agents
- [Data license and credit](${REPO}/blob/main/DATA-LICENSE.md)

## Places

Pass the id to loadCity or loadCityData.

${places.map((p) => `- ${p.id}: ${fullName(p)}`).join("\n")}
`;
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
