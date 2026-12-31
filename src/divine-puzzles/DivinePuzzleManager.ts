import type { EnemyController } from "../enemy-system/core/EnemyController";
import type { EnemyId } from "../enemy-system/types";
import { DIVINE_SEALS, type SealDefinition, type SealId } from "./DivineSealTypes";

export interface PuzzleOutcome {
  success: boolean;
  sealId: SealId;
  message: string;
  summonedEnemy?: EnemyId;
  gatewayUnlocked?: boolean;
}

export class DivinePuzzleManager {
  readonly completed = new Set<SealId>();
  failureCount = 0;

  // Light puzzle state: 3 mirrors in degrees [0, 45, 90, 135, 180]
  mirrorAngles: [number, number, number] = [0, 45, 90];
  readonly mirrorTarget: readonly [number, number, number] = [90, 180, 45];

  // Memory puzzle state
  readonly memoryTargetSequence = ["Aureon", "XVII", "Mirror", "Elyon"] as const;
  memoryInput: string[] = [];

  // Truth puzzle state
  readonly truthTargetOrder = [
    "Aureon — God of Creation",
    "Malith — Goddess of Destruction & Rebirth",
    "Elyon — God of Balance",
  ] as const;

  constructor(initialCompleted: readonly string[] = []) {
    for (const id of initialCompleted) {
      if (DIVINE_SEALS.some((s) => s.id === id)) {
        this.completed.add(id as SealId);
      }
    }
  }

  get gatewayUnlocked(): boolean {
    return this.completed.size >= DIVINE_SEALS.length;
  }

  get completedCount(): number {
    return this.completed.size;
  }

  getSeal(id: SealId): SealDefinition | undefined {
    return DIVINE_SEALS.find((s) => s.id === id);
  }

  findNearestSeal(pos: { x: number; z: number }, radius = 4.5): SealDefinition | null {
    for (const s of DIVINE_SEALS) {
      if (Math.hypot(s.position.x - pos.x, s.position.z - pos.z) <= radius) {
        return s;
      }
    }
    return null;
  }

  rotateMirror(index: 0 | 1 | 2): void {
    this.mirrorAngles[index] = (this.mirrorAngles[index] + 45) % 225;
  }

  submitLightPuzzle(enemies?: EnemyController, playerPos?: { x: number; y: number; z: number }): PuzzleOutcome {
    const ok =
      this.mirrorAngles[0] === this.mirrorTarget[0] &&
      this.mirrorAngles[1] === this.mirrorTarget[1] &&
      this.mirrorAngles[2] === this.mirrorTarget[2];
    if (ok) return this.markCompleted("seal_light", "Sunlight converges! The Seal of Light awakens.");
    return this.handleFailure("seal_light", "The beams scatter into shadow.", enemies, playerPos);
  }

  pushMemorySymbol(
    symbol: string,
    enemies?: EnemyController,
    playerPos?: { x: number; y: number; z: number },
  ): PuzzleOutcome | null {
    this.memoryInput.push(symbol);
    const idx = this.memoryInput.length - 1;
    if (this.memoryInput[idx] !== this.memoryTargetSequence[idx]) {
      this.memoryInput = [];
      return this.handleFailure(
        "seal_memory",
        "The fractured mirror rejects the false memory!",
        enemies,
        playerPos,
      );
    }
    if (this.memoryInput.length === this.memoryTargetSequence.length) {
      this.memoryInput = [];
      return this.markCompleted("seal_memory", "The eternal sequence holds! Seal of Memory unlocked.");
    }
    return null;
  }

  submitTimePuzzle(
    remainingSeconds: number,
    enemies?: EnemyController,
    playerPos?: { x: number; y: number; z: number },
  ): PuzzleOutcome {
    if (remainingSeconds <= 480) {
      return this.markCompleted(
        "seal_time",
        "The eight-minute resonance aligns! Seal of Time unlocked.",
      );
    }
    return this.handleFailure(
      "seal_time",
      "The monument stays dormant before 08:00 remaining.",
      enemies,
      playerPos,
    );
  }

  submitSacrificePuzzle(
    choice: "shield_villager" | "claim_power",
    enemies?: EnemyController,
    playerPos?: { x: number; y: number; z: number },
  ): PuzzleOutcome {
    if (choice === "shield_villager") {
      return this.markCompleted(
        "seal_sacrifice",
        "Selfless light answers your vow. Seal of Sacrifice unlocked.",
      );
    }
    return this.handleFailure(
      "seal_sacrifice",
      "Malith feeds on your greed and sends a hunter!",
      enemies,
      playerPos,
    );
  }

  submitTruthPuzzle(
    ordered: readonly string[],
    enemies?: EnemyController,
    playerPos?: { x: number; y: number; z: number },
  ): PuzzleOutcome {
    const ok =
      ordered.length === 3 &&
      ordered[0] === this.truthTargetOrder[0] &&
      ordered[1] === this.truthTargetOrder[1] &&
      ordered[2] === this.truthTargetOrder[2];
    if (ok) {
      return this.markCompleted(
        "seal_truth",
        "The three-god chronicle stands restored. Seal of Truth unlocked.",
      );
    }
    return this.handleFailure(
      "seal_truth",
      "Erased history fractures and summons an assassin!",
      enemies,
      playerPos,
    );
  }

  private markCompleted(sealId: SealId, message: string): PuzzleOutcome {
    this.completed.add(sealId);
    return {
      success: true,
      sealId,
      message,
      gatewayUnlocked: this.gatewayUnlocked,
    };
  }

  private handleFailure(
    sealId: SealId,
    message: string,
    enemies?: EnemyController,
    playerPos?: { x: number; y: number; z: number },
  ): PuzzleOutcome {
    this.failureCount++;
    const summoned: EnemyId =
      this.failureCount >= 3
        ? "stone_guardian"
        : this.failureCount === 2
          ? "shadow_walker"
          : "hollow_beast";

    if (enemies && playerPos) {
      enemies.spawnEnemy(
        summoned,
        { x: playerPos.x + 8, y: playerPos.y, z: playerPos.z + 6 },
        Math.PI,
      );
    }
    return {
      success: false,
      sealId,
      message,
      summonedEnemy: summoned,
      gatewayUnlocked: this.gatewayUnlocked,
    };
  }

  serialize(): string[] {
    return [...this.completed];
  }
}
