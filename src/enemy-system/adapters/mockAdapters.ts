import { EnemyWeakness } from "../combat/EnemyWeakness";
import { segmentIntersectsObstacle } from "../perception/EnemyPerception";
import type {
  EnemyDamageRequest,
  EnemyHudSnapshot,
  ObstacleVolume,
  PlayerTendencySnapshot,
  Vec3Like,
  WaypointNode,
  WeaponCategory,
  WorldLifecycleEvent,
} from "../types";
import type {
  CinematicAdapter,
  EnemyHUDAdapter,
  EnemySystemPorts,
  ObservablePlayerState,
  PlayerDamageResult,
} from "./contracts";

export interface MockWorldConfig {
  heightSampler?: (x: number, z: number) => number;
  obstacles?: ObstacleVolume[];
  waypoints?: WaypointNode[];
}

export function createMockPlayerState(
  overrides: Partial<ObservablePlayerState> = {},
): ObservablePlayerState {
  return {
    position: { x: 0, y: 0, z: 4 },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: 0,
    height: 1.8,
    radius: 0.32,
    grounded: true,
    crouching: false,
    sprinting: false,
    blocking: false,
    parrying: false,
    dodging: false,
    alive: true,
    weaponCategory: "echo_blade",
    currentAction: "idle",
    actionTimestamp: 0,
    ...overrides,
  };
}

export class MockEnemyPorts implements EnemySystemPorts {
  playerState: ObservablePlayerState;
  playerHealth = 100;
  playerMaxHealth = 100;
  playerRecoveryWindow = false;
  playerAttackActive = false;
  counterOpeningRemaining = 0;
  obstacles: ObstacleVolume[];
  waypoints: WaypointNode[];
  heightSampler: (x: number, z: number) => number;
  damageLog: EnemyDamageRequest[] = [];
  eventLog: WorldLifecycleEvent[] = [];
  hudSnapshots: readonly EnemyHudSnapshot[] = [];
  private listeners = new Set<(e: WorldLifecycleEvent) => void>();
  private cycleMemoryData: PlayerTendencySnapshot | null = null;
  private claimedAttackKeys = new Set<string>();

  constructor(
    config: MockWorldConfig = {},
    initialPlayer?: Partial<ObservablePlayerState>,
  ) {
    this.heightSampler = config.heightSampler ?? (() => 0);
    this.obstacles = config.obstacles ?? [];
    this.waypoints = config.waypoints ?? [];
    this.playerState = createMockPlayerState(initialPlayer);
  }

  playerObservation = {
    getObservableState: () => this.playerState,
    isLineOfSightClear: (from: Vec3Like, to: Vec3Like) => {
      for (const obs of this.obstacles) {
        if (segmentIntersectsObstacle(from, to, obs)) return false;
      }
      return true;
    },
  };

  damage = {
    requestPlayerDamage: (request: EnemyDamageRequest): PlayerDamageResult => {
      if (this.claimedAttackKeys.has(request.attackInstanceId)) {
        return {
          accepted: false,
          blocked: false,
          parried: false,
          dodged: false,
          damageApplied: 0,
        };
      }
      this.claimedAttackKeys.add(request.attackInstanceId);
      if (this.claimedAttackKeys.size > 256) this.claimedAttackKeys.clear();

      if (this.playerState.dodging && request.dodgeable) {
        return {
          accepted: false,
          blocked: false,
          parried: false,
          dodged: true,
          damageApplied: 0,
        };
      }
      if (this.playerState.parrying && request.parryable) {
        return {
          accepted: false,
          blocked: false,
          parried: true,
          dodged: false,
          damageApplied: 0,
        };
      }
      if (this.playerState.blocking && request.blockable) {
        const chip = Math.round(request.amount * 0.2);
        this.playerHealth = Math.max(0, this.playerHealth - chip);
        this.damageLog.push(request);
        return {
          accepted: true,
          blocked: true,
          parried: false,
          dodged: false,
          damageApplied: chip,
        };
      }
      this.playerHealth = Math.max(0, this.playerHealth - request.amount);
      if (this.playerHealth <= 0) this.playerState.alive = false;
      this.damageLog.push(request);
      return {
        accepted: true,
        blocked: false,
        parried: false,
        dodged: false,
        damageApplied: request.amount,
      };
    },
    onEnemyDamaged: () => {},
    onEnemyDefeated: () => {},
  };

  weaponInteraction = {
    getEquippedCategory: (): WeaponCategory => this.playerState.weaponCategory,
    getArmourBreakBonus: (category: WeaponCategory) =>
      EnemyWeakness.getDefaultArmourBonus(category),
    getWeakPointBonus: (category: WeaponCategory) =>
      category === "celestial_spear" ? 1.25 : 1.0,
    supportsParry: () => true,
  };

  playerCombat = {
    isInRecoveryWindow: () => this.playerRecoveryWindow,
    isAttackActive: () => this.playerAttackActive,
    grantCounterOpening: (duration: number) => {
      this.counterOpeningRemaining = Math.max(
        this.counterOpeningRemaining,
        duration,
      );
    },
    applyPlayerStagger: () => {},
  };

  navigation = {
    sampleTerrainHeight: (x: number, z: number) => this.heightSampler(x, z),
    sampleTerrainSlopeDeg: (x: number, z: number) => {
      const e = 0.5;
      const hx =
        (this.heightSampler(x + e, z) - this.heightSampler(x - e, z)) / (2 * e);
      const hz =
        (this.heightSampler(x, z + e) - this.heightSampler(x, z - e)) / (2 * e);
      return (Math.atan(Math.hypot(hx, hz)) * 180) / Math.PI;
    },
    getObstacles: () => this.obstacles,
    getWaypoints: () => this.waypoints,
    isPositionWalkable: (
      x: number,
      z: number,
      radius: number,
      maxSlopeDeg: number,
    ) => {
      if (Math.max(Math.abs(x), Math.abs(z)) > 70) return false;
      if (this.navigation.sampleTerrainSlopeDeg(x, z) > maxSlopeDeg)
        return false;
      for (const obs of this.obstacles) {
        if (!obs.blocksMovement) continue;
        if (obs.kind === "cylinder") {
          const r = (obs.radius ?? 0.5) + radius;
          if (Math.hypot(x - obs.position.x, z - obs.position.z) < r)
            return false;
        } else {
          const ext = obs.halfExtents ?? { x: 0.5, y: 1, z: 0.5 };
          const cx = Math.max(
            obs.position.x - ext.x,
            Math.min(x, obs.position.x + ext.x),
          );
          const cz = Math.max(
            obs.position.z - ext.z,
            Math.min(z, obs.position.z + ext.z),
          );
          if (Math.hypot(x - cx, z - cz) < radius) return false;
        }
      }
      return true;
    },
  };

  physics = {
    raycastObstacles: (
      origin: Vec3Like,
      direction: Vec3Like,
      maxDistance: number,
    ) => {
      const to = {
        x: origin.x + direction.x * maxDistance,
        y: origin.y + direction.y * maxDistance,
        z: origin.z + direction.z * maxDistance,
      };
      for (const obs of this.obstacles) {
        if (segmentIntersectsObstacle(origin, to, obs)) {
          return {
            hit: true,
            distance: maxDistance * 0.5,
            point: {
              x: (origin.x + to.x) * 0.5,
              y: (origin.y + to.y) * 0.5,
              z: (origin.z + to.z) * 0.5,
            },
            normal: { x: -direction.x, y: 0, z: -direction.z },
            obstacleId: obs.id,
          };
        }
      }
      return {
        hit: false,
        distance: maxDistance,
        point: to,
        normal: { x: 0, y: 1, z: 0 },
      };
    },
    resolveSphereObstacles: (position: Vec3Like) => ({ position }),
  };

  animation = {
    playClip: () => {},
    setPoseParam: () => {},
  };

  audio = {
    playCue: () => {},
  };

  worldEvents = {
    emit: (event: WorldLifecycleEvent) => {
      this.eventLog.push(event);
      this.listeners.forEach((fn) => fn(event));
    },
    subscribe: (listener: (event: WorldLifecycleEvent) => void) => {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    },
  };

  hud: EnemyHUDAdapter = {
    updateEnemyHud: (snapshots: readonly EnemyHudSnapshot[]) => {
      this.hudSnapshots = snapshots;
    },
    showBossBanner: () => {},
    hideBossBanner: () => {},
    notifyPhaseTransition: () => {},
  };

  cinematic: CinematicAdapter = {
    requestEnemyIntro: async () => {},
    triggerCameraImpulse: () => {},
    isCinematicActive: () => false,
  };

  cycleMemory = {
    readTendencies: () => this.cycleMemoryData,
    writeAggregateTendencies: (snapshot: PlayerTendencySnapshot) => {
      this.cycleMemoryData = snapshot;
    },
    clearCycleMemory: () => {
      this.cycleMemoryData = null;
    },
  };
}
