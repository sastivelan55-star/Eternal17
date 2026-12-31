import type { CycleEventBus } from "../cycle-system/CycleEvents";
import {
  MEMORY_CATALOG,
  type MemoryCategory,
  type UnlockedMemory,
} from "./MemoryFragment";

export interface MemorySnapshot {
  unlocked: { id: string; discoveredCycle: number; discoveredAt: number }[];
  echoUnlocked: boolean;
}

export class MemoryManager {
  private unlocked = new Map<string, UnlockedMemory>();
  echoUnlocked = false;

  constructor(private readonly events?: CycleEventBus) {}

  unlock(id: string, cycle: number): UnlockedMemory | null {
    if (this.unlocked.has(id)) return null;
    const def = MEMORY_CATALOG[id];
    if (!def) return null;
    const entry: UnlockedMemory = {
      ...def,
      discoveredCycle: cycle,
      discoveredAt: Date.now(),
    };
    this.unlocked.set(id, entry);
    this.events?.emit("MemoryFragmentUnlocked", {
      cycle,
      memoryId: id,
      title: def.title,
    });
    return entry;
  }

  has(id: string): boolean {
    return this.unlocked.has(id);
  }

  getAll(): UnlockedMemory[] {
    return [...this.unlocked.values()].sort((a, b) => a.discoveredCycle - b.discoveredCycle);
  }

  getByCategory(cat: MemoryCategory): UnlockedMemory[] {
    return this.getAll().filter((m) => m.category === cat);
  }

  get count(): number {
    return this.unlocked.size;
  }

  unlockEchoMemory(): void {
    this.echoUnlocked = true;
  }

  serialize(): MemorySnapshot {
    return {
      unlocked: [...this.unlocked.values()].map((m) => ({
        id: m.id,
        discoveredCycle: m.discoveredCycle,
        discoveredAt: m.discoveredAt,
      })),
      echoUnlocked: this.echoUnlocked,
    };
  }

  restore(snapshot?: MemorySnapshot | null): void {
    this.unlocked.clear();
    this.echoUnlocked = Boolean(snapshot?.echoUnlocked);
    if (!snapshot) return;
    for (const item of snapshot.unlocked) {
      const def = MEMORY_CATALOG[item.id];
      if (!def) continue;
      this.unlocked.set(item.id, {
        ...def,
        discoveredCycle: item.discoveredCycle,
        discoveredAt: item.discoveredAt,
      });
    }
  }
}
