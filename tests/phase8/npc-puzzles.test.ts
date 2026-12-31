import { describe, expect, it } from "vitest";
import * as T from "three";
import { CycleEventBus } from "../../src/cycle-system/CycleEvents";
import { DivinePuzzleManager } from "../../src/divine-puzzles/DivinePuzzleManager";
import { EnemyController } from "../../src/enemy-system/core/EnemyController";
import { MockEnemyPorts } from "../../src/enemy-system/adapters/mockAdapters";
import { getDialogueEntry } from "../../src/npc-system/NpcDialogueData";
import { NpcManager } from "../../src/npc-system/NpcManager";

describe("Phase 8 — Living NPCs, Lyra Storyline & Five Divine Seals", () => {
  it("populates Dawnfall Village with 8 distinct NPCs and handles fleeing & reset via Phase8NpcAdapter", () => {
    const scene = new T.Scene();
    const events = new CycleEventBus();
    const npcs = new NpcManager(scene, undefined, events);

    expect(npcs.npcs).toHaveLength(8);
    expect(npcs.getAvailableCivilians().map((c) => c.id)).toContain("npc_lyra");
    expect(npcs.getAvailableCivilians().map((c) => c.id)).toContain("npc_blacksmith");

    // Normal morning update
    npcs.update(0.1, { x: 0, y: 4, z: 88 }, 900, []);
    const lyra = npcs.npcs.find((n) => n.profile.id === "npc_lyra")!;
    expect(["working", "walking"]).toContain(lyra.activity);

    // Village emergency triggers evacuation & fleeing
    events.emit("VillageEmergency", { cycle: 1, active: true });
    events.emit("NPCSeekShelter", { cycle: 1, regionId: "dawnfall_village" });
    npcs.update(0.1, { x: 0, y: 4, z: 88 }, 30, []);
    expect(["fleeing", "sheltered"]).toContain(lyra.activity);
    expect(npcs.getCivilianThreats().length).toBe(8);

    // Reset clears temporary fear/memories
    npcs.clearTemporaryMemories();
    expect(npcs.getCivilianThreats()).toHaveLength(0);
    npcs.dispose();
  });

  it("delivers Lyra's Cycle 2+ amnesia dialogue and Protected Bracelet branching", () => {
    const c1 = getDialogueEntry("npc_lyra", 1, false, 0);
    expect(c1.strange.choices?.some((ch) => ch.effect === "give_bracelet")).toBe(true);

    const c2 = getDialogueEntry("npc_lyra", 2, true, 50);
    expect(c2.start.line).toBe("Have we met before?");
    expect(c2.more_times.line).toBe("More times than you could ever remember.");
    expect(c2.start.choices?.some((ch) => ch.requiresBracelet)).toBe(true);
  });

  it("solves all five Divine Seals, summons escalating monsters on failure, and unlocks Celestial Gateway", () => {
    const enemies = new EnemyController(new MockEnemyPorts());
    const puzzles = new DivinePuzzleManager();
    const pos = { x: 138, y: 1.5, z: 30 };

    // Failed Light puzzle summons Hollow Beast
    const fail1 = puzzles.submitLightPuzzle(enemies, pos);
    expect(fail1.success).toBe(false);
    expect(fail1.summonedEnemy).toBe("hollow_beast");
    expect(enemies.entities).toHaveLength(1);

    // Failed Time puzzle before 08:00 summons Shadow Walker (2nd failure)
    const fail2 = puzzles.submitTimePuzzle(900, enemies, pos);
    expect(fail2.success).toBe(false);
    expect(fail2.summonedEnemy).toBe("shadow_walker");

    // Solve Light (target 90, 180, 45 from initial 0, 45, 90)
    puzzles.rotateMirror(0);
    puzzles.rotateMirror(0); // 90
    puzzles.rotateMirror(1);
    puzzles.rotateMirror(1);
    puzzles.rotateMirror(1); // 180
    puzzles.rotateMirror(2);
    puzzles.rotateMirror(2);
    puzzles.rotateMirror(2);
    puzzles.rotateMirror(2); // 45 (via mod 225: 90+45=135,180,0,45)
    expect(puzzles.submitLightPuzzle(enemies, pos).success).toBe(true);

    // Solve Memory
    expect(puzzles.pushMemorySymbol("Aureon", enemies, pos)).toBeNull();
    expect(puzzles.pushMemorySymbol("XVII", enemies, pos)).toBeNull();
    expect(puzzles.pushMemorySymbol("Mirror", enemies, pos)).toBeNull();
    expect(puzzles.pushMemorySymbol("Elyon", enemies, pos)?.success).toBe(true);

    // Solve Time (<= 480)
    expect(puzzles.submitTimePuzzle(420, enemies, pos).success).toBe(true);

    // Solve Sacrifice
    expect(puzzles.submitSacrificePuzzle("shield_villager", enemies, pos).success).toBe(true);

    // Solve Truth
    const truthOut = puzzles.submitTruthPuzzle(
      [
        "Aureon — God of Creation",
        "Malith — Goddess of Destruction & Rebirth",
        "Elyon — God of Balance",
      ],
      enemies,
      pos,
    );
    expect(truthOut.success).toBe(true);
    expect(truthOut.gatewayUnlocked).toBe(true);
    expect(puzzles.completedCount).toBe(5);
  });
});
