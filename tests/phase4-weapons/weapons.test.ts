import { describe, it, expect, vi } from "vitest";
import * as T from "three";
import { Armoury } from "../../src/weapon-system/core/controller.ts";
import {
  weapon,
  registry,
  definitions,
} from "../../src/weapon-system/config/registry.ts";
import {
  slots,
  type CombatState,
  type Ordinary,
} from "../../src/weapon-system/types/index.ts";
import {
  fresh,
  restore,
  serialize,
  unlock,
} from "../../src/weapon-system/inventory/progress.ts";
import {
  Loadout,
  mapSockets,
} from "../../src/weapon-system/adapters/sockets.ts";
import { forge } from "../../src/weapon-system/models/forge.ts";
import { createJack } from "../../src/player/JackRig";
import { Trails } from "../../src/weapon-system/effects/trails.ts";
import { bake } from "../../src/weapon-system/animations/pose.ts";
import { direction } from "../../src/weapon-system/ui/wheel.ts";
import { routes } from "../../src/weapon-system/switching/shift.ts";
function setup(id: Ordinary = "echo_blade") {
  const p = fresh();
  for (const k of slots) unlock(p, weapon(k).unlock);
  p.equipped = id;
  const state: { mode: CombatState; approved: boolean; paid: boolean } = {
    mode: "idle",
    approved: true,
    paid: true,
  };
  const attach = vi.fn(() => true),
    spend = vi.fn((n: number) => n > 0 && state.paid),
    resolve = vi.fn(),
    advance = vi.fn((n: number) => n),
    counter = vi.fn(() => true);
  const a = new Armoury(p, {
    sockets: { attach },
    stamina: { spend },
    combat: {
      state: () => state.mode,
      recoveryToken: () => 7,
      approveSwitch: () => state.approved,
      approveAttack: () => state.approved,
      advance,
      resolve,
      echoCounter: counter,
      echoStats: { damage: 26 },
    },
    effects: { strike: vi.fn(), impulse: vi.fn() },
    animation: { play: vi.fn() },
  });
  return { a, p, state, attach, spend, resolve, advance, counter };
}
describe("Arsenal", () => {
  it("deep freezes tuned stats and defers the counter", () => {
    expect(slots.map((k) => weapon(k).stats.damage)).toEqual([25, 15, 55, 32]);
    expect(slots.map((k) => weapon(k).combo.length)).toEqual([3, 5, 2, 4]);
    expect(Object.isFrozen(weapon("echo_blade").combo[0].windows)).toBe(true);
    const { a, counter } = setup();
    a.attack("special");
    expect(counter).toHaveBeenCalledOnce();
    expect(a.get("echo_blade").stats.damage).toBe(26);
  });
  it("rejects duplicate IDs, negative costs and malformed windows", () => {
    const d = definitions();
    expect(() => registry([...definitions(), d[0]])).toThrow();
    d[0].stats.light = -1;
    expect(() => registry(d)).toThrow();
    const e = definitions();
    e[1].combo[0].windows[0].end = 10;
    expect(() => registry(e)).toThrow();
  });
  it("preserves discoveries and rejects sealed or corrupt saves", () => {
    const p = fresh();
    unlock(p, "whispering_forest");
    unlock(p, "awakening");
    p.levels.twin_fangs = 2;
    p.lore.push("twin_fangs");
    expect(restore(serialize(p))).toEqual(p);
    expect(() =>
      restore(JSON.stringify({ ...p, equipped: "divine_blade" })),
    ).toThrow();
    expect(() =>
      restore(JSON.stringify({ ...p, levels: { echo_blade: -1 } })),
    ).toThrow();
  });
  it("locks unavailable weapons", () => {
    const { a, p } = setup();
    p.owned = ["echo_blade"];
    expect(a.request({ id: "divine_blade" })).toBe("locked");
    expect(a.request({ id: "earthbreaker" })).toBe("locked");
  });
  it.each(slots)("times and throttles switches to %s", (id) => {
    const { a } = setup(id === "echo_blade" ? "twin_fangs" : "echo_blade");
    const old = a.state.current;
    expect(a.request({ id })).toBe("started");
    a.tick(weapon(id).animations.switch - 0.01);
    expect(a.state.current).toBe(old);
    a.tick(0.01);
    expect(a.state.current).toBe(id);
    expect(a.state.previous).toBe(old);
    expect(a.request({ id: old })).toBe("busy");
  });
  it.each([
    "attack",
    "execution",
    "stagger",
    "down",
    "cinematic",
    "transformation",
  ] as const)("rejects or interrupts %s", (mode) => {
    const { a, state } = setup();
    a.request({ id: "earthbreaker" });
    state.mode = mode;
    a.tick(0.9);
    expect(a.state.current).toBe("echo_blade");
    a.tick(1);
    expect(a.request({ id: "earthbreaker" })).toBe("denied");
  });
  it("rolls back attachment failure", () => {
    const { a, attach } = setup();
    attach.mockReturnValueOnce(false);
    a.request({ id: "earthbreaker" });
    a.tick(1);
    expect(attach).toHaveBeenLastCalledWith("echo_blade", true);
  });
  it.each(slots)("only links %s on approved recovery", (id) => {
    const { a, state, spend } = setup(id),
      next = routes[id][0];
    expect(a.request({ id: next, shift: true })).toBe("denied");
    state.mode = "recovery";
    a.request({ id: next, shift: true });
    a.tick(0.75);
    expect(a.action?.attack.name).toContain("Echo");
    expect(spend).toHaveBeenCalledWith(12 + weapon(next).stats.light);
    a.tick(2);
    expect(a.request({ id: routes[next][0], shift: true })).toBe("denied");
  });
  it("rejects unpaid links and respects veto", () => {
    const { a, state } = setup();
    state.mode = "recovery";
    state.paid = false;
    a.request({ id: "twin_fangs", shift: true });
    a.tick(0.4);
    expect(a.state.current).toBe("echo_blade");
    expect(a.action).toBeUndefined();
    state.approved = false;
    a.tick(0.4);
    expect(a.request({ id: "twin_fangs" })).toBe("denied");
  });
  it("does not refill specials, spend twice or move over four metres", () => {
    const { a, state, advance, resolve, spend } = setup("twin_fangs");
    a.attack("special");
    state.mode = "attack";
    expect(a.request({ id: "earthbreaker" })).toBe("denied");
    for (let i = 0; i < 68; i++) a.tick(1 / 60);
    expect(advance.mock.calls.reduce((n, [x]) => n + x, 0)).toBeCloseTo(4);
    expect(resolve).toHaveBeenCalledTimes(3);
    state.mode = "idle";
    a.request({ id: "earthbreaker" });
    a.tick(1);
    expect(a.request({ id: "twin_fangs" })).toBe("busy");
    a.tick(0.23);
    expect(a.request({ id: "twin_fangs" })).toBe("started");
    a.tick(1);
    expect(a.state.current).toBe("twin_fangs");
    expect(a.attack("special")).toBe(false);
    expect(spend).toHaveBeenCalledOnce();
    expect(a.state.readyIn.twin_fangs).toBeGreaterThan(6);
  });
  it("shares target claims for crossing blades and gates walls", () => {
    const { a, resolve } = setup("twin_fangs");
    a.attack("light", 3);
    a.tick(1);
    a.tick(1);
    const [[one], [two]] = resolve.mock.calls;
    expect(one.claim("A")).toBe(true);
    expect(two.claim("A")).toBe(false);
    expect(two.claim("B")).toBe(true);
    expect(one.sameLayer && one.lineOfSight).toBe(true);
  });
  it("maps cardinal selection without a clock dependency", () => {
    expect(
      [
        [0, -80],
        [120, 0],
        [0, 90],
        [-100, 0],
      ].map(([x, y]) => direction(x, y)),
    ).toEqual(slots);
    expect(direction(0, 0)).toBeUndefined();
  });
  it("mounts both fangs, stows and detaches without duplication", () => {
    const jack = createJack(),
      sockets = mapSockets(jack),
      g = forge(weapon("twin_fangs")),
      nodes = [...g.children];
    const mount = new Loadout(sockets, new Map([["twin_fangs", nodes]]));
    mount.attach("twin_fangs", true);
    mount.attach("twin_fangs", true);
    expect(nodes.map((n) => n.parent?.name)).toEqual([
      "mount_right",
      "mount_left",
    ]);
    expect(sockets.get("right")?.children).toHaveLength(1);
    mount.attach("twin_fangs", false);
    expect(nodes[1].parent?.name).toBe("mount_leftHip");
    mount.dispose();
    expect(nodes.every((n) => !n.parent)).toBe(true);
  });
  it.each(slots)("validates scale and baked tracks for %s", (id) => {
    const w = weapon(id),
      g = forge(w);
    expect(
      Math.abs(
        new T.Box3().setFromObject(g).getSize(new T.Vector3()).y - w.length,
      ),
    ).toBeLessThan(0.04);
    const jack = createJack();
    mapSockets(jack);
    const clip = bake(jack, id, w.combo[0]);
    expect(clip.validate()).toBe(true);
    expect(clip.tracks.length).toBeGreaterThan(12);
  });
  it("disposes pooled effects and releases scene parent", () => {
    const scene = new T.Scene(),
      fx = new Trails();
    scene.add(fx);
    const mat = (fx.children[0] as T.Mesh<T.BufferGeometry, T.Material>)
        .material,
      spy = vi.spyOn(mat, "dispose");
    fx.dispose();
    expect(spy).toHaveBeenCalledOnce();
    expect(scene.children).toHaveLength(0);
    expect(fx.children).toHaveLength(0);
  });
});
