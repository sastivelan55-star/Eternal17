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

  mkdirSync("docs/phase-7/screenshots", { recursive: true });
  await page.goto(url);
  await page.locator("nav").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.locator(".cinema").waitFor({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator(".u61-hud").waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);

  // 1. Peaceful Aetheria (17:00)
  const initialCycle = await page.locator("#cycle").textContent();
  assert.match(initialCycle, /1[67]:/);
  await page.screenshot({ path: "docs/phase-7/screenshots/01-peaceful-1700.png" });

  // Open F10 Dev Tools for Phase 7 verification
  await page.keyboard.press("F10");
  await page.locator(".u61-dev-drawer").waitFor({ state: "visible", timeout: 8000 });

  // 2. Jump to 02:00 (Corrupted Aetheria)
  await page.locator('[data-dev="t02"]').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "docs/phase-7/screenshots/02-corrupted-0200.png" });

  // 3. Jump to 00:30 (Malith's Arrival)
  await page.locator('[data-dev="t30s"]').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "docs/phase-7/screenshots/03-malith-arrival.png" });

  // 4. Trigger The Reaping (Resource Extraction & Monster Invasion)
  await page.locator('[data-dev="reap"]').click();
  await page.waitForTimeout(900);
  const reapText = await page.locator("#cycle").textContent();
  assert.equal(reapText, "THE REAPING");
  await page.screenshot({ path: "docs/phase-7/screenshots/04-the-reaping.png" });

  // 5. Trigger World Collapse -> Rebirth Sequence
  await page.locator('[data-dev="collapse"]').click();
  await page.waitForTimeout(4500);
  await page.locator(".p7-cinema-overlay.rebirth").waitFor({ state: "visible", timeout: 10000 });
  await page.screenshot({ path: "docs/phase-7/screenshots/05-rebirth-sequence.png" });

  // Wait for Rebirth to finish (or advance via Next Cycle) -> Cycle 2 at 17:00
  await page.waitForTimeout(9500);
  const c2Text = await page.locator("#cycle").textContent();
  assert.match(c2Text, /1[67]:/);
  await page.screenshot({ path: "docs/phase-7/screenshots/06-cycle-02-restored.png" });

  // 6. Open Memory Journal [J] and verify unlocked "The First Reaping"
  await page.keyboard.press("KeyJ");
  await page.locator(".p7-journal-overlay").waitFor({ state: "visible", timeout: 5000 });
  const journalText = await page.locator(".p7-journal-body").textContent();
  assert.match(journalText, /The First Reaping/);
  await page.screenshot({ path: "docs/phase-7/screenshots/07-memory-journal.png" });
  await page.keyboard.press("KeyJ");

  // 7. Activate Echo Memory [G] unlocked in Cycle 2
  await page.keyboard.press("KeyG");
  await page.waitForTimeout(400);

  // Measure FPS & errors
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
  writeFileSync("docs/phase-7/perf-phase7.json", JSON.stringify({ browser: browser.version(), perf }, null, 2));
  console.log("Phase 7 full cycle E2E passed:", { browser: browser.version(), perf });
} finally {
  if (browser) await browser.close();
  await server.close();
}
