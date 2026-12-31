export type EnemyId =
  | "hollow_beast"
  | "stone_guardian"
  | "shadow_walker"
  | "venom_queen"
  | "fallen_seraph"
  | "forgotten_reflection";

export type EnemyTier = "standard" | "elite" | "boss";

export type HabitatId =
  | "whispering_forest"
  | "shattered_mountains"
  | "forgotten_library"
  | "sunken_temple"
  | "celestial_gateway"
  | "fractured_monument";

export type LocomotionMode =
  | "quadrupedal"
  | "heavy_humanoid"
  | "agile_humanoid"
  | "serpentine"
  | "aerial"
  | "tactical_humanoid";

export type AIState =
  | "dormant"
  | "idle"
  | "patrol"
  | "alert"
  | "investigate"
  | "search"
  | "stalk"
  | "approach"
  | "chase"
  | "reposition"
  | "circle"
  | "retreat"
  | "prepare_attack"
  | "attack"
  | "combo"
  | "defend"
  | "dodge"
  | "counterattack"
  | "recover"
  | "stagger"
  | "enraged"
  | "defeated";

export type DifficultyPreset = "story" | "balanced" | "challenging";

export type WeaponCategory =
  | "echo_blade"
  | "twin_fangs"
  | "earthbreaker"
  | "celestial_spear"
  | "divine_blade"
  | "unknown";

export type AttackVolumeType =
  | "melee_sweep"
  | "bite"
  | "claw"
  | "projectile"
  | "area"
  | "shockwave"
  | "body_collision";

export type ArmourRegionId =
  "left_shoulder" | "right_shoulder" | "chest" | "legs";

export type WeakPointId =
  | "rear_flank"
  | "divine_core"
  | "neck_crystals"
  | "left_wing_crystal"
  | "right_wing_crystal"
  | "back_exposure"
  | "pattern_break";

export type NoiseCategory =
  | "crouching"
  | "walking"
  | "jogging"
  | "sprinting"
  | "jumping"
  | "heavy_landing"
  | "sword_impact"
  | "hammer_impact"
  | "weapon_ability"
  | "environmental";

export type ObservablePlayerAction =
  | "idle"
  | "move"
  | "light_attack"
  | "heavy_attack"
  | "dodge_left"
  | "dodge_right"
  | "dodge_back"
  | "dodge_forward"
  | "parry"
  | "block"
  | "weapon_switch"
  | "ability";

export type StatusEffectType = "poison";

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface NoiseEvent {
  id: string;
  position: Vec3Like;
  category: NoiseCategory;
  radius: number;
  timestamp: number;
  sourceEntityId?: string;
}

export interface StatusEffectSpec {
  type: StatusEffectType;
  duration: number;
  tickInterval: number;
  damagePerTick: number;
  maxStacks: number;
}

export interface EnemyAttackDefinition {
  id: string;
  name: string;
  prepareTime: number;
  telegraphDuration: number;
  activeWindow: number;
  recoveryDuration: number;
  minRange: number;
  range: number;
  damage: number;
  postureDamage: number;
  knockback: number;
  cooldown: number;
  blockable: boolean;
  parryable: boolean;
  dodgeable: boolean;
  unblockable?: boolean;
  requiredMovementState: readonly LocomotionMode[] | "any";
  volumeType: AttackVolumeType;
  volumeRadius: number;
  arcAngle: number;
  hitLimit: number;
  multiStrikeCount?: number;
  projectileSpeed?: number;
  projectileCount?: number;
  shockwaveMaxRadius?: number;
  shockwaveSpeed?: number;
  jumpable?: boolean;
  tracksDuringPrepare?: boolean;
  locksTargetOnTelegraph?: boolean;
  createsPoisonPool?: boolean;
  exposesWeakPoint?: WeakPointId;
  statusEffect?: StatusEffectSpec;
  vfxRef: string;
  animRef: string;
  phaseMin?: number;
  weight?: number;
}

export interface ArmourRegionDefinition {
  id: ArmourRegionId;
  label: string;
  durability: number;
  damageReduction: number;
  heavyBonusMultiplier: number;
  exposesOnBreak?: WeakPointId;
}

export interface WeakPointDefinition {
  id: WeakPointId;
  label: string;
  damageMultiplier: number;
  postureMultiplier: number;
  destructible: boolean;
  maxIntegrity?: number;
  requiresExposureState?: readonly AIState[];
  requiresArmourBroken?: ArmourRegionId;
  isRearCone?: boolean;
}

export interface EnemyPerceptionConfig {
  sightRange: number;
  horizontalFovDeg: number;
  verticalLimitDeg: number;
  suspicionGainRate: number;
  suspicionDecayRate: number;
  confirmThreshold: number;
  memoryDuration: number;
  hearingMultiplier: number;
}

export interface EnemyPhaseThreshold {
  phase: number;
  healthRatio: number;
  label: string;
  aggressionMultiplier: number;
  cooldownMultiplier: number;
  enrageDuration?: number;
}

export interface EnemyDefinition {
  id: EnemyId;
  name: string;
  title: string;
  category: string;
  tier: EnemyTier;
  habitat: HabitatId;
  lore: string;
  recommendedWeapon: WeaponCategory;
  locomotion: LocomotionMode;
  dimensions: {
    height: number;
    radius: number;
    length: number;
  };
  stats: {
    maxHealth: number;
    maxPosture: number;
    postureRegenDelay: number;
    postureRegenRate: number;
    walkSpeed: number;
    chaseSpeed: number;
    turnRate: number;
    armourReduction: number;
    attackRange: number;
    preferredCombatDistance: number;
    staggerDuration: number;
  };
  perception: EnemyPerceptionConfig;
  allowedStates: readonly AIState[];
  attacks: readonly EnemyAttackDefinition[];
  armourRegions: readonly ArmourRegionDefinition[];
  weakPoints: readonly WeakPointDefinition[];
  phases: readonly EnemyPhaseThreshold[];
  groupRole:
    "flanker" | "anchor" | "ambusher" | "controller" | "aerial" | "duelist";
  canFlank: boolean;
  supportsGroupAlert: boolean;
  modelPath: string;
  cinematicDuration: number;
}

export interface DifficultyProfile {
  preset: DifficultyPreset;
  reactionDelay: number;
  aggression: number;
  attackVariance: number;
  recoveryScale: number;
  cooldownScale: number;
  coordinationWeight: number;
  maxSimultaneousMelee: number;
  maxSimultaneousRanged: number;
  adaptationMistakeRate: number;
}

export interface ObstacleVolume {
  id: string;
  kind: "box" | "cylinder";
  position: Vec3Like;
  halfExtents?: Vec3Like;
  radius?: number;
  height?: number;
  blocksSight: boolean;
  blocksMovement: boolean;
}

export interface WaypointNode {
  id: string;
  position: Vec3Like;
  neighbors: string[];
  tag?: "patrol" | "flank" | "vantage" | "pillar" | "water";
}

export interface EnemyDamageRequest {
  sourceEnemyInstanceId: string;
  sourceEnemyId: EnemyId;
  attackId: string;
  attackInstanceId: string;
  amount: number;
  postureDamage: number;
  knockback: Vec3Like;
  hitPosition: Vec3Like;
  blockable: boolean;
  parryable: boolean;
  dodgeable: boolean;
  jumpable?: boolean;
  statusEffect?: StatusEffectSpec;
}

export interface IncomingPlayerHit {
  amount: number;
  postureDamage: number;
  armourMultiplier?: number;
  weaponCategory: WeaponCategory;
  attackType: "light" | "heavy" | "ability" | "counter";
  hitPosition: Vec3Like;
  attackerPosition: Vec3Like;
  attackInstanceId: string;
  targetWeakPoint?: WeakPointId;
  targetArmourRegion?: ArmourRegionId;
}

export interface DamageResolution {
  applied: boolean;
  finalHealthDamage: number;
  finalPostureDamage: number;
  hitWeakPoint?: WeakPointId;
  damagedArmour?: ArmourRegionId;
  armourBroken?: ArmourRegionId;
  crystalBroken?: WeakPointId;
  triggeredStagger: boolean;
  triggeredPhase?: number;
  defeated: boolean;
  reason?: string;
}

export interface SpawnPointConfig {
  id: string;
  group:
    | "forest"
    | "village_outskirts"
    | "mountain_ruins"
    | "temple"
    | "celestial_gateway"
    | "reaping_invasion";
  enemyId: EnemyId;
  position: Vec3Like;
  yaw: number;
  patrolRadius: number;
  activationRange: number;
  despawnDistance: number;
  cooldown: number;
  maxPopulation: number;
  difficultyOverride?: DifficultyPreset;
}

export interface PlayerTendencySnapshot {
  sampleCount: number;
  dominantWeapon: WeaponCategory;
  lightAttackRatio: number;
  heavyAttackRatio: number;
  parryRatio: number;
  preferredDodge: "left" | "right" | "back" | "forward" | "none";
  backDodgeRatio: number;
  averageCombatDistance: number;
  repeatedComboScore: number;
  lastUpdatedTimestamp: number;
}

export type WorldLifecycleEvent =
  | { type: "CycleStarted"; cycle: number }
  | { type: "CorruptionIncreased"; level: number }
  | { type: "PuzzleFailed"; location: Vec3Like; puzzleId: string }
  | { type: "ReapingStarted"; cycle: number }
  | { type: "WorldReset"; cycle: number }
  | { type: "EnemyDefeated"; enemyId: EnemyId; instanceId: string }
  | { type: "BossDefeated"; enemyId: EnemyId; instanceId: string };

export interface EnemyHudSnapshot {
  instanceId: string;
  enemyId: EnemyId;
  name: string;
  title: string;
  tier: EnemyTier;
  health: number;
  maxHealth: number;
  posture: number;
  maxPosture: number;
  phase: number;
  maxPhase: number;
  state: AIState;
  staggered: boolean;
  exposedWeakPoints: WeakPointId[];
  brokenArmour: ArmourRegionId[];
  distanceToPlayer: number;
  targeted: boolean;
  activeStatusEffects: StatusEffectType[];
}
