// Capture the actual production timeline at consistent frames regardless of
// screenshot encoding speed. Playwright controls RAF time, not game state.
import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const server = await preview({ preview: { host: "127.0.0.1", port: 4183 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("nav").waitFor();
  await page.clock.pauseAt(new Date("2026-01-01T01:00:00Z"));
  await page.keyboard.press("Enter");
  for (let i = 0; i < 60 && !(await page.locator(".cinema").count()); i++)
    await page.clock.runFor(64);
  assert.equal(await page.locator(".cinema").count(), 1);
  mkdirSync("docs/screenshots", { recursive: true });
  let time = 0;
  for (const [at, name] of [
    [1100, "establishing"],
    [4910, "jack"],
    [7350, "profile"],
  ]) {
    await page.clock.runFor(at - time);
    time = at;
    assert.equal(await page.locator(".hud").count(), 0);
    await page.screenshot({ path: "docs/screenshots/phase1-" + name + ".png" });
    console.log(name, at);
  }
  await page.clock.runFor(10200 - time);
  assert.equal(await page.locator("#cycle").textContent(), "17:00");
  assert.deepEqual(errors, []);
  console.log("Intro HUD timing and three production captures passed");
} finally {
  await browser?.close();
  await server.close();
}
