import { describe, expect, it } from "vitest";
import * as T from "three";
import { CycleManager } from "../../src/cycle-system/CycleManager";
import { EchoPlayback } from "../../src/memory-system/EchoPlayback";
import { MemoryManager } from "../../src/memory-system/MemoryManager";
import { SimulatedVillageCivilians } from "../../src/reaping/NpcIntegrationAdapter";
import { ReapingDirector } from "../../src/reaping/ReapingDirector";
import { RescueManager } from "../../src/reaping/RescueManager";
import { migrate, validateV3, type SaveV1, type SaveV2, type SaveV3 } from "../../src/save/SaveStore";
import { CycleClock } from "../../src/timeloop/CycleClock";
import { ResetCoordinator } from "../../src/world-reset/ResetCoordinator";

describe("Phase 7 — Eternal Cycle, Reaping, Reset & Memory Systems", () => {
  it("initializes at 17:00 (1020s) and processes all thresholds on large time jumps without duplicates", () => {
    const clock = new CycleClock();
    const cm = new CycleManager(clock, 17017);
    const eventsFired: string[] = [];

    cm.events.on("WorldDisturbed", () => eventsFired.push("WorldDisturbed"));
    cm.events.on("AncientTemplesActivated", () => eventsFired.push("AncientTemplesActivated"));
    cm.events.on("CorruptionStarted", () => eventsFired.push("CorruptionStarted"));
    cm.events.on("DivinePresenceDetected", () => eventsFired.push("DivinePresenceDetected"));
    cm.events.on("ReapingWarning", () => eventsFired.push("ReapingWarning"));
    cm.events.on("ReapingStarted", () => eventsFired.push("ReapingStarted"));

    cm.startCycle();
    expect(cm.remaining).toBe(1020);
    expect(cm.display).toBe("17:00");

    // Large jump straight to 00:00 should still fire all intermediate thresholds once
    cm.jumpToRemaining(0);
    expect(cm.remaining).toBe(0);
    expect(eventsFired).toEqual([
      "WorldDisturbed",
      "AncientTemplesActivated",
      "CorruptionStarted",
      "DivinePresenceDetected",
      "ReapingWarning",
      "ReapingStarted",
    ]);

    // Ticking further at 0 never goes negative or refires ReapingStarted
    cm.tick(10);
    expect(cm.remaining).toBe(0);
    expect(eventsFired.filter((e) => e === "ReapingStarted")).toHaveLength(1);
  });

  it("executes 10 consecutive world resets deterministically without duplicate cycle increments", () => {
    const clock = new CycleClock();
    const cm = new CycleManager(clock, 17017);
    const coordinator = new ResetCoordinator(cm);
    const memory = new MemoryManager(cm.events);
    const npc = new SimulatedVillageCivilians();
    const reaping = new ReapingDirector(cm, npc, memory);

    const persistentWeapons = ["echo_blade", "twin_fangs"];
    let tempEnemyAlive = true;

    coordinator.register({
      id: "test_subsystems",
      clearTransientState: () => {
        tempEnemyAlive = false;
        reaping.restore();
      },
      restoreBaseline: () => {
        tempEnemyAlive = true;
      },
      applyPersistentState: () => {
        expect(persistentWeapons).toContain("twin_fangs");
      },
      validateReset: () => tempEnemyAlive && persistentWeapons.length === 2,
    });

    cm.startCycle();
    memory.unlock("the_first_reaping", 1);

    for (let i = 1; i <= 10; i++) {
      const report = coordinator.executeReset();
      expect(report).not.toBeNull();
      expect(report?.fromCycle).toBe(i);
      expect(report?.toCycle).toBe(i + 1);
      expect(report?.validated).toBe(true);
      expect(cm.cycle).toBe(i + 1);
      expect(cm.remaining).toBe(1020);
      expect(memory.has("the_first_reaping")).toBe(true);
    }

    expect(cm.cycle).toBe(11);
    expect(cm.getVariation().seed).toBe(cm.getVariation().seed);
  });

  it("prevents duplicate rescue rewards across cycles and resets temporary civilian state", () => {
    const clock = new CycleClock();
    const cm = new CycleManager(clock);
    const memory = new MemoryManager(cm.events);
    const npc = new SimulatedVillageCivilians();
    const rescue = new RescueManager(npc, cm.events, memory);

    rescue.beginInvasion(1, "dawnfall_village");
    expect(rescue.getThreatenedCivilians().length).toBeGreaterThanOrEqual(2);

    expect(rescue.completeRescue("npc_lyra", 1)).toBe(true);
    expect(memory.has("rescued_lyra")).toBe(true);

    // Duplicate rescue in same cycle returns false
    expect(rescue.completeRescue("npc_lyra", 1)).toBe(false);

    // Resetting clears temporary civilian memory; rescuing again in Cycle 2 does not duplicate memory
    rescue.resetForNextCycle();
    expect(npc.getCivilianThreats()).toHaveLength(0);
    rescue.beginInvasion(2, "dawnfall_village");
    expect(rescue.completeRescue("npc_lyra", 2)).toBe(true);
    expect(memory.getAll().filter((m) => m.id === "rescued_lyra")).toHaveLength(1);
  });

  it("enforces Echo Memory unlock, cooldown, and bounded record history", () => {
    const scene = new T.Scene();
    const echo = new EchoPlayback(scene);
    const pos = { x: 0, y: 4, z: 72 };

    // Locked before first reset
    expect(echo.activate(pos, false).activated).toBe(false);

    for (let i = 0; i < 30; i++) {
      echo.recordEvent({
        id: `rec_${i}`,
        cycle: 1,
        label: `Echo ${i}`,
        position: { x: i, y: 4, z: 72 },
        yaw: 0,
        kind: "villager_flee",
      });
    }
    expect(echo.recordCount).toBe(24);

    // Unlocked after first cycle
    const res = echo.activate(pos, true);
    expect(res.activated).toBe(true);
    expect(echo.activeTimer).toBe(5.0);
    expect(echo.cooldownTimer).toBe(15.0);
    // Cannot re-trigger during cooldown
    expect(echo.activate(pos, true).activated).toBe(false);

    echo.dispose();
  });

  it("migrates SaveV1 and SaveV2 cleanly to SaveV3 and rejects corrupted saves", () => {
    const v1: SaveV1 = {
      version: 1,
      id: "autosave",
      playerName: "Jack",
      chapter: "Aetheria",
      cycle: 1,
      remaining: 900,
      position: [0, 4, 88],
      health: 100,
      stamina: 100,
      weapons: ["echo_blade"],
      inventory: [],
      abilities: ["echo_blade"],
      seals: [],
      locations: ["dawnfall_village"],
      memories: [],
      decisions: {},
      playtime: 120,
      lastSaved: 1700000000000,
    };

    const m1 = migrate(v1);
    expect(m1?.version).toBe(3);
    expect(validateV3(m1)).toBe(true);
    expect(m1?.memoriesSnapshot?.echoUnlocked).toBe(false);

    const v2: SaveV2 = { ...v1, version: 2, cycle: 2, waypoints: [] };
    const m2 = migrate(v2);
    expect(m2?.version).toBe(3);
    expect(m2?.memoriesSnapshot?.echoUnlocked).toBe(true);

    const v3: SaveV3 = {
      ...m2!,
      memoriesSnapshot: {
        unlocked: [{ id: "the_first_reaping", discoveredCycle: 1, discoveredAt: 1 }],
        echoUnlocked: true,
      },
      discoveredScars: ["scar_bracelet"],
    };
    expect(validateV3(v3)).toBe(true);
    expect(migrate({ version: 99, bogus: true })).toBeNull();
  });
});
