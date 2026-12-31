import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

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

  mkdirSync("docs/phase-6/screenshots", { recursive: true });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("nav").waitFor({ timeout: 25000 });
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.locator(".cinema").waitFor({ timeout: 25000 });
  await page.keyboard.press("Escape");
  await page.locator(".u61-hud").waitFor({ timeout: 25000 });

  // Open Dev Drawer (F10) & unlock all 4 ordinary weapons (F5)
  await page.keyboard.press("F5");
  await page.keyboard.press("F10");
  await page.locator(".u61-dev-drawer").waitFor();

  const teleport = async (id) => {
    await page.locator('select[data-dev="tp"]').selectOption(id);
    await page.waitForTimeout(700);
  };

  // 1. Whispering Forest + Hollow Beast + Twin Fangs
  await teleport("whispering_forest");
  assert.equal(
    (await page.locator(".u61-reg-name").textContent()).trim(),
    "Whispering Forest",
  );
  await page.keyboard.press("Digit2"); // Twin Fangs
  await page.keyboard.press("KeyJ"); // Light attack
  await page.waitForTimeout(250);
  await page.keyboard.press("KeyC"); // Dodge
  await page.waitForTimeout(450);
  await page.screenshot({
    path: "docs/phase-6/screenshots/06-whispering-forest-combat.png",
  });

  // 2. Shattered Mountains + Stone Guardian + Earthbreaker
  await teleport("shattered_mountains");
  assert.equal(
    (await page.locator(".u61-reg-name").textContent()).trim(),
    "Shattered Mountains",
  );
  await page.keyboard.press("Digit3"); // Earthbreaker
  await page.keyboard.press("KeyK"); // Heavy attack
  await page.waitForTimeout(400);
  await page.screenshot({
    path: "docs/phase-6/screenshots/07-stone-guardian-mountains.png",
  });

  // 3. Sunken Temple + Venom Queen Boss + Celestial Spear
  await teleport("sunken_temple");
  assert.equal(
    (await page.locator(".u61-reg-name").textContent()).trim(),
    "Sunken Temple",
  );
  await page.keyboard.press("Digit4"); // Celestial Spear
  await page.waitForTimeout(400);
  await page.screenshot({
    path: "docs/phase-6/screenshots/08-sunken-temple-boss.png",
  });

  // 4. Advance cycle corruption to Stage 5 (The Dying World) & Mirror Sanctuary
  await teleport("mirror_sanctuary");
  for (let i = 0; i < 4; i++) await page.keyboard.press("KeyN");
  await page.waitForTimeout(500);
  const stageText = await page.locator(".u61-reg-stage").textContent();
  assert.match(stageText, /Dying World|Final Warning|Corruption/i);
  await page.screenshot({
    path: "docs/phase-6/screenshots/09-dying-world-corruption.png",
  });

  // 5. Celestial Gateway + Fallen Seraph
  await teleport("celestial_gateway");
  assert.equal(
    (await page.locator(".u61-reg-name").textContent()).trim(),
    "Celestial Gateway",
  );

  // 6. Measure FPS & draw/tri telemetry with F3 debug overlay
  await page.keyboard.press("F10"); // hide dev drawer
  await page.keyboard.press("F3");
  await page.waitForTimeout(700);
  const debugText = await page.locator("#debug").textContent();
  writeFileSync("docs/phase-6/dev-telemetry.txt", debugText ?? "");

  assert.equal(
    errors.length,
    0,
    `Gameplay dev smoke errors: ${errors.join("; ")}`,
  );
  console.log("Phase 6.1 full gameplay verification passed!\n", debugText);
} finally {
  if (browser) await browser.close();
  await server.close();
}
