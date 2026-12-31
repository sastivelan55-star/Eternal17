import type { CycleStateId } from "./CycleConfig";

export interface CycleEventMap {
  CycleStarted: { cycle: number };
  CycleThresholdReached: { cycle: number; id: string; remaining: number; label: string };
  WorldDisturbed: { cycle: number; remaining: number };
  AncientTemplesActivated: { cycle: number; remaining: number };
  TempleActivated: { cycle: number; templeId: string };
  SealAvailable: { cycle: number; sealId: string };
  HiddenClueRevealed: { cycle: number; clueId: string; locationId: string };
  PuzzleWindowOpened: { cycle: number; windowId: string };
  CorruptionStarted: { cycle: number; remaining: number };
  DivinePresenceDetected: { cycle: number; remaining: number };
  ReapingWarning: { cycle: number; message: string; remaining: number };
  ReapingStarted: { cycle: number };
  ResourceHarvestStarted: { cycle: number; duration: number };
  MonsterInvasionStarted: { cycle: number; wave: number };
  CivilianRescued: { cycle: number; civilianId: string; rewardMemoryId?: string };
  WorldCollapseStarted: { cycle: number };
  WorldResetStarted: { cycle: number; fromState: CycleStateId };
  WorldResetCompleted: { cycle: number; nextCycle: number; durationMs: number };
  MemoryFragmentUnlocked: { cycle: number; memoryId: string; title: string };
  NextCycleStarted: { cycle: number };
  // Phase 8 NPC integration events
  NPCDangerState: { cycle: number; level: "disturbed" | "dying" | "reaping" };
  NPCSeekShelter: { cycle: number; regionId: string };
  NPCFlee: { cycle: number; threatPosition: { x: number; y: number; z: number } };
  VillageEmergency: { cycle: number; active: boolean };
}

export class CycleEventBus {
  private channels = new Map<keyof CycleEventMap, Set<(payload: never) => void>>();

  on<K extends keyof CycleEventMap>(
    key: K,
    listener: (payload: CycleEventMap[K]) => void,
  ): () => void {
    const set = this.channels.get(key) ?? new Set();
    this.channels.set(key, set);
    set.add(listener as (payload: never) => void);
    return () => set.delete(listener as (payload: never) => void);
  }

  emit<K extends keyof CycleEventMap>(key: K, payload: CycleEventMap[K]): void {
    this.channels.get(key)?.forEach((fn) => fn(payload as never));
  }

  get subscriptionCount(): number {
    let total = 0;
    for (const set of this.channels.values()) total += set.size;
    return total;
  }

  clear(): void {
    this.channels.clear();
  }
}
