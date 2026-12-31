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
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.log("PAGEERROR:", e);
    errors.push(String(e));
  });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") {
      console.log(`CONSOLE [${m.type()}]:`, m.text());
    }
    if (m.type() === "error") errors.push(m.text());
  });

  mkdirSync("docs/phase-6/screenshots", { recursive: true });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("nav").waitFor({ timeout: 20000 });
  await page.screenshot({ path: "docs/phase-6/screenshots/01-main-menu.png" });

  // 1. Start New Game -> Skip Prologue, God Battle & Intro -> Dawnfall Village
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.locator(".p9-prologue-overlay").waitFor({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator(".p9-god-overlay").waitFor({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator(".cinema").waitFor({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator(".u61-hud").waitFor({ timeout: 20000 });
  await page.waitForTimeout(900);

  const cycleText = await page.locator("#cycle").textContent();
  assert.match(cycleText, /1[67]:/);
  const regionText = await page.locator(".u61-reg-name").textContent();
  assert.equal(regionText.trim(), "Dawnfall Village");
  await page.screenshot({
    path: "docs/phase-6/screenshots/02-dawnfall-village.png",
  });

  // 2. Walk, Sprint, Jump, and open World Map (M), Weapon Wheel (Tab), Equipment (I)
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(600);
  await page.keyboard.up("KeyW");
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);

  await page.keyboard.press("KeyM");
  await page.waitForTimeout(450);
  await page.screenshot({ path: "docs/phase-6/screenshots/03-world-map.png" });
  await page.keyboard.press("KeyM");

  await page.keyboard.press("Tab");
  await page.waitForTimeout(350);
  await page.screenshot({
    path: "docs/phase-6/screenshots/04-weapon-wheel.png",
  });
  await page.keyboard.press("Tab");

  await page.keyboard.press("KeyI");
  await page.waitForTimeout(350);
  await page.screenshot({ path: "docs/phase-6/screenshots/05-equipment.png" });
  await page.keyboard.press("KeyI");

  // 3. Pause, Resume, Return to Main Menu, Start another session (cleanup check)
  await page.keyboard.press("Escape");
  await page.locator("nav").waitFor();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.locator(".u61-hud").waitFor();

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Main Menu", exact: true }).click();
  await page.locator(".home").waitFor();

  // Sample production frame budget in second session
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.locator(".p9-prologue-overlay").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".p9-god-overlay").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".cinema").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".u61-hud").waitFor();
  await page.waitForTimeout(800);

  const perf = await page.evaluate(async () => {
    const start = performance.now();
    let frames = 0;
    await new Promise((resolve) => {
      const tick = () => {
        frames++;
        if (performance.now() - start >= 800) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const elapsed = performance.now() - start;
    return {
      fps: Number(((frames / elapsed) * 1000).toFixed(1)),
      msPerFrame: Number((elapsed / frames).toFixed(2)),
    };
  });

  assert.equal(errors.length, 0, `Browser errors: ${errors.join("; ")}`);
  const out = {
    browser: browser.version(),
    channel: edge ? "msedge" : "chrome",
    perf,
  };
  writeFileSync("docs/phase-6/perf-prod.json", JSON.stringify(out, null, 2));
  writeFileSync(
    edge
      ? "docs/phase-6/perf-prod-edge.json"
      : "docs/phase-6/perf-prod-chrome.json",
    JSON.stringify(out, null, 2),
  );
  console.log("Phase 6.1 production browser smoke passed:", {
    browser: browser.version(),
    perf,
  });
} finally {
  if (browser) await browser.close();
  await server.close();
}
