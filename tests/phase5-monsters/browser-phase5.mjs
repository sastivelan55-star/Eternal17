import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const edge = process.argv.includes("--edge");
const port = 5185;
const server = await (
  await createServer({ server: { host: "127.0.0.1", port } })
).listen();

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
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  mkdirSync("docs/phase-5/screenshots", { recursive: true });
  await page.goto(`${server.resolvedUrls.local[0]}phase5-preview.html`);
  await page.locator(".p5-dev-panel").waitFor({ timeout: 25000 });
  await page.waitForTimeout(1200);

  const api = () =>
    page.evaluate(() => {
      const p5 = window.__PHASE5__;
      return p5.getMetrics();
    });

  // 1. Initial Hollow Beast verification + screenshot
  let m = await api();
  assert.equal(m.enemies, 1);
  assert.equal(m.states[0].id, "hollow_beast");
  await page.evaluate(() => {
    const p5 = window.__PHASE5__;
    p5.reset();
    p5.scene.player.motor.reset(0, 5.5);
    p5.spawn("hollow_beast", 0.3, -1.0, false);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: "docs/phase-5/screenshots/hollow-beast.png" });

  // 2. Group Hunt (3 Hollow Beasts)
  await page.evaluate(() => window.__PHASE5__.scenario("group_hunt"));
  await page.waitForTimeout(1100);
  m = await api();
  assert.equal(m.enemies, 3);
  await page.screenshot({ path: "docs/phase-5/screenshots/group-hunt.png" });

  // 3. Stone Guardian + Armour Destruction with Earthbreaker
  await page.evaluate(() => {
    const p5 = window.__PHASE5__;
    p5.reset();
    p5.spawn("stone_guardian", 0, -2, false);
    p5.weapon("earthbreaker");
    p5.scene.player.motor.reset(0, 0.2);
    for (let i = 0; i < 6; i++) {
      p5.scene.controller.entities[0].receivePlayerHit({
        amount: 35,
        postureDamage: 20,
        weaponCategory: "earthbreaker",
        attackType: "heavy",
        attackerPosition: { x: 0, y: 0, z: 0 },
        hitPosition: { x: 0, y: 2.0, z: -2 },
        attackInstanceId: `smoke_eb_${i}`,
        targetArmourRegion: "chest",
      });
    }
  });
  await page.waitForTimeout(700);
  m = await api();
  assert(
    m.states[0].brokenArmour.includes("chest"),
    "Expected chest armour broken",
  );
  await page.screenshot({
    path: "docs/phase-5/screenshots/stone-guardian.png",
  });

  // 4. Shadow Walker
  await page.evaluate(() => {
    const p5 = window.__PHASE5__;
    p5.reset();
    p5.scene.player.motor.reset(0, 5.5);
    p5.spawn("shadow_walker", 0.5, -1.5, false);
  });
  await page.waitForTimeout(550);
  await page.screenshot({ path: "docs/phase-5/screenshots/shadow-walker.png" });

  // 5. Venom Queen
  await page.evaluate(() => {
    const p5 = window.__PHASE5__;
    p5.reset();
    p5.scene.player.motor.reset(0, 6.0);
    p5.spawn("venom_queen", 0.8, -2.5, false);
  });
  await page.waitForTimeout(550);
  await page.screenshot({ path: "docs/phase-5/screenshots/venom-queen.png" });

  // 6. Fallen Seraph + Wing Crystal destruction -> grounded transition
  await page.evaluate(() => {
    const p5 = window.__PHASE5__;
    p5.reset();
    p5.scene.player.motor.reset(0, 6.0);
    p5.spawn("fallen_seraph", 0.5, -2.0, false);
  });
  await page.waitForTimeout(550);
  await page.screenshot({ path: "docs/phase-5/screenshots/fallen-seraph.png" });

  await page.evaluate(() => {
    const e = window.__PHASE5__.scene.controller.entities[0];
    for (const wp of ["left_wing_crystal", "right_wing_crystal"]) {
      e.receivePlayerHit({
        amount: 120,
        postureDamage: 20,
        weaponCategory: "celestial_spear",
        attackType: "heavy",
        attackerPosition: { x: 0, y: 0, z: 0 },
        hitPosition: e.bb.position,
        attackInstanceId: `smoke_${wp}`,
        targetWeakPoint: wp,
      });
    }
  });
  m = await api();
  assert.equal(m.states[0].flightDisabled, true);

  // 7. Forgotten Reflection + Adaptation + Cinematic
  await page.evaluate(() => {
    const p5 = window.__PHASE5__;
    p5.reset();
    p5.spawn("forgotten_reflection", 0, -4, false);
    const e = p5.scene.controller.entities[0];
    e.receivePlayerHit({
      amount: 400,
      postureDamage: 20,
      weaponCategory: "echo_blade",
      attackType: "light",
      attackerPosition: { x: 0, y: 0, z: 0 },
      hitPosition: e.bb.position,
      attackInstanceId: "smoke_p2",
    });
    for (let i = 0; i < 8; i++) {
      e.adaptation.recordObservation(
        "light_attack",
        "echo_blade",
        2.2,
        i * 0.4,
      );
    }
  });
  await page.waitForTimeout(700);
  m = await api();
  assert.equal(m.states[0].phase, 2);
  assert(m.states[0].tendencies.sampleCount >= 8);
  await page.screenshot({
    path: "docs/phase-5/screenshots/forgotten-reflection.png",
  });

  // 8. Performance measurement for 1, 3, 5, 10 monsters
  const perf = [];
  for (const count of [1, 3, 5, 10]) {
    await page.evaluate((n) => {
      const p5 = window.__PHASE5__;
      p5.reset();
      const ids = [
        "hollow_beast",
        "stone_guardian",
        "shadow_walker",
        "venom_queen",
        "fallen_seraph",
        "forgotten_reflection",
      ];
      for (let i = 0; i < n; i++) {
        p5.spawn(
          ids[i % ids.length],
          (i - n / 2) * 3.2,
          -10 - (i % 3) * 3,
          false,
        );
      }
    }, count);
    await page.waitForTimeout(900);
    const sample = await page.evaluate(async () => {
      const p5 = window.__PHASE5__;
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
      const met = p5.getMetrics();
      return {
        enemies: met.enemies,
        fps: Number(((frames / elapsed) * 1000).toFixed(1)),
        msPerFrame: Number((elapsed / frames).toFixed(2)),
        calls: met.calls,
        triangles: met.triangles,
      };
    });
    perf.push(sample);
  }

  // 9. Reset cleanup verification
  await page.evaluate(() => window.__PHASE5__.reset());
  await page.waitForTimeout(300);
  m = await api();
  assert.equal(m.enemies, 0);

  assert.equal(
    errors.length,
    0,
    `Unexpected browser errors: ${errors.join("; ")}`,
  );
  writeFileSync(
    "docs/phase-5/perf-sample.json",
    JSON.stringify({ browser: browser.version(), samples: perf }, null, 2),
  );
  console.log("Phase 5 browser smoke passed:", {
    browser: browser.version(),
    perf,
  });
} finally {
  if (browser) await browser.close();
  await server.close();
}
