import { it, expect, vi } from "vitest";
import { parse, defaults } from "../src/config/Settings";
import { validate, migrate, type SaveV1 } from "../src/save/SaveStore";
import { GameLoop } from "../src/core/GameLoop";
import { AssetManager } from "../src/engine/AssetManager";
const sample: SaveV1 = {
  version: 1,
  id: "a",
  playerName: "Jack",
  chapter: "test",
  cycle: 1,
  remaining: 1020,
  position: [0, 0, 0],
  health: 10,
  stamina: 10,
  weapons: [],
  inventory: [],
  abilities: [],
  seals: [],
  locations: [],
  memories: [],
  decisions: {},
  playtime: 0,
  lastSaved: 1,
};
it("validates position, bounded time, item types and schema without modifying records", () => {
  expect(validate(sample)).toBe(true);
  for (const change of [
    { version: 2 },
    { cycle: 0 },
    { remaining: 1021 },
    { position: [1, 2] },
    { health: NaN },
    { inventory: [{}] },
  ]) {
    const data = Object.freeze({ ...sample, ...change });
    expect(migrate(data)).toBeNull();
  }
});
it("keeps good preferences while rejecting invalid values", () => {
  expect(
    parse({ resolution: -1, fps: "0", shake: NaN, aa: 1, invert: true }),
  ).toEqual({ ...defaults, invert: true });
  expect(parse(null)).toEqual(defaults);
});
it("uses one RAF, limits catchup, clears pause debt and caps FPS", () => {
  let raf: FrameRequestCallback = () => {};
  const request = vi.fn((fn: FrameRequestCallback) => {
    raf = fn;
    return 1;
  });
  vi.stubGlobal("requestAnimationFrame", request);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  try {
    const physics = vi.fn(),
      render = vi.fn(),
      loop = new GameLoop(physics, render, vi.fn());
    loop.limit = 30;
    loop.start();
    loop.start();
    expect(request).toHaveBeenCalledOnce();
    raf(100);
    raf(110);
    expect(render).toHaveBeenCalledOnce();
    raf(1100);
    expect(physics).toHaveBeenCalledTimes(6);
    loop.stop();
    loop.start();
    raf(4000);
    expect(physics).toHaveBeenCalledTimes(6);
  } finally {
    vi.unstubAllGlobals();
  }
});
it("coalesces simultaneous model requests and releases loaded objects", async () => {
  const assets = new AssetManager();
  const load = vi
    .spyOn(assets.models, "loadAsync")
    .mockRejectedValue(Error("Missing GLB"));
  const a = assets.load("model", "missing.glb"),
    b = assets.load("model", "missing.glb");
  expect(a).toBe(b);
  await expect(a).rejects.toThrow("Missing GLB");
  expect(load).toHaveBeenCalledOnce();
  await expect(assets.load("model", "missing.glb")).rejects.toThrow();
  expect(load).toHaveBeenCalledTimes(2);
  assets.dispose();
});
