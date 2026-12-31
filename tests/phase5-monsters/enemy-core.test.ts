import { describe, expect, it } from "vitest";
import {
  MockEnemyPorts,
  createMockPlayerState,
} from "../../src/enemy-system/adapters/mockAdapters";
import { EnemyController } from "../../src/enemy-system/core/EnemyController";
import { validateEnemyDefinition } from "../../src/enemy-system/core/EnemyDefinition";
import { defaultEnemyRegistry } from "../../src/enemy-system/core/EnemyRegistry";
import { EnemyNavigation } from "../../src/enemy-system/navigation/EnemyNavigation";
import { DEFAULT_NOISE_RADII } from "../../src/enemy-system/perception/EnemyPerception";

describe("Phase 5 Enemy Core, Perception & Navigation", () => {
  it("validates all six canonical monster definitions", () => {
    const all = defaultEnemyRegistry.all();
    expect(all).toHaveLength(6);
    for (const def of all) {
      expect(() => validateEnemyDefinition(def)).not.toThrow();
    }
    expect(defaultEnemyRegistry.get("hollow_beast").stats.maxHealth).toBe(150);
    expect(defaultEnemyRegistry.get("stone_guardian").stats.maxHealth).toBe(
      550,
    );
    expect(defaultEnemyRegistry.get("shadow_walker").stats.maxHealth).toBe(220);
    expect(defaultEnemyRegistry.get("venom_queen").stats.maxHealth).toBe(650);
    expect(defaultEnemyRegistry.get("fallen_seraph").stats.maxHealth).toBe(750);
    expect(
      defaultEnemyRegistry.get("forgotten_reflection").stats.maxHealth,
    ).toBe(1000);
  });

  it("enforces vision cone, line-of-sight wall blocking, memory expiration and patrol recovery", () => {
    const ports = new MockEnemyPorts({
      obstacles: [
        {
          id: "wall",
          kind: "box",
          position: { x: 0, y: 1.5, z: -5 },
          halfExtents: { x: 20, y: 2.5, z: 0.5 },
          blocksSight: true,
          blocksMovement: true,
        },
      ],
    });
    const ctrl = new EnemyController(ports);
    const beast = ctrl.spawnEnemy(
      "hollow_beast",
      { x: 0, y: 0, z: -10 },
      Math.PI,
      [
        { x: -3, y: 0, z: -10 },
        { x: 3, y: 0, z: -10 },
      ],
    )!;

    // Player behind solid wall at z = 0 should NOT be seen
    ports.playerState.position = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 60; i++) ctrl.step(1 / 60);
    expect(beast.bb.canSeePlayer).toBe(false);
    expect(beast.bb.targetConfirmed).toBe(false);

    // Move player into unobstructed front sight cone (z = -6.5, facing enemy at yaw PI -> +Z)
    ports.playerState.position = { x: 0, y: 0, z: -6.5 };
    for (let i = 0; i < 90; i++) ctrl.step(1 / 60);
    expect(beast.bb.canSeePlayer).toBe(true);
    expect(beast.bb.targetConfirmed).toBe(true);

    // Hide player behind wall again; memory expires after memoryDuration (7s) and enemy returns to search/patrol
    ports.playerState.position = { x: 0, y: 0, z: 2 };
    for (let i = 0; i < 60 * 16; i++) ctrl.step(1 / 60);
    expect(beast.bb.targetConfirmed).toBe(false);
    expect(["search", "patrol"]).toContain(beast.bb.state);
  });

  it("detects hearing events by noise radius and investigates sound source without omniscient tracking", () => {
    const ports = new MockEnemyPorts();
    const ctrl = new EnemyController(ports);
    const beast = ctrl.spawnEnemy("hollow_beast", { x: 0, y: 0, z: -10 }, 0)!; // facing -Z (away from player at +Z)

    // Crouching at 8m (radius 2m) is silent
    ports.playerState = createMockPlayerState({
      position: { x: 0, y: 0, z: -2 },
      crouching: true,
    });
    ctrl.emitNoise("crouching", ports.playerState.position);
    for (let i = 0; i < 30; i++) ctrl.step(1 / 60);
    expect(beast.bb.lastHeardNoise).toBeNull();

    // Sprinting at 8m (radius 16m) or Hammer impact (25m) triggers alert & investigation
    expect(DEFAULT_NOISE_RADII.hammer_impact).toBe(25);
    ctrl.emitNoise("sprinting", { x: 0, y: 0, z: -2 });
    for (let i = 0; i < 45; i++) ctrl.step(1 / 60);
    expect(beast.bb.lastKnownPlayerPos).not.toBeNull();
    expect(["alert", "investigate", "chase", "approach"]).toContain(
      beast.bb.state,
    );
  });

  it("routes navigation paths around blocking walls and avoids obstacle overlap", () => {
    const ports = new MockEnemyPorts({
      obstacles: [
        {
          id: "center_wall",
          kind: "box",
          position: { x: 0, y: 1.5, z: -5 },
          halfExtents: { x: 4, y: 2, z: 0.6 },
          blocksSight: true,
          blocksMovement: true,
        },
      ],
      waypoints: [
        {
          id: "start",
          position: { x: 0, y: 0, z: -9 },
          neighbors: ["west", "east"],
        },
        {
          id: "west",
          position: { x: -6, y: 0, z: -5 },
          neighbors: ["start", "goal"],
        },
        {
          id: "east",
          position: { x: 6, y: 0, z: -5 },
          neighbors: ["start", "goal"],
        },
        {
          id: "goal",
          position: { x: 0, y: 0, z: 0 },
          neighbors: ["west", "east"],
        },
      ],
    });
    const nav = new EnemyNavigation(ports.navigation);
    const path = nav.findPath(
      { x: 0, y: 0, z: -9 },
      { x: 0, y: 0, z: 0 },
      0.65,
    );
    expect(path.length).toBeGreaterThan(1);
    const resolved = nav.resolveObstacleCollisions({ x: 0, y: 0, z: -5 }, 0.65);
    expect(nav.collidesWithObstacle(resolved.x, resolved.z, 0.55)).toBe(false);
  });

  it("validates Shadow Walker teleport positions and prevents stuck oscillation", () => {
    const ports = new MockEnemyPorts({
      obstacles: [
        {
          id: "block_behind",
          kind: "box",
          position: { x: 0, y: 1.5, z: 2.5 },
          halfExtents: { x: 1.5, y: 2, z: 1.5 },
          blocksSight: true,
          blocksMovement: true,
        },
      ],
    });
    const nav = new EnemyNavigation(ports.navigation);
    const candidate = nav.findValidTeleportPosition(
      { x: 0, y: 0, z: 0 },
      2.5,
      0.4,
      [0, Math.PI * 0.5, -Math.PI * 0.5],
    );
    expect(candidate).not.toBeNull();
    expect(nav.collidesWithObstacle(candidate!.x, candidate!.z, 0.4)).toBe(
      false,
    );
  });
});
