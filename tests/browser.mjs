import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const prod = process.argv.includes("--prod"),
  edge = process.argv.includes("--edge");
const server = prod
  ? await preview({ preview: { host: "127.0.0.1", port: 4183 } })
  : await (
      await createServer({ server: { host: "127.0.0.1", port: 5183 } })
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
  const session = await page.context().newCDPSession(page);
  const scripts = new Map();
  session.on("Debugger.scriptParsed", (ev) => scripts.set(ev.scriptId, ev.url));
  await session.send("Debugger.enable");
  async function listenerCount() {
    const counts = [];
    for (const expression of [
      "window",
      "document",
      'document.querySelector("canvas")',
    ]) {
      const { result } = await session.send("Runtime.evaluate", { expression });
      const { listeners } = await session.send(
        "DOMDebugger.getEventListeners",
        { objectId: result.objectId, depth: 0 },
      );
      const fromApp = listeners.filter((l) =>
        scripts.get(l.scriptId)?.startsWith(server.resolvedUrls.local[0]),
      );
      if (listeners.length !== fromApp.length)
        console.log(
          "External listeners",
          listeners
            .filter((l) => !fromApp.includes(l))
            .map((l) => [l.type, scripts.get(l.scriptId)]),
        );
      counts.push(fromApp.length);
      await session.send("Runtime.releaseObject", {
        objectId: result.objectId,
      });
    }
    return counts;
  }
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(String(e));
  });
  page.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.type(), m.text().slice(0, 600));
    if (m.type() === "error") errors.push(m.text());
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const press = (k) => page.keyboard.press(k);
  const debug = () => page.locator("#debug").textContent();
  const wait = (ms) => page.waitForTimeout(ms);
  const snap = async (name) => {
    if (!prod) {
      await wait(850);
      await page.screenshot({
        path: "docs/screenshots/phase1-" + name + ".png",
        timeout: 30000,
      });
    }
  };
  mkdirSync("docs/screenshots", { recursive: true });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("nav").waitFor();
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
    }),
  );
  await snap("menu");
  assert(await page.getByText("Continue", { exact: true }).isDisabled());
  await press("ArrowDown");
  await press("Enter");
  await page.locator(".tabs").waitFor();
  await page.locator("select").first().selectOption("Low");
  await click("Controls");
  await page.locator("input[type=checkbox]").check();
  await click("Apply");
  await page.reload();
  await page.locator("nav").waitFor();
  await click("Settings");
  assert.equal(await page.locator("select").first().inputValue(), "Low");
  await click("Controls");
  assert(await page.locator("input[type=checkbox]").isChecked());
  await click("Cancel");
  const baseline = await listenerCount();
  await click("Credits");
  await press("Escape");
  await click("Controls");
  await click("Back");
  await click("New Game");
  await page.locator(".cinema").waitFor();
  await press("Escape");
  await page.locator(".hud").waitFor();
  assert.equal(await page.locator("#cycle").textContent(), "17:00");
  await snap("low");
  if (!prod) {
    await page.mouse.click(634, 324);
    await wait(200);
    console.log(
      "Pointer lock",
      await page.evaluate(() => !!document.pointerLockElement),
    );
    await page.mouse.move(697, 345);
    await page.evaluate(() => document.exitPointerLock());
    await wait(300);
    if (await page.locator("nav").isVisible()) await click("Resume");
    await press("r");
  }
  await press("F3");
  await wait(2000);
  console.log("Low world", await debug());
  if (prod) {
    assert(!(await page.locator("#debug").isVisible()));
    assert.match(await page.locator("#cycle").textContent(), /16:5/);
  } else {
    const old = await debug();
    assert.match(old, /Jack GLB/);
    await page.keyboard.down("w");
    await wait(1100);
    assert.match(await debug(), /Jogging/);
    await page.keyboard.up("w");
    assert.notEqual(
      (await debug()).split("XYZ")[1].split("\n")[0],
      old.split("XYZ")[1].split("\n")[0],
    );
    await press("r");
    await press("v");
    await snap("physics");
    await press("v");
    await press("n");
    await wait(500);
    assert.match(await debug(), /disturbances/);
    await press("g");
    await wait(450);
    await press("t");
    await wait(250);
  }
  await press("Escape");
  await page.locator("nav").waitFor();
  await wait(1100);
  const paused = await debug();
  await wait(1500);
  assert.equal((await debug()).split("Cycle")[1], paused.split("Cycle")[1]);
  await click("Controls");
  await click("Back");
  await click("Resume");
  await page.locator(".hud").waitFor();
  await wait(300);
  await press("Escape");
  await click("Main Menu");
  await page.locator(".home").waitFor();
  await click("Settings");
  await click("Restore defaults");
  await click("Apply");
  if (!prod) {
    await press("F3");
    for (const [width, height] of [
      [1366, 768],
      [1920, 1080],
      [2560, 1440],
      [2560, 1080],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await wait(550);
      assert.equal(
        await page.locator("canvas").evaluate((c) => c.width),
        width,
      );
      if (width === 2560 && height === 1080) await snap("wide");
    }
  }
  await click("New Game");
  await page.locator(".cinema").waitFor();
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const timer = document.getElementById("cycle");
      if (timer) {
        window.initialCycle = timer.textContent;
        observer.disconnect();
      }
    });
    observer.observe(document.querySelector("main"), {
      subtree: true,
      childList: true,
    });
  });
  await snap("intro");
  if (!prod) {
    await wait(3030);
    await snap("portrait");
    await wait(1380);
    await snap("side");
  }
  await page.locator(".hud").waitFor();
  assert.equal(await page.evaluate(() => window.initialCycle), "17:00");
  await snap("rear");
  if (!prod) {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await page.waitForFunction(() =>
      document.querySelector("#debug").textContent.includes("Walking"),
    );
    console.log("walk", await debug());
    await snap("walk");
    await page.keyboard.up("Shift");
    await page.waitForFunction(() =>
      /Feet .* -2\.9/.test(document.querySelector("#debug").textContent),
    );
    await page.keyboard.up("w");
    await snap("ruins");
    console.log("altar", await debug());
    assert.match(await debug(), /Feet .* -2\.9/);
    await press("F8");
    await press("b");
    await page.waitForFunction(() =>
      document.querySelector("#debug").textContent.includes("Blade hand"),
    );
    await press("b");
    await press("F6");
    await snap("bones");
    await press("F6");
    await press("F7");
    await page.waitForFunction(() =>
      document.querySelector("#debug").textContent.includes("Inspection"),
    );
    await press("F7");
    await press("F3");
    await press("F9");
    await page.locator(".cinema").waitFor();
    await press("Escape");
    await page.locator(".hud").waitFor();
  }
  if (!prod) await page.setViewportSize({ width: 1920, height: 1080 });
  if (!prod) {
    await press("F3");
    await wait(4000);
    console.log("High world", await debug());
    for (let i = 0; i < 6; i++) await press("n");
    await page.getByText("The Reaping", { exact: true }).waitFor();
    await click("Restart cycle");
    await page.locator(".hud").waitFor();
    assert.equal(await page.locator("#cycle").textContent(), "17:00");
    await wait(300);
  }
  await press("Escape");
  await click("Main Menu");
  await page.locator(".home").waitFor();
  await wait(3000);
  console.log("Menu", await debug());
  console.log(
    "Listeners window/document/canvas",
    baseline,
    await listenerCount(),
  );
  assert.deepEqual(await listenerCount(), baseline);
  assert(baseline.every((n) => n > 0));
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser?.close();
  await server.close();
}
