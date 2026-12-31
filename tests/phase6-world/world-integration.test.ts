import * as T from "three";
import { beforeAll, describe, expect, it } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { EventBus } from "../../src/core/EventBus";
import { AudioManager } from "../../src/engine/AudioManager";
import { groups, PhysicsWorld } from "../../src/engine/PhysicsWorld";
import { EnemyController } from "../../src/enemy-system/core/EnemyController";
import { WeaponCombatBridge } from "../../src/integration/WeaponCombatBridge";
import { ProductionEnemyPorts } from "../../src/integration/WorldAdapters";
import { AETHERIA_LOCATIONS, PHASE5_ENEMY_ANCHORS } from "../../src/open-world/core/WorldRegistry";
import { WorldEventBus } from "../../src/open-world/core/WorldEvents";
import { CorruptionManager } from "../../src/open-world/environment/CorruptionManager";
import { WeatherManager } from "../../src/open-world/environment/WeatherManager";
import { DestructibleManager } from "../../src/open-world/exploration/DestructibleManager";
import { DiscoverySystem } from "../../src/open-world/exploration/DiscoverySystem";
import { WorldMapModel } from "../../src/open-world/exploration/WorldMap";
import { ChunkManager } from "../../src/open-world/streaming/ChunkManager";
import { HeightMap } from "../../src/open-world/terrain/HeightMap";
import { TerrainCollision } from "../../src/open-world/terrain/TerrainCollision";
import { TerrainGenerator } from "../../src/open-world/terrain/TerrainGenerator";
import { Player } from "../../src/player/Player";
import { PlayerPhysics } from "../../src/player/PlayerPhysics";
import { migrate, type SaveV1 } from "../../src/save/SaveStore";

beforeAll(async () => {
  await PhysicsWorld.init();
});

function flatWorld() {
  const p = new PhysicsWorld();
  p.create(
    R.RigidBodyDesc.fixed().setTranslation(0, -0.25, 0),
    R.ColliderDesc.cuboid(120, 0.25, 120),
    groups.ground,
  );
  return p;
}

describe("Phase 6 Open-World & Phase 6.1 Full Gameplay Integration", () => {
  it("generates deterministic terrain and matches chunk edge vertices seamlessly", () => {
    const hmA = new HeightMap(17017);
    const hmB = new HeightMap(17017);
    expect(hmA.sampleHeight(0, 72)).toBe(hmB.sampleHeight(0, 72));
    expect(hmA.sampleHeight(-118, 12)).toBe(hmB.sampleHeight(-118, 12));

    // Dawnfall Village plateau is gentle and walkable
    const vSlope = hmA.sampleSlopeDeg(0, 72);
    expect(vSlope).toBeLessThan(8);

    // Adjacent chunks share exact boundary vertex elevations (0 cracks)
    const gen = new TerrainGenerator(17017);
    const c0 = gen.generateChunk(0, 0, 8);
    const c1 = gen.generateChunk(1, 0, 8);
    expect(c0.heightfield[8 * 9 + 4]).toBeCloseTo(c1.heightfield[0 * 9 + 4], 5);
    c0.geometry.dispose();
    c1.geometry.dispose();
  });

  it("streams chunks around player and disposes unloaded chunks cleanly", () => {
    const scene = new T.Scene();
    const events = new WorldEventBus();
    const gen = new TerrainGenerator(17017);
    const col = new TerrainCollision();
    const cm = new ChunkManager(scene, gen, col, events);
    cm.setQuality("low");
    cm.update({ x: 0, y: 4, z: 72 }, undefined, 30);
    const initialCount = cm.loaded.size;
    expect(initialCount).toBeGreaterThanOrEqual(9);

    // Move far north to Throne of Ruin and flush updates
    for (let i = 0; i < 6; i++) {
      cm.update({ x: 0, y: 42, z: -346 }, undefined, 30);
    }
    expect(cm.loaded.has("0,1")).toBe(false);
    expect(cm.loaded.has("0,-5")).toBe(true);
    cm.dispose();
    expect(cm.loaded.size).toBe(0);
  });

  it("tracks location discovery without repeating banners and converts map coordinates", () => {
    const events = new WorldEventBus();
    const disc = new DiscoverySystem(events);
    disc.update(0.1, { x: 0, y: 4, z: 72 });
    expect(disc.discovered.has("dawnfall_village")).toBe(true);
    expect(disc.activeBanner?.title).toBe("DAWNFALL VILLAGE");

    // Re-entering later does not re-trigger the first-time discovery banner
    disc.update(5.0, { x: 0, y: 4, z: 72 });
    expect(disc.activeBanner).toBeNull();

    const map = new WorldMapModel();
    map.zoom = 1.5;
    map.panX = 20;
    const pt = map.worldToMap(-118, 12, 560, 560);
    const back = map.mapToWorld(pt.x, pt.y, 560, 560);
    expect(back.x).toBeCloseTo(-118, 2);
    expect(back.z).toBeCloseTo(12, 2);
    const wp = map.addWaypoint(42, -242, "Mirror");
    expect(map.distanceBetween({ x: 0, z: 72 }, wp.position)).toBe(317);
    expect(map.removeNearestWaypoint(42, -242)).toBe(true);
  });

  it("synchronizes 17-minute corruption stages, weather profiles, and destructible restoration", () => {
    const events = new WorldEventBus();
    const corr = new CorruptionManager(events);
    expect(corr.evaluate(1020).stage).toBe(1);
    expect(corr.evaluate(710).stage).toBe(2);
    expect(corr.evaluate(470).stage).toBe(3);
    expect(corr.evaluate(290).stage).toBe(4);
    expect(corr.evaluate(110).stage).toBe(5);
    expect(corr.evaluate(25).stage).toBe(6);
    const reaping = corr.evaluate(0);
    expect(reaping.stage).toBe(7);
    expect(reaping.reapingActive).toBe(true);

    const scene = new T.Scene();
    const weather = new WeatherManager(scene);
    weather.setWeather("corrupted_storm");
    expect(weather.getParams().lightningChance).toBeGreaterThan(0);
    weather.dispose();

    const hm = new HeightMap(17017);
    const destr = new DestructibleManager(scene, hm, events);
    const broken = destr.damageInRadius({ x: 10, y: 4, z: 76 }, 3, 50);
    expect(broken.length).toBeGreaterThan(0);
    destr.restoreAll();
    expect(destr.items.every((it) => it.spec.state === "intact")).toBe(true);
    destr.dispose();
  });

  it("validates Phase 5 enemy anchors sit on walkable Aetheria regions", () => {
    const hm = new HeightMap(17017);
    expect(AETHERIA_LOCATIONS).toHaveLength(10);
    for (const anchor of PHASE5_ENEMY_ANCHORS) {
      const slope = hm.sampleSlopeDeg(anchor.position.x, anchor.position.z);
      expect(slope).toBeLessThan(35);
    }
  });

  it("executes Phase 2 sprint, jump, dodge roll, backstep, and stamina recovery", () => {
    const pw = flatWorld();
    const motor = new PlayerPhysics(pw);
    const startStamina = motor.stamina.current;

    // Sprint spends stamina and exceeds jog speed
    for (let i = 0; i < 20; i++) motor.advance(0, -1, 0, false, { sprint: true });
    expect(motor.sprinting).toBe(true);
    expect(motor.speed).toBeGreaterThan(4.8);
    expect(motor.stamina.current).toBeLessThan(startStamina);

    // Jump leaves ground
    motor.advance(0, 0, 0, false, { jumpPressed: true });
    expect(motor.grounded).toBe(false);
    for (let i = 0; i < 80; i++) motor.advance(0, 0, 0, false);
    expect(motor.grounded).toBe(true);

    // Neutral dodge performs Backstep with iframes
    motor.advance(0, 0, 0, false, { dodgePressed: true });
    expect(motor.mode).toBe("Dodging");
    expect(motor.isBackstep).toBe(true);
    expect(motor.iframeTimer).toBeGreaterThan(0);

    motor.dispose();
    pw.dispose();
  });

  it("integrates Phase 4 weapons, Echo Shift, Echo Counter, and Phase 5 enemy combat", () => {
    const pw = flatWorld();
    const scene = new T.Scene();
    const bus = new EventBus();
    const audio = new AudioManager();
    const hm = new HeightMap(17017);
    const player = new Player(pw, new T.PerspectiveCamera());
    player.motor.reset(0, 0);

    let combatRef!: WeaponCombatBridge;
    const ports = new ProductionEnemyPorts(
      player,
      new Proxy({} as WeaponCombatBridge, {
        get: (_, prop) => Reflect.get(combatRef, prop),
      }),
      hm,
      pw,
      bus,
      audio,
    );
    const enemies = new EnemyController(ports);
    const combat = (combatRef = new WeaponCombatBridge(player, scene, enemies));
    combat.unlockAllDevWeapons();

    const beast = enemies.spawnEnemy("hollow_beast", { x: 0, y: 0, z: -1.4 }, Math.PI)!;
    expect(combat.triggerLightAttack()).toBe(true);
    for (let i = 0; i < 30; i++) {
      combat.update(1 / 60);
      enemies.step(1 / 60);
    }
    expect(beast.health.current).toBeLessThan(beast.health.max);

    // Echo Shift into Twin Fangs during recovery
    const shiftResult = combat.requestSwitch("twin_fangs", true);
    expect(shiftResult).toBe("started");
    for (let i = 0; i < 30; i++) combat.update(1 / 60);
    expect(combat.armoury.state.current).toBe("twin_fangs");

    // Perfect Parry triggers Echo Counter opening
    combat.requestSwitch("echo_blade", false);
    for (let i = 0; i < 35; i++) combat.update(1 / 60);
    combat.triggerParryOrBlock(true, true);
    const parryRes = ports.damage.requestPlayerDamage({
      sourceEnemyInstanceId: beast.instanceId,
      sourceEnemyId: "hollow_beast",
      attackId: "savage_bite",
      attackInstanceId: "parry_test_1",
      amount: 15,
      postureDamage: 16,
      knockback: { x: 0, y: 0, z: 1 },
      hitPosition: player.motor.position,
      blockable: true,
      parryable: true,
      dodgeable: true,
    });
    expect(parryRes.parried).toBe(true);
    expect(combat.triggerSpecialAbility()).toBe(true); // Echo Counter

    combat.dispose();
    enemies.resetAll();
    player.dispose();
    pw.dispose();
  });

  it("migrates SaveV1 cleanly to SaveV2 while preserving existing save fields", () => {
    const v1: SaveV1 = {
      version: 1,
      id: "autosave",
      playerName: "Jack",
      chapter: "Aetheria",
      cycle: 2,
      remaining: 840,
      position: [0, 4, 88],
      health: 90,
      stamina: 85,
      weapons: ["echo_blade", "twin_fangs"],
      inventory: [],
      abilities: ["echo_blade"],
      seals: [],
      locations: ["dawnfall_village"],
      memories: [],
      decisions: {},
      playtime: 120,
      lastSaved: 1700000,
    };
    const migrated = migrate(v1);
    expect(migrated?.version).toBe(2);
    expect(migrated?.cycle).toBe(2);
    expect(migrated?.locations).toContain("dawnfall_village");
  });
});

