import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const server = await createServer({
  server: { host: "127.0.0.1", port: 0, strictPort: false },
});
await server.listen();
const url = server.resolvedUrls.local[0];
let browser;

try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  mkdirSync("docs/phase-8/screenshots", { recursive: true });
  await page.goto(url);
  await page.locator("nav").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.locator(".cinema").waitFor({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator(".u61-hud").waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);

  // Walk forward into Dawnfall Village square toward Lyra (-4, 70)
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(2100);
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: "docs/phase-8/screenshots/01-dawnfall-npcs.png" });

  // Open F10 Dev Tools -> Verify Sunken Temple Seal of Light & Truth in Forgotten Library
  await page.keyboard.press("F10");
  await page.locator(".u61-dev-drawer").waitFor({ state: "visible", timeout: 8000 });
  await page.locator('[data-dev="tp"]').selectOption("sunken_temple");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "docs/phase-8/screenshots/02-sunken-temple-seal.png" });

  const perf = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const t0 = performance.now();
        const step = () => {
          frames++;
          if (performance.now() - t0 >= 800) {
            const dt = performance.now() - t0;
            resolve({
              fps: Math.round((frames / (dt / 1000)) * 10) / 10,
              msPerFrame: Math.round((dt / frames) * 100) / 100,
            });
          } else {
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      }),
  );

  assert.deepEqual(errors, []);
  writeFileSync("docs/phase-8/perf-phase8.json", JSON.stringify({ browser: browser.version(), perf }, null, 2));
  console.log("Phase 8 browser verification passed:", { browser: browser.version(), perf });
} finally {
  if (browser) await browser.close();
  await server.close();
}
