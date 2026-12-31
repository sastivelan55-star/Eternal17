import type { CorruptionStageIndex, LocationId, Vec3, WeatherProfileId } from "../types";

export interface WorldEventMap {
  LocationDiscovered: { id: LocationId; name: string; subtitle: string };
  RegionChanged: { from: LocationId | null; to: LocationId | null };
  CorruptionStageChanged: { stage: CorruptionStageIndex; label: string; intensity: number };
  WeatherChanged: { weather: WeatherProfileId };
  WaterEntered: { position: Vec3; depth: number };
  ObjectInteracted: { id: string; kind: string; state: string };
  DestructibleBroken: { id: string; kind: string; position: Vec3 };
  ChunkLoaded: { key: string; cx: number; cz: number };
  ChunkUnloaded: { key: string; cx: number; cz: number };
  WorldRestored: { cycle: number };
}

export class WorldEventBus {
  private channels = new Map<keyof WorldEventMap, Set<(payload: never) => void>>();

  on<K extends keyof WorldEventMap>(
    key: K,
    listener: (payload: WorldEventMap[K]) => void,
  ): () => void {
    const set = this.channels.get(key) ?? new Set();
    this.channels.set(key, set);
    set.add(listener as (payload: never) => void);
    return () => set.delete(listener as (payload: never) => void);
  }

  emit<K extends keyof WorldEventMap>(key: K, payload: WorldEventMap[K]): void {
    this.channels.get(key)?.forEach((fn) => fn(payload as never));
  }

  clear(): void {
    this.channels.clear();
  }
}
