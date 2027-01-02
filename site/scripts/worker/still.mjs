// Render one opening view without invoking the Mac timing harness.
import { once } from "node:events";
import { chromium } from "playwright-core";
import { deadProxy, fence, within } from "../frame-sandbox.mjs";
import { serve } from "../frames.mjs";

const place = process.argv[2];
const server = await serve(process.cwd());
let proxy, browser;
try {
  proxy = await deadProxy();
  const { port } = server.address();
  browser = await chromium.launch({ chromiumSandbox: true, executablePath: process.env.CHROMIUM, timeout: 60_000,
    args: [...fence(proxy.address().port, [port]), "--disable-setuid-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block", acceptDownloads: false });
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(`http://127.0.0.1:${port}/blank.html`, { timeout: 30_000 });
  await within(page.evaluate(async (place) => {
    document.body.innerHTML = '<div id="city" style="position:fixed;inset:0"></div>';
    const { mountCity } = await import("/opencities.js");
    const city = await new Promise((done, fail) => mountCity("#city", { place, base: "/places", trafficUrl: "/drive/traffic", onReady: done, onError: fail }));
    await city.complete?.();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, place), 120_000, `Draw ${place}`);
  if (problems.length) throw Error(problems.join("; "));
  if (!process.stdout.write(await page.screenshot({ timeout: 30_000 }))) await once(process.stdout, "drain");
} finally {
  try { await browser?.close(); }
  finally { proxy?.close(); server.close(); }
}
