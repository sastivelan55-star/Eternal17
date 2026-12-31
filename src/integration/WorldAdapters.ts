import R from "@dimforge/rapier3d-compat";
import type { EventBus } from "../core/EventBus";
import type { AudioManager } from "../engine/AudioManager";
import type { PhysicsWorld } from "../engine/PhysicsWorld";
import { groups } from "../engine/PhysicsWorld";
import { EnemyWeakness } from "../enemy-system/combat/EnemyWeakness";
import type { EnemySystemPorts, ObservablePlayerState } from "../enemy-system/adapters/contracts";
import type {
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
} from "../enemy-system/types";
import { AETHERIA_LOCATIONS, PHASE5_ENEMY_ANCHORS } from "../open-world/core/WorldRegistry";
import type { HeightMap } from "../open-world/terrain/HeightMap";
import type { Player } from "../player/Player";
import type { WeaponCombatBridge } from "./WeaponCombatBridge";

export interface ProductionPortCallbacks {
  onPlayerDamaged?: (newHealth: number, request: EnemyDamageRequest) => void;
  onEnemyHudUpdated?: (snapshots: readonly EnemyHudSnapshot[]) => void;
  onBossBanner?: (enemyId: EnemyId, title: string | null) => void;
  onPhaseTransition?: (enemyId: EnemyId, phase: number, label: string) => void;
  onRequestBossIntro?: (enemyId: EnemyId, instanceId: string) => Promise<void>;
  onCameraImpulse?: (strength: number) => void;
  isCinematicActive?: () => boolean;
  isDivineShieldActive?: () => boolean;
}

export class ProductionEnemyPorts implements EnemySystemPorts {
  private claimedAttackKeys = new Set<string>();
  private worldListeners = new Set<(e: WorldLifecycleEvent) => void>();
  private cycleTendencies: PlayerTendencySnapshot | null = null;
  private obstacles: ObstacleVolume[] = [];
  private waypoints: WaypointNode[] = [];

  constructor(
    private readonly player: Player,
    private readonly combatBridge: WeaponCombatBridge,
    private readonly heightMap: HeightMap,
    private readonly physicsWorld: PhysicsWorld,
    private readonly bus: EventBus,
    private readonly audioMgr: AudioManager,
    private readonly callbacks: ProductionPortCallbacks = {},
    initialTendencies: PlayerTendencySnapshot | null = null,
  ) {
    this.cycleTendencies = initialTendencies;
    // Generate regional waypoint nodes from Aetheria locations & Phase 5 arenas
    for (const loc of AETHERIA_LOCATIONS) {
      if (loc.underground) continue;
      this.waypoints.push({
        id: `wp_${loc.id}`,
        position: { x: loc.center.x, y: loc.targetElevation, z: loc.center.z },
        neighbors: [],
        tag: "patrol",
      });
    }
    for (const anchor of PHASE5_ENEMY_ANCHORS) {
      this.obstacles.push({
        id: `arena_bound_${anchor.id}`,
        kind: "cylinder",
        position: { x: anchor.position.x, y: anchor.position.y, z: anchor.position.z },
        radius: 0.4,
        height: 0.2,
        blocksSight: false,
        blocksMovement: false,
      });
    }
  }

  private currentPlayerAction(): ObservablePlayerAction {
    if (this.player.motor.dodgeTimer > 0) {
      return this.player.motor.isBackstep ? "dodge_back" : "dodge_left";
    }
    if (this.combatBridge.parryWindow > 0) return "parry";
    if (this.combatBridge.blocking) return "block";
    if (this.combatBridge.armoury.action) {
      const a = this.combatBridge.armoury.action.attack;
      return a.cost >= 18 ? "heavy_attack" : "light_attack";
    }
    return this.player.motor.speed > 0.25 ? "move" : "idle";
  }

  playerObservation = {
    getObservableState: (): ObservablePlayerState => ({
      position: {
        x: this.player.motor.position.x,
        y: this.player.motor.position.y,
        z: this.player.motor.position.z,
      },
      velocity: {
        x: this.player.motor.velocity.x,
        y: this.player.motor.velocity.y,
        z: this.player.motor.velocity.z,
      },
      yaw: this.player.motor.yaw,
      height: 1.8,
      radius: 0.3,
      grounded: this.player.motor.grounded,
      crouching: this.player.motor.crouching,
      sprinting: this.player.motor.sprinting,
      blocking: this.combatBridge.blocking,
      parrying: this.combatBridge.parryWindow > 0,
      dodging: this.player.motor.iframeTimer > 0,
      alive: this.player.health > 0,
      weaponCategory: this.combatBridge.armoury.state.current,
      currentAction: this.currentPlayerAction(),
      actionTimestamp: performance.now() / 1000,
    }),
    isLineOfSightClear: (from: Vec3Like, to: Vec3Like) => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dz = to.z - from.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.1) return true;
      const hit = this.physicsWorld.world.castRay(
        new R.Ray(from, { x: dx / dist, y: dy / dist, z: dz / dist }),
        dist - 0.35,
        true,
        R.QueryFilterFlags.ONLY_FIXED,
        ((65535 << 16) | (groups.environment | groups.ground)) >>> 0,
      );
      return !hit;
    },
  };

  damage = {
    requestPlayerDamage: (request: EnemyDamageRequest) => {
      if (this.claimedAttackKeys.has(request.attackInstanceId)) {
        return { accepted: false, blocked: false, parried: false, dodged: false, damageApplied: 0 };
      }
      this.claimedAttackKeys.add(request.attackInstanceId);
      if (this.claimedAttackKeys.size > 256) this.claimedAttackKeys.clear();

      if (this.callbacks.isDivineShieldActive?.()) {
        return { accepted: false, blocked: true, parried: false, dodged: false, damageApplied: 0 };
      }
      if (this.player.motor.iframeTimer > 0 && request.dodgeable) {
        return { accepted: false, blocked: false, parried: false, dodged: true, damageApplied: 0 };
      }
      if (this.combatBridge.parryWindow > 0 && request.parryable) {
        this.combatBridge.grantEchoCounterOpening(1.4);
        this.audioMgr.click();
        return { accepted: false, blocked: false, parried: true, dodged: false, damageApplied: 0 };
      }
      if (this.combatBridge.blocking && request.blockable) {
        const blockFactor = this.combatBridge.armoury.get(
          this.combatBridge.armoury.state.current,
        ).stats.block;
        const dmg = Math.max(1, Math.round(request.amount * (1 - blockFactor)));
        if (this.player.motor.stamina.spend(request.postureDamage * 0.45)) {
          this.player.health = Math.max(0, this.player.health - dmg);
          this.bus.emit("PlayerDamaged", dmg);
          this.callbacks.onPlayerDamaged?.(this.player.health, request);
          return { accepted: true, blocked: true, parried: false, dodged: false, damageApplied: dmg };
        }
      }

      this.player.health = Math.max(0, this.player.health - request.amount);
      this.bus.emit("PlayerDamaged", request.amount);
      this.callbacks.onPlayerDamaged?.(this.player.health, request);
      this.callbacks.onCameraImpulse?.(0.24);
      return {
        accepted: true,
        blocked: false,
        parried: false,
        dodged: false,
        damageApplied: request.amount,
      };
    },
    onEnemyDamaged: () => {},
    onEnemyDefeated: (_instanceId: string, enemyId: EnemyId) => {
      this.bus.emit("EnemyDefeated", enemyId);
    },
  };

  weaponInteraction = {
    getEquippedCategory: (): WeaponCategory => this.combatBridge.armoury.state.current,
    getArmourBreakBonus: (category: WeaponCategory) =>
      EnemyWeakness.getDefaultArmourBonus(category),
    getWeakPointBonus: (category: WeaponCategory) =>
      category === "celestial_spear" ? 1.25 : 1.0,
    supportsParry: () => true,
  };

  playerCombat = {
    isInRecoveryWindow: () =>
      this.combatBridge.armoury.action?.phase === "Recovery",
    isAttackActive: () =>
      this.combatBridge.armoury.action?.phase === "Strike",
    grantCounterOpening: (duration: number) =>
      this.combatBridge.grantEchoCounterOpening(duration),
    applyPlayerStagger: () => {},
  };

  navigation = {
    sampleTerrainHeight: (x: number, z: number) => this.heightMap.sampleHeight(x, z),
    sampleTerrainSlopeDeg: (x: number, z: number) => this.heightMap.sampleSlopeDeg(x, z),
    getObstacles: () => this.obstacles,
    getWaypoints: () => this.waypoints,
    isPositionWalkable: (x: number, z: number, _radius: number, maxSlopeDeg: number) =>
      Math.max(Math.abs(x), Math.abs(z)) <= 390 &&
      this.heightMap.sampleSlopeDeg(x, z) <= maxSlopeDeg,
  };

  physics = {
    raycastObstacles: (origin: Vec3Like, direction: Vec3Like, maxDistance: number) => {
      const hit = this.physicsWorld.world.castRayAndGetNormal(
        new R.Ray(origin, direction),
        maxDistance,
        true,
        R.QueryFilterFlags.ONLY_FIXED,
        ((65535 << 16) | groups.environment) >>> 0,
      );
      if (!hit) {
        return {
          hit: false,
          distance: maxDistance,
          point: {
            x: origin.x + direction.x * maxDistance,
            y: origin.y + direction.y * maxDistance,
            z: origin.z + direction.z * maxDistance,
          },
          normal: { x: 0, y: 1, z: 0 },
        };
      }
      return {
        hit: true,
        distance: hit.timeOfImpact,
        point: {
          x: origin.x + direction.x * hit.timeOfImpact,
          y: origin.y + direction.y * hit.timeOfImpact,
          z: origin.z + direction.z * hit.timeOfImpact,
        },
        normal: hit.normal,
      };
    },
    resolveSphereObstacles: (position: Vec3Like) => ({ position }),
  };

  animation = {
    playClip: () => {},
    setPoseParam: () => {},
  };

  audio = {
    playCue: (cue: string) => {
      if (cue.includes("shatter") || cue.includes("parry")) this.audioMgr.click();
    },
  };

  worldEvents = {
    emit: (event: WorldLifecycleEvent) => {
      this.worldListeners.forEach((fn) => fn(event));
    },
    subscribe: (listener: (event: WorldLifecycleEvent) => void) => {
      this.worldListeners.add(listener);
      return () => this.worldListeners.delete(listener);
    },
  };

  hud = {
    updateEnemyHud: (snapshots: readonly EnemyHudSnapshot[]) =>
      this.callbacks.onEnemyHudUpdated?.(snapshots),
    showBossBanner: (enemyId: EnemyId, title: string) =>
      this.callbacks.onBossBanner?.(enemyId, title),
    hideBossBanner: (enemyId: EnemyId) =>
      this.callbacks.onBossBanner?.(enemyId, null),
    notifyPhaseTransition: (enemyId: EnemyId, phase: number, label: string) =>
      this.callbacks.onPhaseTransition?.(enemyId, phase, label),
  };

  cinematic = {
    requestEnemyIntro: async (enemyId: EnemyId, instanceId: string) => {
      await this.callbacks.onRequestBossIntro?.(enemyId, instanceId);
    },
    triggerCameraImpulse: (strength: number) =>
      this.callbacks.onCameraImpulse?.(strength),
    isCinematicActive: () => Boolean(this.callbacks.isCinematicActive?.()),
  };

  cycleMemory = {
    readTendencies: () => this.cycleTendencies,
    writeAggregateTendencies: (snapshot: PlayerTendencySnapshot) => {
      this.cycleTendencies = snapshot;
    },
    clearCycleMemory: () => {
      this.cycleTendencies = null;
    },
  };
}
