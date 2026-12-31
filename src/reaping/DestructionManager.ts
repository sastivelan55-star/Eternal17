import type { DestructibleManager } from "../open-world/exploration/DestructibleManager";

export type DestructionStage = "none" | "structural" | "regional" | "divine_collapse";

export class DestructionManager {
  stage: DestructionStage = "none";
  collapseProgress = 0; // 0..1

  setStage(stage: DestructionStage, destructibles?: DestructibleManager): void {
    this.stage = stage;
    if (stage === "structural" && destructibles) {
      // Break selected village/forest props in Stage A
      for (const item of destructibles.items.slice(0, 3)) {
        if (item.spec.state === "intact") {
          destructibles.damageInRadius(item.spec.position, 2.5, 100);
        }
      }
    }
  }

  update(dt: number): number {
    if (this.stage === "divine_collapse") {
      this.collapseProgress = Math.min(1, this.collapseProgress + dt / 6.5);
    }
    return this.collapseProgress;
  }

  restore(destructibles?: DestructibleManager): void {
    this.stage = "none";
    this.collapseProgress = 0;
    destructibles?.restoreAll();
  }
}
