import type {
  AIState,
  EnemyDamageRequest,
  EnemyHudSnapshot,
  EnemyId,
  ObservablePlayerAction,
  ObstacleVolume,
  PlayerTendencySnapshot,
  Vec3Like,
  WaypointNode,
  WeaponCategory,
  WorldLifecycleEvent,
} from "../types";

export interface ObservablePlayerState {
  position: Vec3Like;
  velocity: Vec3Like;
  yaw: number;
  height: number;
  radius: number;
  grounded: boolean;
  crouching: boolean;
  sprinting: boolean;
  blocking: boolean;
  parrying: boolean;
  dodging: boolean;
  alive: boolean;
  weaponCategory: WeaponCategory;
  currentAction: ObservablePlayerAction;
  actionTimestamp: number;
  lastActionDirection?: Vec3Like;
}

export interface PlayerObservationAdapter {
  getObservableState(): ObservablePlayerState;
  isLineOfSightClear(from: Vec3Like, to: Vec3Like): boolean;
}

export interface PlayerDamageResult {
  accepted: boolean;
  blocked: boolean;
  parried: boolean;
  dodged: boolean;
  damageApplied: number;
}

export interface EnemyDamageAdapter {
  requestPlayerDamage(request: EnemyDamageRequest): PlayerDamageResult;
  onEnemyDamaged(
    instanceId: string,
    enemyId: EnemyId,
    damage: number,
    weakPointHit: boolean,
  ): void;
  onEnemyDefeated(instanceId: string, enemyId: EnemyId): void;
}

export interface WeaponInteractionAdapter {
  getEquippedCategory(): WeaponCategory;
  getArmourBreakBonus(category: WeaponCategory): number;
  getWeakPointBonus(category: WeaponCategory): number;
  supportsParry(): boolean;
}

export interface PlayerCombatAdapter {
  isInRecoveryWindow(): boolean;
  isAttackActive(): boolean;
  grantCounterOpening(duration: number): void;
  applyPlayerStagger(duration: number): void;
}

export interface NavigationAdapter {
  sampleTerrainHeight(x: number, z: number): number;
  sampleTerrainSlopeDeg(x: number, z: number): number;
  getObstacles(): readonly ObstacleVolume[];
  getWaypoints(): readonly WaypointNode[];
  isPositionWalkable(
    x: number,
    z: number,
    radius: number,
    maxSlopeDeg: number,
  ): boolean;
}

export interface PhysicsRaycastHit {
  hit: boolean;
  distance: number;
  point: Vec3Like;
  normal: Vec3Like;
  obstacleId?: string;
}

export interface PhysicsAdapter {
  raycastObstacles(
    origin: Vec3Like,
    direction: Vec3Like,
    maxDistance: number,
  ): PhysicsRaycastHit;
  resolveSphereObstacles(
    position: Vec3Like,
    radius: number,
  ): { position: Vec3Like; collidedObstacleId?: string };
}

export interface AnimationAdapter {
  playClip(
    instanceId: string,
    clipName: string,
    fadeSeconds?: number,
    timeScale?: number,
  ): void;
  setPoseParam(instanceId: string, param: string, value: number): void;
}

export interface EnemyAudioAdapter {
  playCue(
    cue: string,
    position: Vec3Like,
    volume?: number,
    pitch?: number,
  ): void;
}

export interface WorldEventAdapter {
  emit(event: WorldLifecycleEvent): void;
  subscribe(listener: (event: WorldLifecycleEvent) => void): () => void;
}

export interface EnemyHUDAdapter {
  updateEnemyHud(snapshots: readonly EnemyHudSnapshot[]): void;
  showBossBanner(enemyId: EnemyId, title: string): void;
  hideBossBanner(enemyId: EnemyId): void;
  notifyPhaseTransition(enemyId: EnemyId, phase: number, label: string): void;
}

export interface CinematicAdapter {
  requestEnemyIntro(enemyId: EnemyId, instanceId: string): Promise<void>;
  triggerCameraImpulse(strength: number, duration: number): void;
  isCinematicActive(): boolean;
}

export interface CycleMemoryAdapter {
  readTendencies(): PlayerTendencySnapshot | null;
  writeAggregateTendencies(snapshot: PlayerTendencySnapshot): void;
  clearCycleMemory(): void;
}

export interface EnemySystemPorts {
  playerObservation: PlayerObservationAdapter;
  damage: EnemyDamageAdapter;
  weaponInteraction: WeaponInteractionAdapter;
  playerCombat: PlayerCombatAdapter;
  navigation: NavigationAdapter;
  physics: PhysicsAdapter;
  animation: AnimationAdapter;
  audio: EnemyAudioAdapter;
  worldEvents: WorldEventAdapter;
  hud: EnemyHUDAdapter;
  cinematic: CinematicAdapter;
  cycleMemory: CycleMemoryAdapter;
}

export interface EnemyStateTelemetry {
  instanceId: string;
  enemyId: EnemyId;
  state: AIState;
  suspicion: number;
  healthRatio: number;
  postureRatio: number;
  phase: number;
  hasTarget: boolean;
  distanceToPlayer: number;
  activeAttackId: string | null;
}
