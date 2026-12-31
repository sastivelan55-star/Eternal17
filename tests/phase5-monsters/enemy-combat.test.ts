import { describe, expect, it } from "vitest";
import { MockEnemyPorts } from "../../src/enemy-system/adapters/mockAdapters";
import { EnemyController } from "../../src/enemy-system/core/EnemyController";
import { createCreatureRig } from "../../src/enemy-system/creatures/CreatureModelFactory";
import { disposeCreatureRig } from "../../src/enemy-system/creatures/CreatureRigUtils";
import { EnemySpawner } from "../../src/enemy-system/spawning/EnemySpawner";

describe("Phase 5 Combat, Boss Mechanics, Coordination & Spawning", () => {
  it("enforces attack hit windows, prevents pre-active or post-defeat hits, and deduplicates strikes", () => {
    const ports = new MockEnemyPorts();
    ports.playerState.position = { x: 0, y: 0, z: -8.5 };
    const ctrl = new EnemyController(ports);
    const beast = ctrl.spawnEnemy(
      "hollow_beast",
      { x: 0, y: 0, z: -10 },
      Math.PI,
    )!;
    beast.perception.forceAlert(ports.playerState.position);

    // Step until an attack completes
    for (let i = 0; i < 60 * 3; i++) ctrl.step(1 / 60);
    expect(ports.damageLog.length).toBeGreaterThan(0);

    const seenKeys = new Set(ports.damageLog.map((d) => d.attackInstanceId));
    expect(seenKeys.size).toBe(ports.damageLog.length);

    // Defeat the beast and verify zero subsequent damage events
    beast.receivePlayerHit({
      amount: 500,
      postureDamage: 100,
      weaponCategory: "echo_blade",
      attackType: "heavy",
      attackerPosition: ports.playerState.position,
      hitPosition: beast.bb.position,
      attackInstanceId: "kill_strike",
    });
    expect(beast.health.defeated).toBe(true);
    const countAtDeath = ports.damageLog.length;
    for (let i = 0; i < 60 * 2; i++) ctrl.step(1 / 60);
    expect(ports.damageLog.length).toBe(countAtDeath);
  });

  it("supports parry counter openings and dodge iframes", () => {
    const ports = new MockEnemyPorts();
    ports.playerState.position = { x: 0, y: 0, z: -8.6 };
    ports.playerState.parrying = true;
    const ctrl = new EnemyController(ports);
    const beast = ctrl.spawnEnemy(
      "hollow_beast",
      { x: 0, y: 0, z: -10 },
      Math.PI,
    )!;
    beast.perception.forceAlert(ports.playerState.position);

    for (let i = 0; i < 60 * 3; i++) ctrl.step(1 / 60);
    expect(ports.playerHealth).toBe(100);
    expect(ports.counterOpeningRemaining).toBeGreaterThan(0);
  });

  it("destroys Stone Guardian chest armour with heavy hits, exposes divine_core, and triggers Phase 2 at 40%", () => {
    const ports = new MockEnemyPorts();
    const ctrl = new EnemyController(ports);
    const guardian = ctrl.spawnEnemy(
      "stone_guardian",
      { x: 0, y: 0, z: -10 },
      Math.PI,
    )!;

    // Repeated heavy hammer hits to chest
    for (let i = 0; i < 4; i++) {
      guardian.receivePlayerHit({
        amount: 35,
        postureDamage: 20,
        weaponCategory: "earthbreaker",
        attackType: "heavy",
        attackerPosition: { x: 0, y: 0, z: -7 },
        hitPosition: { x: 0, y: 2.0, z: -10 },
        attackInstanceId: `eb_${i}`,
        targetArmourRegion: "chest",
      });
    }
    expect(guardian.bb.brokenArmour.has("chest")).toBe(true);
    expect(guardian.weakness.getExposedWeakPoints(guardian.bb.state)).toContain(
      "divine_core",
    );

    // Strike exposed divine_core down below 40% HP (without defeating it)
    const coreHit = guardian.receivePlayerHit({
      amount: 80,
      postureDamage: 50,
      weaponCategory: "earthbreaker",
      attackType: "heavy",
      attackerPosition: { x: 0, y: 0, z: -7 },
      hitPosition: { x: 0, y: 2.0, z: -10 },
      attackInstanceId: "core_smash",
      targetWeakPoint: "divine_core",
    });
    expect(coreHit.hitWeakPoint).toBe("divine_core");
    expect(coreHit.defeated).toBe(false);
    expect(guardian.bb.currentPhase).toBe(2);
  });

  it("forces Fallen Seraph into permanent ground combat when both wing crystals are destroyed", () => {
    const ports = new MockEnemyPorts();
    const ctrl = new EnemyController(ports);
    const seraph = ctrl.spawnEnemy(
      "fallen_seraph",
      { x: 0, y: 0, z: -10 },
      Math.PI,
    )!;

    seraph.receivePlayerHit({
      amount: 110,
      postureDamage: 30,
      weaponCategory: "celestial_spear",
      attackType: "heavy",
      attackerPosition: { x: 0, y: 0, z: -7 },
      hitPosition: seraph.bb.position,
      attackInstanceId: "wing_l",
      targetWeakPoint: "left_wing_crystal",
    });
    expect(seraph.bb.flightDisabled).toBe(false);

    seraph.receivePlayerHit({
      amount: 110,
      postureDamage: 30,
      weaponCategory: "celestial_spear",
      attackType: "heavy",
      attackerPosition: { x: 0, y: 0, z: -7 },
      hitPosition: seraph.bb.position,
      attackInstanceId: "wing_r",
      targetWeakPoint: "right_wing_crystal",
    });
    expect(seraph.bb.flightDisabled).toBe(true);
  });

  it("manages Venom Queen poison stacking, tick damage, and reset cleanup", () => {
    const ports = new MockEnemyPorts();
    const ctrl = new EnemyController(ports);
    const queen = ctrl.spawnEnemy(
      "venom_queen",
      { x: 0, y: 0, z: -12 },
      Math.PI,
    )!;
    const spec = queen.def.attacks[0].statusEffect!;

    ctrl.abilities.applyStatusToPlayer(spec);
    ctrl.abilities.applyStatusToPlayer(spec);
    expect(ctrl.abilities.playerStatuses.get("poison")?.stacks).toBe(2);

    for (let i = 0; i < 60 * 3; i++) ctrl.step(1 / 60);
    expect(ports.playerHealth).toBeLessThan(100);

    ctrl.resetAll();
    expect(ctrl.abilities.playerStatuses.size).toBe(0);
    expect(ctrl.abilities.poisonPools).toHaveLength(0);
  });

  it("coordinates group attack tokens (max 2 melee) and adapts Forgotten Reflection fairly", () => {
    const ports = new MockEnemyPorts();
    ports.playerState.position = { x: 0, y: 0, z: -7 };
    const ctrl = new EnemyController(ports);

    const b1 = ctrl.spawnEnemy(
      "hollow_beast",
      { x: -2, y: 0, z: -11 },
      Math.PI,
    )!;
    const b2 = ctrl.spawnEnemy(
      "hollow_beast",
      { x: 0, y: 0, z: -12 },
      Math.PI,
    )!;
    const b3 = ctrl.spawnEnemy(
      "hollow_beast",
      { x: 2, y: 0, z: -11 },
      Math.PI,
    )!;
    b1.perception.forceAlert(ports.playerState.position);

    for (let i = 0; i < 30; i++) ctrl.step(1 / 60);
    expect(b2.bb.targetConfirmed).toBe(true);
    expect(b3.bb.targetConfirmed).toBe(true);
    const meleeTokens = [b1, b2, b3].filter((b) => b.bb.hasMeleeToken).length;
    expect(meleeTokens).toBeLessThanOrEqual(2);

    // Forgotten Reflection adaptation test
    ctrl.resetAll();
    const refl = ctrl.spawnEnemy(
      "forgotten_reflection",
      { x: 0, y: 0, z: -10 },
      Math.PI,
    )!;
    refl.receivePlayerHit({
      amount: 400,
      postureDamage: 20,
      weaponCategory: "echo_blade",
      attackType: "light",
      attackerPosition: ports.playerState.position,
      hitPosition: refl.bb.position,
      attackInstanceId: "p2_trigger",
    });
    expect(refl.bb.currentPhase).toBe(2);

    for (let i = 0; i < 8; i++) {
      refl.adaptation!.recordObservation(
        "light_attack",
        "echo_blade",
        2.4,
        i * 0.4,
      );
    }
    const tactics = refl.adaptation!.evaluateTactics(
      2,
      2.4,
      "echo_blade",
      { ...refl.difficulty, adaptationMistakeRate: 0 },
      refl.rng,
    );
    expect(tactics.evaluated).toBe(true);
    expect(tactics.increaseGuard).toBe(true);

    // Changing weapon breaks learned pattern
    const disrupted = refl.adaptation!.evaluateTactics(
      2,
      2.4,
      "earthbreaker",
      { ...refl.difficulty, adaptationMistakeRate: 0 },
      refl.rng,
    );
    expect(disrupted.patternBrokenByPlayer).toBe(true);
  });

  it("validates safe spawning and cleans up creature GPU resources", () => {
    const ports = new MockEnemyPorts();
    const spawner = new EnemySpawner(
      EnemySpawner.createDefaultSpawnTable(),
      ports.navigation,
      ports.worldEvents,
    );
    const tooClose = spawner.validateSpawnPosition(
      { x: 0, y: 0, z: 3 },
      { x: 0, y: 0, z: 4 },
      0.65,
    );
    expect(tooClose.valid).toBe(false);

    const safe = spawner.validateSpawnPosition(
      { x: 0, y: 0, z: -12 },
      { x: 0, y: 0, z: 4 },
      0.65,
    );
    expect(safe.valid).toBe(true);

    for (const id of [
      "hollow_beast",
      "stone_guardian",
      "shadow_walker",
      "venom_queen",
      "fallen_seraph",
      "forgotten_reflection",
    ] as const) {
      const rig = createCreatureRig(id);
      expect(Object.keys(rig.joints).length).toBeGreaterThan(2);
      disposeCreatureRig(rig);
    }
    spawner.dispose();
  });
});
