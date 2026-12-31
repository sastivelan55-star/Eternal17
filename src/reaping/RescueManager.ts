import type { CycleEventBus } from "../cycle-system/CycleEvents";
import type { MemoryManager } from "../memory-system/MemoryManager";
import type { CivilianSnapshot, Phase8NpcAdapter } from "./NpcIntegrationAdapter";

export interface RescueObjectiveState {
  civilianId: string;
  name: string;
  encounterId: string;
  status: "idle" | "threatened" | "rescued" | "lost";
  rewardClaimed: boolean;
}

export class RescueManager {
  private objectives = new Map<string, RescueObjectiveState>();
  private awardedAcrossCycles = new Set<string>();

  constructor(
    private readonly npcAdapter: Phase8NpcAdapter,
    private readonly events?: CycleEventBus,
    private readonly memory?: MemoryManager,
  ) {}

  beginInvasion(cycle: number, regionId = "dawnfall_village"): void {
    this.objectives.clear();
    this.npcAdapter.requestEvacuation(regionId);
    for (const c of this.npcAdapter.getAvailableCivilians()) {
      this.objectives.set(c.id, {
        civilianId: c.id,
        name: c.name,
        encounterId: `reaping_c${cycle}_${c.id}`,
        status: c.threatened ? "threatened" : "idle",
        rewardClaimed: false,
      });
    }
  }

  getActiveObjectives(): RescueObjectiveState[] {
    return [...this.objectives.values()];
  }

  getThreatenedCivilians(): readonly CivilianSnapshot[] {
    return this.npcAdapter.getCivilianThreats();
  }

  completeRescue(civilianId: string, cycle: number): boolean {
    const obj = this.objectives.get(civilianId);
    if (!obj || obj.status === "rescued") return false;
    obj.status = "rescued";
    this.npcAdapter.markCivilianSafe(civilianId);

    const civ = this.npcAdapter.getAvailableCivilians().find((c) => c.id === civilianId);
    let unlockedMemoryId: string | undefined;
    const rewardKey = `${civilianId}:${civ?.rewardMemoryId ?? ""}`;
    if (civ?.rewardMemoryId && !obj.rewardClaimed && !this.awardedAcrossCycles.has(rewardKey)) {
      obj.rewardClaimed = true;
      this.awardedAcrossCycles.add(rewardKey);
      this.memory?.unlock(civ.rewardMemoryId, cycle);
      unlockedMemoryId = civ.rewardMemoryId;
    }

    this.events?.emit("CivilianRescued", {
      cycle,
      civilianId,
      rewardMemoryId: unlockedMemoryId,
    });
    return true;
  }

  getRescuedIds(): string[] {
    return [...this.objectives.values()]
      .filter((o) => o.status === "rescued")
      .map((o) => o.civilianId);
  }

  resetForNextCycle(): void {
    this.objectives.clear();
    this.npcAdapter.clearTemporaryMemories();
  }
}
