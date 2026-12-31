import type {
  CorruptionStageIndex,
  EnemyAnchorSpec,
  LocationId,
  TerrainSample,
  Vec2,
  Vec3,
  WeatherProfileId,
} from "../types";

export interface WorldTerrainAdapter {
  sampleHeight(x: number, z: number): number;
  sampleDetails(x: number, z: number): TerrainSample;
  isWalkable(x: number, z: number, maxSlopeDeg?: number): boolean;
  isInsideCave(position: Vec3): boolean;
}

export interface WorldEnemySpawnAdapter {
  getEnemyAnchors(locationId?: LocationId): readonly EnemyAnchorSpec[];
  getArenaNavigationPoints(anchorId: string): readonly Vec3[];
  getFlightBounds(locationId: LocationId): { minY: number; maxY: number; radius: number };
}

export interface WorldCycleEnvironmentAdapter {
  applyCycleTime(remainingSeconds: number, corruptionBoost?: number): {
    stage: CorruptionStageIndex;
    corruptionIntensity: number;
    reapingActive: boolean;
  };
  setWeather(weather: WeatherProfileId): void;
  restoreWorld(): void;
}

export interface WorldDiscoveryPersistenceAdapter {
  getDiscoveredLocations(): readonly LocationId[];
  markDiscovered(id: LocationId): void;
  getCustomWaypoints(): readonly { id: string; label: string; position: Vec2 }[];
  saveCustomWaypoints(waypoints: readonly { id: string; label: string; position: Vec2 }[]): void;
}

export interface WorldAudioZoneAdapter {
  onZoneChanged(
    zone: "village" | "forest" | "mountains" | "caverns" | "temple" | "corrupted",
    corruptionIntensity: number,
  ): void;
  onFootstepWater(position: Vec3, depth: number): void;
}

export interface WorldIntegrationPorts {
  terrain: WorldTerrainAdapter;
  enemySpawns: WorldEnemySpawnAdapter;
  cycleEnvironment: WorldCycleEnvironmentAdapter;
  discoveryPersistence: WorldDiscoveryPersistenceAdapter;
  audioZones: WorldAudioZoneAdapter;
}
