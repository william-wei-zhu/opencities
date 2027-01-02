// Runs in the test account, before the first test: Chrome has to start in its sandbox and draw with the real graphics chip, and the other accounts' files have to stay closed.
import { readdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import "./fetch/frames.mjs";
import "./fetch/mini/run.mjs";
import { fence, deadProxy } from "./fetch/frame-sandbox.mjs";

let bad = false;
const say = (what, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); bad ||= !ok; };
const homes = readdirSync("/Users", { withFileTypes: true })
  .filter((entry) => entry.name !== "Shared" && (entry.isDirectory() || entry.isSymbolicLink()))
  .map((entry) => `/Users/${entry.name}`);
homes.push(readFileSync(new URL("./operator-home", import.meta.url), "utf8"), "/Library/OpenCitiesSpeed/state");
for (const home of new Set(homes)) {
  let open = true;
  try { readdirSync(home); } catch (error) { open = !["EACCES", "EPERM"].includes(error.code); }
  say(`${home} is closed to the test account`, !open);
}
const proxy = await deadProxy();
const browser = await chromium.launch({ chromiumSandbox: true, timeout: 60_000, args: ["--use-angle=metal", "--enable-gpu", ...fence(proxy.address().port, [])] });
const page = await browser.newPage(), chip = await page.evaluate(() => { const gl = document.createElement("canvas").getContext("webgl2"), x = gl?.getExtension("WEBGL_debug_renderer_info"); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : "nothing"; });
await browser.close();
proxy.close();
say(`Chrome draws with ${chip}`, /Apple M/.test(chip) && !/swiftshader/i.test(chip));
process.exit(bad ? 1 : 0);
