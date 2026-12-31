import { createServer, preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const prod = process.argv.includes("--prod"),
  dir = "docs/phase-4/shots/";
mkdirSync(dir, { recursive: true });
const config = {
  host: "127.0.0.1",
  port: prod ? 6482 : 6481,
  strictPort: true,
};
const server = prod
  ? await preview({
      configFile: false,
      build: { outDir: "tools/phase4-weapons/out" },
      preview: config,
    })
  : await (await createServer({ configFile: false, server: config })).listen();
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    channel: prod ? "msedge" : "chrome",
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 500));
    if (m.type() === "error") errors.push(m.text());
  });
  page.setDefaultTimeout(60000);
  await page.goto(server.resolvedUrls.local[0] + "phase4-preview.html");
  await page.waitForSelector("canvas[data-ready]");
  const wait = (ms) => page.waitForTimeout(ms),
    press = (k) => page.keyboard.press(k),
    shot = async (n) => {
      await wait(350);
      await page.screenshot({
        path: dir + (prod ? "edge-" : "") + n + ".jpg",
        quality: 90,
      });
    };
  await wait(1100);
  await shot("blade");
  console.log("Inspect", await page.locator("#perf").textContent());
  await page.keyboard.down("t");
  await press("ArrowRight");
  await shot("wheel");
  await page.keyboard.up("t");
  await page.waitForFunction(
    () =>
      document
        .querySelector(".row.on span")
        ?.textContent.includes("Equipped") &&
      document.querySelector("h2").textContent === "Twin Fangs",
  );
  await shot("fangs");
  await press("Space");
  await shot("jack");
  await press("q");
  await wait(240);
  await shot("rush");
  await wait(1600);
  await press("3");
  await page.waitForFunction(
    () => document.querySelector("h2").textContent === "Earthbreaker",
  );
  await shot("hammer-grip");
  await press("q");
  await wait(800);
  await shot("seismic");
  await wait(1900);
  console.log("Combat", await page.locator("#perf").textContent());
  await press("Escape");
  await shot("hammer");
  await press("4");
  await wait(900);
  await shot("spear");
  await press("Space");
  await shot("spear-grip");
  await press("q");
  await wait(2000);
  await press("Escape");
  await page.click("#options");
  if (!prod) {
    await page.click("#concept");
    await wait(400);
    await shot("sealed");
    assert(await page.isDisabled("#equip"));
    await page.click("#options");
  }
  await page.uncheck("#all");
  await page.click("#options");
  await press("2");
  await wait(220);
  assert.match(await page.locator("#notice").textContent(), /locked/);
  await page.keyboard.down("t");
  await press("Escape");
  await page.keyboard.up("t");
  assert.equal(
    await page.locator(".row.on").getAttribute("data-id"),
    "echo_blade",
  );
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  assert.equal(
    await page.locator("canvas").getAttribute("data-disposed"),
    "true",
  );
  assert.deepEqual(errors, []);
  console.log("PASS", browser.version());
} finally {
  await browser?.close();
  await server.close();
}
