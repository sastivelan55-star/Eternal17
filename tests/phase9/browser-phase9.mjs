import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const edge = process.argv.includes("--edge");
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;

try {
  browser = await chromium.launch({
    channel: edge ? "msedge" : "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  mkdirSync("docs/phase-9/screenshots", { recursive: true });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("nav").waitFor({ timeout: 20000 });

  // 1. New Game -> Real-time 3D Prologue
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.locator(".p9-prologue-overlay").waitFor({ timeout: 20000 });
  await page.screenshot({ path: "docs/phase-9/screenshots/01-prologue-aetheria.png" });
  await page.keyboard.press("Escape");

  // 2. Playable Opening God Battle (Aureon vs Malith)
  await page.locator(".p9-god-overlay").waitFor({ timeout: 20000 });
  await page.keyboard.press("KeyQ"); // Lightning Strike
  await page.waitForTimeout(400);
  await page.screenshot({ path: "docs/phase-9/screenshots/02-opening-god-battle.png" });
  await page.keyboard.press("Escape");

  // 3. Intro Cinematic -> Dawnfall Village
  await page.locator(".cinema").waitFor({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator(".u61-hud").waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
  const cycleText = await page.locator("#cycle").textContent();
  assert.match(cycleText, /1[67]:/);
  await page.screenshot({ path: "docs/phase-9/screenshots/03-dawnfall-1700.png" });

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
  writeFileSync(
    `docs/phase-9/perf-phase9-${edge ? "edge" : "chrome"}.json`,
    JSON.stringify({ browser: browser.version(), channel: edge ? "msedge" : "chrome", perf }, null, 2),
  );
  console.log("Phase 9 production browser verification passed:", { browser: browser.version(), perf });
} finally {
  if (browser) await browser.close();
  await server.close();
}
