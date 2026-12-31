export type LocationId =
  | "dawnfall_village"
  | "whispering_forest"
  | "shattered_mountains"
  | "crystal_caverns"
  | "sunken_temple"
  | "forgotten_library"
  | "ashen_battlefield"
  | "mirror_sanctuary"
  | "celestial_gateway"
  | "throne_of_ruin";

export type BiomeId =
  | "village_meadow"
  | "forest"
  | "mountain"
  | "cavern"
  | "temple_basin"
  | "ruins_plateau"
  | "ashen_waste"
  | "sanctuary_water"
  | "celestial"
  | "volcanic_ruin";

export type QualityTier = "low" | "medium" | "high" | "ultra";

export type WeatherProfileId =
  | "clear"
  | "partly_cloudy"
  | "overcast"
  | "light_rain"
  | "mist"
  | "wind"
  | "corrupted_storm";

export type CorruptionStageIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface LocationDefinition {
  id: LocationId;
  name: string;
  subtitle: string;
  biome: BiomeId;
  center: Vec2;
  radius: number;
  plateauRadius: number;
  targetElevation: number;
  underground?: boolean;
  audioZone: "village" | "forest" | "mountains" | "caverns" | "temple" | "corrupted";
  storyHook: string;
}

export interface RoadSegment {
  id: string;
  name: string;
  kind: "primary" | "secondary" | "shortcut";
  width: number;
  points: readonly Vec2[];
}

export interface RiverPath {
  id: string;
  width: number;
  waterLevelOffset: number;
  points: readonly Vec2[];
}

export interface EnemyAnchorSpec {
  id: string;
  enemyId:
    | "hollow_beast"
    | "stone_guardian"
    | "shadow_walker"
    | "venom_queen"
    | "fallen_seraph"
    | "forgotten_reflection";
  locationId: LocationId;
  position: Vec3;
  arenaRadius: number;
  patrolPoints: readonly Vec3[];
  isBoss: boolean;
}

export interface InteractionAnchor {
  id: string;
  kind:
    | "door"
    | "inscription"
    | "mechanism"
    | "statue"
    | "weapon_shrine"
    | "npc_marker"
    | "seal_socket"
    | "forge";
  locationId: LocationId;
  label: string;
  prompt: string;
  position: Vec3;
  radius: number;
  state: "idle" | "open" | "activated" | "read";
  storyText?: string;
}

export interface DestructibleSpec {
  id: string;
  kind: "crate" | "barrel" | "barricade" | "pottery" | "corrupted_crystal";
  locationId: LocationId;
  position: Vec3;
  scale: number;
  health: number;
  state: "intact" | "damaged" | "destroyed";
}

export interface WorldWaypoint {
  id: string;
  label: string;
  position: Vec2;
}

export interface TerrainSample {
  height: number;
  slopeDeg: number;
  moisture: number;
  pathMask: number;
  waterMask: number;
  biome: BiomeId;
  corruptionMask: number;
}

export interface QualitySettings {
  tier: QualityTier;
  chunkLoadRadius: number;
  grassDensity: number;
  treeDensity: number;
  shadowMapSize: number;
  particleDensity: number;
  waterDetail: number;
}
