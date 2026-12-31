import type {
  AIState,
  ArmourRegionId,
  EnemyAttackDefinition,
  NoiseEvent,
  ObservablePlayerAction,
  Vec3Like,
  WeaponCategory,
  WeakPointId,
} from "../types";

export interface ObservedPlayerActionRecord {
  action: ObservablePlayerAction;
  weaponCategory: WeaponCategory;
  distance: number;
  timestamp: number;
}

export class EnemyBlackboard {
  state: AIState = "idle";
  previousState: AIState = "idle";
  stateElapsed = 0;

  position: Vec3Like = { x: 0, y: 0, z: 0 };
  previousPosition: Vec3Like = { x: 0, y: 0, z: 0 };
  velocity: Vec3Like = { x: 0, y: 0, z: 0 };
  yaw = 0;
  pitch = 0;
  bank = 0;
  altitude = 0;
  grounded = true;
  burrowed = false;
  vanished = false;
  flightDisabled = false;

  spawnPosition: Vec3Like = { x: 0, y: 0, z: 0 };
  patrolWaypoints: Vec3Like[] = [];
  patrolIndex = 0;
  moveTarget: Vec3Like | null = null;
  path: Vec3Like[] = [];
  pathIndex = 0;
  pathRecalcTimer = 0;
  stuckTimer = 0;
  lastProgressPosition: Vec3Like = { x: 0, y: 0, z: 0 };

  distanceToPlayer = Infinity;
  canSeePlayer = false;
  suspicion = 0;
  targetConfirmed = false;
  lastKnownPlayerPos: Vec3Like | null = null;
  memoryTimer = 0;
  lastHeardNoise: NoiseEvent | null = null;
  searchAnchor: Vec3Like | null = null;
  searchTimer = 0;
  investigateTimer = 0;

  observedWeapon: WeaponCategory = "unknown";
  recentPlayerActions: ObservedPlayerActionRecord[] = [];
  playerRecovering = false;
  playerAttacking = false;

  currentPhase = 1;
  enragedTimer = 0;
  reactionDelayTimer = 0;
  aiDecisionTimer = 0;

  activeAttack: EnemyAttackDefinition | null = null;
  activeAttackInstanceId: string | null = null;
  attackSubPhase: "none" | "prepare" | "telegraph" | "active" | "recovery" =
    "none";
  attackPhaseTimer = 0;
  attackHitsDealt = 0;
  lockedTargetPos: Vec3Like | null = null;
  attackCooldowns = new Map<string, number>();

  hasMeleeToken = false;
  hasRangedToken = false;
  assignedFlankAngle = 0;
  alertedByGroup = false;
  circleDirection: 1 | -1 = 1;
  repositionTimer = 0;

  brokenArmour = new Set<ArmourRegionId>();
  destroyedWeakPoints = new Set<WeakPointId>();
  exposedWeakPoints = new Set<WeakPointId>();

  activeStatusEffects = new Set<"poison">();
  animationClip = "Idle";
  animationTimeScale = 1;

  resetForSpawn(pos: Vec3Like, yaw = 0): void {
    this.state = "idle";
    this.previousState = "idle";
    this.stateElapsed = 0;
    this.position = { ...pos };
    this.previousPosition = { ...pos };
    this.lastProgressPosition = { ...pos };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = yaw;
    this.pitch = 0;
    this.bank = 0;
    this.altitude = 0;
    this.grounded = true;
    this.burrowed = false;
    this.vanished = false;
    this.flightDisabled = false;
    this.spawnPosition = { ...pos };
    this.moveTarget = null;
    this.path = [];
    this.pathIndex = 0;
    this.pathRecalcTimer = 0;
    this.stuckTimer = 0;
    this.distanceToPlayer = Infinity;
    this.canSeePlayer = false;
    this.suspicion = 0;
    this.targetConfirmed = false;
    this.lastKnownPlayerPos = null;
    this.memoryTimer = 0;
    this.lastHeardNoise = null;
    this.searchAnchor = null;
    this.searchTimer = 0;
    this.investigateTimer = 0;
    this.observedWeapon = "unknown";
    this.recentPlayerActions = [];
    this.currentPhase = 1;
    this.enragedTimer = 0;
    this.reactionDelayTimer = 0;
    this.aiDecisionTimer = 0;
    this.activeAttack = null;
    this.activeAttackInstanceId = null;
    this.attackSubPhase = "none";
    this.attackPhaseTimer = 0;
    this.attackHitsDealt = 0;
    this.lockedTargetPos = null;
    this.attackCooldowns.clear();
    this.hasMeleeToken = false;
    this.hasRangedToken = false;
    this.alertedByGroup = false;
    this.brokenArmour.clear();
    this.destroyedWeakPoints.clear();
    this.exposedWeakPoints.clear();
    this.activeStatusEffects.clear();
    this.animationClip = "Idle";
    this.animationTimeScale = 1;
  }

  recordPlayerAction(
    action: ObservablePlayerAction,
    weaponCategory: WeaponCategory,
    distance: number,
    timestamp: number,
  ): void {
    this.observedWeapon = weaponCategory;
    const prev = this.recentPlayerActions[this.recentPlayerActions.length - 1];
    if (prev && prev.action === action && timestamp - prev.timestamp < 0.15) {
      return;
    }
    this.recentPlayerActions.push({
      action,
      weaponCategory,
      distance,
      timestamp,
    });
    if (this.recentPlayerActions.length > 36) {
      this.recentPlayerActions.shift();
    }
  }
}
