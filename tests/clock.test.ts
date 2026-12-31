import { expect, it, vi } from "vitest";
import { CycleClock, stages } from "../src/timeloop/CycleClock";
import { GameStateManager } from "../src/core/GameStateManager";
it("counts down, pauses and resumes at a whole second boundary", () => {
  const c = new CycleClock();
  expect(c.display).toBe("17:00");
  c.start();
  c.tick(0.5);
  c.pause();
  c.tick(90);
  expect(c.elapsed).toBe(0.5);
  c.resume();
  c.tick(0.5);
  expect(c.display).toBe("16:59");
});
it("emits each crossed stage in order and expires once until manually reset", () => {
  const c = new CycleClock(),
    end = vi.fn(),
    seen: string[] = [];
  c.bus.on("Threshold", (e) => seen.push(e.stage));
  c.bus.on("ReapingStarted", end);
  c.start();
  c.start();
  c.tick(300);
  expect(c.display).toBe("12:00");
  c.tick(1000);
  c.resume();
  c.tick(100);
  c.start();
  expect(c.remaining).toBe(0);
  expect(c.running).toBe(false);
  expect(seen).toEqual(stages.map((s) => s[1]));
  expect(end).toHaveBeenCalledTimes(1);
  c.reset();
  expect(c.cycle).toBe(2);
  expect(c.elapsed).toBe(0);
  c.start();
  c.tick(1020);
  expect(end).toHaveBeenCalledTimes(2);
});
it("does not spend time during boot, menus, loading, explicit or hidden pause", () => {
  const g = new GameStateManager();
  for (const s of [
    "BOOT",
    "LOADING",
    "MAIN_MENU",
    "CONTROLS",
    "SETTINGS",
    "CREDITS",
  ] as const) {
    g.set(s);
    g.clock.tick(20);
  }
  expect(g.clock.elapsed).toBe(0);
  g.set("DEVELOPMENT_WORLD");
  g.clock.tick(1);
  g.set("PAUSED");
  g.clock.tick(2);
  g.set("DEVELOPMENT_WORLD");
  g.hide();
  g.clock.tick(5);
  expect(g.state).toBe("PAUSED");
  expect(g.clock.elapsed).toBe(1);
});
it("supports custom duration and safe unsubscribe", () => {
  const c = new CycleClock(undefined, 3, [[1, "Warning"]]),
    fn = vi.fn();
  const off = c.bus.on("Threshold", fn);
  c.start();
  c.tick(2);
  off();
  c.reset();
  c.start();
  c.tick(3);
  expect(fn).toHaveBeenCalledOnce();
});
