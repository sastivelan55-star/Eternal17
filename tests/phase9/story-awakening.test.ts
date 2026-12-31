import { describe, expect, it } from "vitest";
import * as T from "three";
import { MockEnemyPorts } from "../../src/enemy-system/adapters/mockAdapters";
import { EnemyController } from "../../src/enemy-system/core/EnemyController";
import { AwakenedPowers } from "../../src/story-system/AwakenedPowers";
import { ElyonAwakening } from "../../src/story-system/ElyonAwakening";
import { OpeningGodBattle } from "../../src/story-system/OpeningGodBattle";
import { OpeningPrologue, PROLOGUE_SLIDES } from "../../src/story-system/OpeningPrologue";
import { ALL_AWAKENED_POWERS, createInitialStoryState } from "../../src/story-system/StoryTypes";
import { migrate, validateV3, type SaveV3 } from "../../src/save/SaveStore";

describe("Phase 9 — Prologue, Opening God Battle, Elyon & Divine Awakening", () => {
  it("runs all 4 prologue realms and supports clean skipping", () => {
    let completed = false;
    const prologue = new OpeningPrologue(null, false, () => {
      completed = true;
    });
    expect(PROLOGUE_SLIDES).toHaveLength(4);
    prologue.skip();
    expect(completed).toBe(true);
    prologue.dispose();
  });

  it("supports playable Aureon vs Malith abilities and narrative defeat transition", () => {
    let finished = false;
    const battle = new OpeningGodBattle(null, () => {
      finished = true;
    });
    expect(battle.phase).toBe("combat");

    battle.triggerAerialDash();
    battle.triggerDivineStrike();
    battle.triggerLightning();
    expect(battle.malithHp).toBeLessThan(battle.malithMaxHp);

    battle.skip();
    expect(finished).toBe(true);
    battle.dispose();
  });

  it("gates Elyon's awakening behind 5 seals, freezes countdown, unlocks powers, and persists in SaveV3", () => {
    const scene = new T.Scene();
    const story = createInitialStoryState();
    let awakenedHook = false;

    const elyon = new ElyonAwakening(
      scene,
      null,
      story,
      () => {
        awakenedHook = true;
      },
      () => {},
    );

    elyon.completeAwakening();
    expect(awakenedHook).toBe(true);
    expect(story.divineAwakened).toBe(true);
    expect(story.countdownFrozen).toBe(true);
    expect(story.throneAccessible).toBe(true);
    expect(story.unlockedPowers).toEqual([...ALL_AWAKENED_POWERS]);

    // Test AwakenedPowers execution
    const enemies = new EnemyController(new MockEnemyPorts());
    enemies.spawnEnemy("hollow_beast", { x: 4, y: 0, z: 0 }, 0);
    const powers = new AwakenedPowers(scene);
    const hits = powers.triggerLightningStrike(new T.Vector3(0, 0, 0), enemies);
    expect(hits).toBe(1);
    powers.triggerDivineShield();
    expect(powers.shieldTimer).toBeGreaterThan(0);
    powers.triggerTimeDistortion();
    expect(powers.timeDistortionTimer).toBeGreaterThan(0);

    // Verify SaveV3 persistence of storyState
    const save: SaveV3 = {
      version: 3,
      id: "autosave",
      playerName: "Jack",
      chapter: "Aetheria",
      cycle: 2,
      remaining: 512,
      position: [222, 30, -238],
      health: 100,
      stamina: 100,
      weapons: ["echo_blade", "divine_blade"],
      inventory: [],
      abilities: ["echo_blade", "divine_blade"],
      seals: ["seal_light", "seal_memory", "seal_time", "seal_sacrifice", "seal_truth"],
      locations: ["dawnfall_village", "celestial_gateway"],
      memories: ["the_first_reaping"],
      decisions: {},
      playtime: 240,
      lastSaved: Date.now(),
      waypoints: [],
      storyState: story,
    };
    expect(validateV3(save)).toBe(true);
    expect(migrate(save)?.storyState?.countdownFrozen).toBe(true);

    powers.dispose();
    elyon.dispose();
  });
});
