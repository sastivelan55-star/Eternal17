import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

const server = await (
  await createServer({ server: { host: "127.0.0.1", port: 0 } })
).listen();

let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("nav").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.locator(".cinema").waitFor({ timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator(".u61-hud").waitFor({ timeout: 20000 });

  // Open F3 & F10 Dev Tools
  await page.keyboard.press("F3");
  await page.keyboard.press("F10");
  await page.waitForTimeout(700);
  const villageDebug = await page.locator("#debug").textContent();

  // Unlock all 4 ordinary weapons via Dev button
  await page.locator('[data-dev="unlock"]').click();

  // Teleport to Whispering Forest -> discover & fight Hollow Beast
  await page.locator('[data-dev="tp"]').selectOption("whispering_forest");
  await page.waitForTimeout(900);
  assert.equal(
    (await page.locator(".u61-reg-name").textContent()).trim(),
    "Whispering Forest",
  );
  await page.keyboard.press("Digit2"); // Twin Fangs
  await page.waitForTimeout(450);
  await page.keyboard.press("KeyJ"); // Light attack
  await page.waitForTimeout(350);
  await page.screenshot({
    path: "docs/phase-6/screenshots/06-whispering-forest-combat.png",
  });

  // Teleport to Shattered Mountains -> Stone Guardian + Earthbreaker
  await page.locator('[data-dev="tp"]').selectOption("shattered_mountains");
  await page.waitForTimeout(900);
  assert.equal(
    (await page.locator(".u61-reg-name").textContent()).trim(),
    "Shattered Mountains",
  );
  await page.keyboard.press("Digit3"); // Earthbreaker
  await page.waitForTimeout(450);
  await page.screenshot({
    path: "docs/phase-6/screenshots/07-shattered-mountains.png",
  });

  // Teleport to Mirror Sanctuary + Scrub Corruption to 85% (Stage 5)
  await page.locator('[data-dev="tp"]').selectOption("mirror_sanctuary");
  await page.locator('[data-dev="corr"]').fill("85");
  await page.locator('[data-dev="corr"]').dispatchEvent("change");
  await page.waitForTimeout(900);
  assert.equal(
    (await page.locator(".u61-reg-name").textContent()).trim(),
    "Mirror Sanctuary",
  );
  const mirrorDebug = await page.locator("#debug").textContent();
  await page.screenshot({
    path: "docs/phase-6/screenshots/08-mirror-sanctuary-corrupted.png",
  });

  // Verify Restore World
  await page.locator('[data-dev="restore"]').click();
  await page.waitForTimeout(400);

  assert.equal(errors.length, 0, `Dev E2E errors: ${errors.join("; ")}`);
  writeFileSync(
    "docs/phase-6/dev-telemetry.json",
    JSON.stringify({ villageDebug, mirrorDebug }, null, 2),
  );
  console.log("Phase 6.1 Dev E2E verified cleanly!");
} finally {
  if (browser) await browser.close();
  await server.close();
}
