export interface Events {
  Threshold: { remaining: number; stage: string };
  CycleStarted: number;
  ReapingStarted: number;
  WorldReset: number;
  PlayerDamaged: number;
  EnemyDefeated: string;
  WeaponChanged: string;
  PuzzleCompleted: string;
  PuzzleFailed: string;
  DivineSealActivated: string;
  AbilityUnlocked: string;
  GameSaved: string;
}
export class EventBus {
  private channels = new Map<keyof Events, Set<(value: never) => void>>();
  on<K extends keyof Events>(key: K, fn: (value: Events[K]) => void) {
    const set = this.channels.get(key) ?? new Set();
    this.channels.set(key, set);
    set.add(fn);
    return () => set.delete(fn);
  }
  emit<K extends keyof Events>(key: K, value: Events[K]) {
    this.channels.get(key)?.forEach((fn) => fn(value as never));
  }
}
