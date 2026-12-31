import { ReflectionAdaptation } from "../adaptation/ReflectionAdaptation";
import type {
  EnemySystemPorts,
  ObservablePlayerState,
} from "../adapters/contracts";
import type { EnemyAbilityManager } from "../abilities/EnemyAbility";
import { EnemyStateMachine } from "../ai/EnemyStateMachine";
import { UtilitySelector } from "../ai/UtilitySelector";
import { EnemyCombat } from "../combat/EnemyCombat";
import { EnemyHealth } from "../combat/EnemyHealth";
import { EnemyPosture } from "../combat/EnemyPosture";
import { EnemyWeakness } from "../combat/EnemyWeakness";
import { SeededRandom, getDifficultyProfile } from "../config/EnemyDifficulty";
import type { EnemyCoordinator } from "../encounters/EnemyCoordinator";
import { EnemyMovement } from "../movement/EnemyMovement";
import type { EnemyNavigation } from "../navigation/EnemyNavigation";
import { EnemyMemory } from "../perception/EnemyMemory";
import { EnemyPerception } from "../perception/EnemyPerception";
import type {
  DamageResolution,
  DifficultyPreset,
  DifficultyProfile,
  EnemyDefinition,
  EnemyHudSnapshot,
  IncomingPlayerHit,
  NoiseEvent,
  ObstacleVolume,
  Vec3Like,
} from "../types";
import { EnemyBlackboard } from "./EnemyBlackboard";

export interface EnemyEntityCallbacks {
  onVfxEvent?: (event: string, position: Vec3Like, enemy: EnemyEntity) => void;
}

export class EnemyEntity {
  readonly bb = new EnemyBlackboard();
  readonly health: EnemyHealth;
  readonly posture: EnemyPosture;
  readonly weakness: EnemyWeakness;
  readonly memory: EnemyMemory;
  readonly perception: EnemyPerception;
  readonly movement: EnemyMovement;
  readonly fsm: EnemyStateMachine;
  readonly selector = new UtilitySelector();
  readonly combat = new EnemyCombat();
  readonly adaptation?: ReflectionAdaptation;
  readonly rng: SeededRandom;
  difficulty: DifficultyProfile;

  private aiAccumulator = 0;

  constructor(
    readonly instanceId: string,
    readonly def: EnemyDefinition,
    readonly nav: EnemyNavigation,
    readonly ports: EnemySystemPorts,
    difficultyPreset: DifficultyPreset = "balanced",
    seed = 17017,
    private readonly callbacks: EnemyEntityCallbacks = {},
  ) {
    this.rng = new SeededRandom(seed);
    this.difficulty = getDifficultyProfile(difficultyPreset);
    this.health = new EnemyHealth(def.stats.maxHealth, def.phases);
    this.posture = new EnemyPosture(
      def.stats.maxPosture,
      def.stats.postureRegenDelay,
      def.stats.postureRegenRate,
    );
    this.weakness = new EnemyWeakness(
      def.armourRegions,
      def.weakPoints,
      def.stats.armourReduction,
    );
    this.memory = new EnemyMemory(def.perception.memoryDuration);
    this.perception = new EnemyPerception(def.perception, this.memory);
    this.movement = new EnemyMovement(def, nav);
    this.fsm = new EnemyStateMachine(def, this.bb, {
      onEnter: (state) => {
        if (state === "defeated") {
          this.combat.cancelActiveAttack(this.bb);
          this.bb.hasMeleeToken = false;
          this.bb.hasRangedToken = false;
        }
      },
    });
    if (def.id === "forgotten_reflection") {
      this.adaptation = new ReflectionAdaptation(
        ports.cycleMemory.readTendencies(),
      );
    }
  }

  spawn(position: Vec3Like, yaw = 0, patrolWaypoints: Vec3Like[] = []): void {
    const y = this.nav.sampleGroundHeight(position.x, position.z);
    const grounded = { x: position.x, y, z: position.z };
    this.health.reset();
    this.posture.reset();
    this.weakness.reset();
    this.perception.reset();
    this.bb.resetForSpawn(grounded, yaw);
    this.bb.patrolWaypoints =
      patrolWaypoints.length > 0
        ? patrolWaypoints
        : [
            { x: grounded.x + 5, y, z: grounded.z },
            { x: grounded.x - 5, y, z: grounded.z + 4 },
          ];
    this.movement.resetSegments(grounded, yaw);
    this.fsm.transition(patrolWaypoints.length > 0 ? "patrol" : "idle", true);
    if (this.def.tier === "boss") {
      this.ports.hud.showBossBanner(
        this.def.id,
        `${this.def.name} — ${this.def.title}`,
      );
    }
  }

  setDifficulty(preset: DifficultyPreset): void {
    this.difficulty = getDifficultyProfile(preset);
  }

  receivePlayerHit(hit: IncomingPlayerHit): DamageResolution {
    if (this.health.defeated || this.bb.state === "defeated") {
      return {
        applied: false,
        finalHealthDamage: 0,
        finalPostureDamage: 0,
        triggeredStagger: false,
        defeated: true,
        reason: "Already defeated",
      };
    }

    if (this.bb.burrowed || this.bb.vanished) {
      return {
        applied: false,
        finalHealthDamage: 0,
        finalPostureDamage: 0,
        triggeredStagger: false,
        defeated: false,
        reason: "Target evading underground or in shadow",
      };
    }

    // Forgotten Reflection Phase 2+ defensive guard / counter on repetitive light attacks
    if (
      this.def.id === "forgotten_reflection" &&
      this.adaptation &&
      this.bb.currentPhase >= 2 &&
      this.bb.state === "defend" &&
      hit.attackType === "light"
    ) {
      const reduced = Math.round(hit.amount * 0.25);
      this.health.applyDamage(reduced);
      this.ports.audio.playCue("reflection_parry", this.bb.position, 0.9);
      this.callbacks.onVfxEvent?.("spark_deflect", this.bb.position, this);
      return {
        applied: true,
        finalHealthDamage: reduced,
        finalPostureDamage: 0,
        triggeredStagger: false,
        defeated: false,
        reason: "Deflected by adaptive guard",
      };
    }

    const armourBonus = this.ports.weaponInteraction.getArmourBreakBonus(
      hit.weaponCategory,
    );
    const wpBonus = this.ports.weaponInteraction.getWeakPointBonus(
      hit.weaponCategory,
    );

    const evalHit = this.weakness.evaluateIncomingHit(
      hit,
      this.bb.state,
      this.bb.position,
      this.bb.yaw,
      armourBonus,
      wpBonus,
    );

    const finalDmg = Math.max(
      1,
      Math.round(hit.amount * evalHit.healthMultiplier),
    );
    const finalPosture = Math.round(
      hit.postureDamage * evalHit.postureMultiplier,
    );

    const dmgRes = this.health.applyDamage(finalDmg);
    const staggered = this.posture.addPostureDamage(
      finalPosture,
      this.def.stats.staggerDuration,
    );

    if (evalHit.armourBroken) {
      this.bb.brokenArmour.add(evalHit.armourBroken);
      this.callbacks.onVfxEvent?.(
        `armour_break:${evalHit.armourBroken}`,
        this.bb.position,
        this,
      );
      this.ports.audio.playCue("armour_shatter", this.bb.position, 1.0);
    }

    if (evalHit.crystalBroken) {
      this.bb.destroyedWeakPoints.add(evalHit.crystalBroken);
      this.callbacks.onVfxEvent?.(
        `crystal_break:${evalHit.crystalBroken}`,
        this.bb.position,
        this,
      );
      this.ports.audio.playCue("crystal_shatter", this.bb.position, 1.0);
      if (
        this.def.id === "fallen_seraph" &&
        this.bb.destroyedWeakPoints.has("left_wing_crystal") &&
        this.bb.destroyedWeakPoints.has("right_wing_crystal")
      ) {
        this.bb.flightDisabled = true;
        this.bb.altitude = 0;
        this.bb.grounded = true;
      }
    }

    this.ports.damage.onEnemyDamaged(
      this.instanceId,
      this.def.id,
      dmgRes.applied,
      Boolean(evalHit.hitWeakPoint),
    );
    this.callbacks.onVfxEvent?.(
      evalHit.hitWeakPoint ? "weakpoint_hit" : "hit_spark",
      hit.hitPosition,
      this,
    );

    // Alert enemy immediately when struck
    this.perception.forceAlert(hit.attackerPosition);

    if (!dmgRes.defeated && dmgRes.newPhase !== null) {
      this.bb.currentPhase = dmgRes.newPhase;
      const phaseMeta = this.def.phases.find(
        (p) => p.phase === dmgRes.newPhase,
      );
      if (phaseMeta?.enrageDuration && !staggered) {
        this.bb.enragedTimer = phaseMeta.enrageDuration;
        this.combat.cancelActiveAttack(this.bb);
        this.fsm.transition("enraged", true);
      }
      this.ports.hud.notifyPhaseTransition(
        this.def.id,
        dmgRes.newPhase,
        phaseMeta?.label ?? `Phase ${dmgRes.newPhase}`,
      );
      this.callbacks.onVfxEvent?.("phase_shift", this.bb.position, this);
    }

    if (dmgRes.defeated) {
      this.combat.cancelActiveAttack(this.bb);
      this.fsm.transition("defeated", true);
      this.ports.damage.onEnemyDefeated(this.instanceId, this.def.id);
      this.ports.worldEvents.emit({
        type: this.def.tier === "boss" ? "BossDefeated" : "EnemyDefeated",
        enemyId: this.def.id,
        instanceId: this.instanceId,
      });
      if (this.def.id === "forgotten_reflection" && this.adaptation) {
        this.ports.cycleMemory.writeAggregateTendencies(
          this.adaptation.getTendencySnapshot(Date.now()),
        );
      }
      if (this.def.tier === "boss") {
        this.ports.hud.hideBossBanner(this.def.id);
      }
    } else if (staggered) {
      this.combat.cancelActiveAttack(this.bb);
      this.fsm.transition("stagger", true);
      this.callbacks.onVfxEvent?.("stagger_burst", this.bb.position, this);
    }

    return {
      applied: true,
      finalHealthDamage: dmgRes.applied,
      finalPostureDamage: finalPosture,
      hitWeakPoint: evalHit.hitWeakPoint,
      damagedArmour: evalHit.damagedArmour,
      armourBroken: evalHit.armourBroken,
      crystalBroken: evalHit.crystalBroken,
      triggeredStagger: staggered,
      triggeredPhase: dmgRes.newPhase ?? undefined,
      defeated: dmgRes.defeated,
    };
  }

  private getDecisionInterval(): number {
    if (this.bb.distanceToPlayer <= 18 && this.bb.targetConfirmed)
      return 1 / 15; // 15 Hz nearby combat
    if (this.bb.distanceToPlayer <= 32) return 1 / 8; // 8 Hz nearby patrol
    return 0.5; // 2 Hz distant inactive
  }

  fixedUpdate(
    dt: number,
    player: ObservablePlayerState,
    obstacles: readonly ObstacleVolume[],
    noiseEvents: readonly NoiseEvent[],
    neighbors: readonly { position: Vec3Like; radius: number }[],
    abilities: EnemyAbilityManager,
    coordinator: EnemyCoordinator,
    allEnemies: readonly EnemyEntity[],
    aiEnabled = true,
  ): void {
    if (this.health.defeated || this.bb.state === "defeated") {
      this.fsm.tick(dt);
      this.bb.animationClip = "Defeat";
      return;
    }

    this.fsm.tick(dt);

    // Posture & stagger timer
    const staggerEnded = this.posture.update(dt);
    if (staggerEnded && this.bb.state === "stagger") {
      this.fsm.transition("recover", true);
    }

    // Track observable player state
    const dist = Math.hypot(
      player.position.x - this.bb.position.x,
      player.position.z - this.bb.position.z,
    );
    this.bb.distanceToPlayer = dist;
    this.bb.playerRecovering = this.ports.playerCombat.isInRecoveryWindow();
    this.bb.playerAttacking = this.ports.playerCombat.isAttackActive();

    if (this.bb.canSeePlayer) {
      this.bb.recordPlayerAction(
        player.currentAction,
        player.weaponCategory,
        dist,
        player.actionTimestamp,
      );
      this.adaptation?.recordObservation(
        player.currentAction,
        player.weaponCategory,
        dist,
        player.actionTimestamp,
      );
    }

    // Perception runs at decision rate or higher when close
    const decisionInterval = this.getDecisionInterval();
    this.aiAccumulator += dt;
    if (this.aiAccumulator >= decisionInterval) {
      const stepDt = this.aiAccumulator;
      this.aiAccumulator = 0;

      const eyeHeight = this.def.dimensions.height * 0.72;
      const perc = this.perception.evaluate(
        stepDt,
        this.bb.position,
        this.bb.yaw,
        eyeHeight,
        player,
        obstacles,
        noiseEvents,
        this.ports.physics,
        (a, b) => this.ports.playerObservation.isLineOfSightClear(a, b),
      );
      this.bb.canSeePlayer = perc.canSeePlayer;
      this.bb.suspicion = perc.suspicion;
      this.bb.targetConfirmed = perc.targetConfirmed;
      this.bb.lastKnownPlayerPos = perc.lastKnownPosition;
      this.bb.lastHeardNoise = perc.heardNoise;

      if (aiEnabled) {
        this.decideNextState(stepDt, player, coordinator, allEnemies);
      }
    }

    // Active combat attack timeline runs at fixed 60 Hz for precise hitboxes
    const phaseMeta = this.def.phases.find(
      (p) => p.phase === this.bb.currentPhase,
    );
    const phaseCdMult = phaseMeta?.cooldownMultiplier ?? 1.0;

    const combatPhase = this.combat.update(
      dt,
      this.instanceId,
      this.def,
      this.bb,
      this.difficulty,
      phaseCdMult,
      player,
      obstacles,
      this.ports.damage,
      this.ports.playerCombat,
      abilities,
      {
        onActiveHitWindow: (atk) => {
          this.handleSpecialAttackExecution(
            atk.id,
            player,
            coordinator,
            allEnemies,
          );
        },
        onAttackParried: () => {
          this.posture.addPostureDamage(
            this.def.stats.maxPosture * 0.45,
            this.def.stats.staggerDuration,
          );
          if (this.posture.staggered) this.fsm.transition("stagger", true);
          else this.fsm.transition("recover", true);
          this.callbacks.onVfxEvent?.("parry_spark", this.bb.position, this);
        },
        onAttackMissed: () => {
          this.fsm.transition("recover", true);
        },
        onAttackFinished: () => {
          if (this.bb.state === "attack" || this.bb.state === "recover") {
            this.fsm.transition(
              this.bb.targetConfirmed ? "circle" : "search",
              true,
            );
          }
        },
      },
    );

    if (combatPhase === "active" && this.bb.state === "prepare_attack") {
      this.fsm.transition("attack", true);
    } else if (combatPhase === "recovery" && this.bb.state === "attack") {
      this.fsm.transition("recover", true);
    }

    // Enrage timer
    if (this.bb.state === "enraged") {
      this.bb.enragedTimer -= dt;
      if (this.bb.enragedTimer <= 0) {
        this.fsm.transition("chase", true);
      }
    }

    // Movement & animation clip sync at 60 Hz
    const { moveTarget, moveSpeed, faceTarget } = this.computeSteeringTarget(
      player,
      coordinator,
    );
    this.movement.step(
      dt,
      this.bb,
      aiEnabled ? moveTarget : null,
      aiEnabled ? moveSpeed : 0,
      aiEnabled ? faceTarget : null,
      neighbors,
    );
    this.syncAnimationClip();
  }

  private decideNextState(
    dt: number,
    player: ObservablePlayerState,
    coordinator: EnemyCoordinator,
    allEnemies: readonly EnemyEntity[],
  ): void {
    if (
      this.bb.state === "stagger" ||
      this.bb.state === "enraged" ||
      this.bb.state === "prepare_attack" ||
      this.bb.state === "attack" ||
      this.bb.state === "recover" ||
      this.bb.state === "defeated"
    ) {
      return;
    }

    if (this.bb.state === "defend") {
      if (this.bb.stateElapsed > 0.75) this.fsm.transition("circle");
      return;
    }

    if (this.bb.state === "dodge") {
      if (this.bb.stateElapsed > 0.42) this.fsm.transition("chase");
      return;
    }

    // Non-combat perception states
    if (!this.bb.targetConfirmed) {
      if (this.bb.lastHeardNoise || this.bb.suspicion >= 0.35) {
        if (this.bb.state === "idle" || this.bb.state === "patrol") {
          this.fsm.transition("alert");
          return;
        }
        if (
          this.bb.state === "alert" &&
          this.bb.stateElapsed > this.difficulty.reactionDelay
        ) {
          this.fsm.transition("investigate");
          return;
        }
      }
      if (this.bb.state === "investigate") {
        const target = this.bb.lastKnownPlayerPos;
        if (
          !target ||
          Math.hypot(
            target.x - this.bb.position.x,
            target.z - this.bb.position.z,
          ) < 1.6
        ) {
          this.fsm.transition("search");
        }
        return;
      }
      if (this.bb.state === "search") {
        if (
          !this.bb.lastKnownPlayerPos ||
          this.bb.stateElapsed > this.def.perception.memoryDuration
        ) {
          this.fsm.transition("patrol");
        }
        return;
      }
      if (
        this.bb.state === "chase" ||
        this.bb.state === "circle" ||
        this.bb.state === "approach"
      ) {
        this.fsm.transition(this.bb.lastKnownPlayerPos ? "search" : "patrol");
      }
      return;
    }

    // Target confirmed combat decision
    if (
      this.bb.state === "idle" ||
      this.bb.state === "patrol" ||
      this.bb.state === "alert" ||
      this.bb.state === "investigate" ||
      this.bb.state === "search"
    ) {
      this.fsm.transition(
        this.def.id === "shadow_walker" && this.bb.distanceToPlayer > 7
          ? "stalk"
          : "approach",
      );
      return;
    }

    // Adaptive Forgotten Reflection reactions
    let adaptationBias:
      ((atk: import("../types").EnemyAttackDefinition) => number) | undefined;
    if (this.adaptation) {
      const tactics = this.adaptation.evaluateTactics(
        this.bb.currentPhase,
        this.bb.distanceToPlayer,
        player.weaponCategory,
        this.difficulty,
        this.rng,
      );
      if (
        tactics.increaseGuard &&
        this.bb.playerAttacking &&
        this.bb.distanceToPlayer < 3.4
      ) {
        this.fsm.transition("defend");
        return;
      }
      if (
        tactics.useEchoDodge &&
        this.bb.playerAttacking &&
        this.rng.next() < 0.35
      ) {
        this.fsm.transition("dodge");
        this.callbacks.onVfxEvent?.("echo_afterimage", this.bb.position, this);
        return;
      }
      adaptationBias = (atk) => this.adaptation!.getAttackBias(tactics, atk);
    }

    // Attempt attack via UtilitySelector
    this.bb.reactionDelayTimer = Math.max(0, this.bb.reactionDelayTimer - dt);
    if (this.bb.reactionDelayTimer <= 0) {
      const chosen = this.selector.selectAttack(
        this.def,
        this.bb,
        this.difficulty,
        this.rng,
        adaptationBias,
      );
      if (chosen) {
        this.fsm.transition("prepare_attack");
        this.combat.startAttack(
          this.instanceId,
          this.def,
          this.bb,
          chosen,
          player.position,
          {
            onAttackStarted: (atk) => {
              this.ports.audio.playCue(
                `telegraph_${atk.id}`,
                this.bb.position,
                0.8,
              );
              this.callbacks.onVfxEvent?.(atk.vfxRef, this.bb.position, this);
            },
          },
        );
        this.bb.reactionDelayTimer = this.difficulty.reactionDelay;
        return;
      }
    }

    // Tactical spacing when no attack is ready
    const preferred = this.def.stats.preferredCombatDistance;
    if (this.bb.distanceToPlayer > preferred + 2.4 || this.bb.hasMeleeToken) {
      this.fsm.transition(this.bb.distanceToPlayer > 9 ? "chase" : "approach");
    } else if (
      this.bb.distanceToPlayer < preferred - 1.2 &&
      this.fsm.isAllowed("retreat")
    ) {
      this.fsm.transition("retreat");
    } else {
      this.fsm.transition("circle");
    }
    void coordinator;
    void allEnemies;
  }

  private handleSpecialAttackExecution(
    attackId: string,
    player: ObservablePlayerState,
    coordinator: EnemyCoordinator,
    allEnemies: readonly EnemyEntity[],
  ): void {
    if (attackId === "pack_howl") {
      coordinator.rallyPack(this, allEnemies, player.position);
      this.callbacks.onVfxEvent?.("howl_pulse", this.bb.position, this);
      this.ports.audio.playCue("hollow_beast_howl", this.bb.position, 1.0);
    } else if (attackId === "vanish") {
      this.bb.vanished = true;
      const behindAngle = player.yaw + (this.rng.next() < 0.5 ? 2.6 : -2.6);
      const validPos = this.nav.findValidTeleportPosition(
        player.position,
        2.5,
        this.def.dimensions.radius,
        [
          behindAngle,
          behindAngle + 0.7,
          behindAngle - 0.7,
          player.yaw + Math.PI * 0.5,
          player.yaw - Math.PI * 0.5,
        ],
      );
      if (validPos) {
        this.callbacks.onVfxEvent?.(
          "shadow_vanish_smoke",
          this.bb.position,
          this,
        );
        this.bb.position = validPos;
        this.bb.yaw = Math.atan2(
          -(player.position.x - validPos.x),
          -(player.position.z - validPos.z),
        );
        this.callbacks.onVfxEvent?.("shadow_vanish_smoke", validPos, this);
      }
      this.bb.vanished = false;
    } else if (attackId === "burrow") {
      const targetPos = this.nav.findValidTeleportPosition(
        player.position,
        2.2,
        this.def.dimensions.radius,
        [0, 1.2, -1.2, 2.4, -2.4],
      );
      if (targetPos) {
        this.bb.position = { ...targetPos, y: targetPos.y };
        this.movement.resetSegments(targetPos, this.bb.yaw);
        this.callbacks.onVfxEvent?.("burrow_eruption", targetPos, this);
      }
      this.bb.burrowed = false;
    } else if (attackId === "titan_slam" || attackId === "earth_fracture") {
      this.ports.cinematic.triggerCameraImpulse(0.45, 0.28);
      this.callbacks.onVfxEvent?.("earth_impact_dust", this.bb.position, this);
    }
  }

  private computeSteeringTarget(
    player: ObservablePlayerState,
    coordinator: EnemyCoordinator,
  ): {
    moveTarget: Vec3Like | null;
    moveSpeed: number;
    faceTarget: Vec3Like | null;
  } {
    const s = this.def.stats;
    switch (this.bb.state) {
      case "patrol": {
        if (this.bb.patrolWaypoints.length === 0)
          return { moveTarget: null, moveSpeed: 0, faceTarget: null };
        const wp =
          this.bb.patrolWaypoints[
            this.bb.patrolIndex % this.bb.patrolWaypoints.length
          ];
        if (
          Math.hypot(wp.x - this.bb.position.x, wp.z - this.bb.position.z) < 1.3
        ) {
          this.bb.patrolIndex =
            (this.bb.patrolIndex + 1) % this.bb.patrolWaypoints.length;
        }
        return {
          moveTarget: wp,
          moveSpeed: s.walkSpeed * 0.65,
          faceTarget: wp,
        };
      }
      case "alert":
        return {
          moveTarget: null,
          moveSpeed: 0,
          faceTarget: this.bb.lastKnownPlayerPos ?? player.position,
        };
      case "investigate":
        return {
          moveTarget: this.bb.lastKnownPlayerPos,
          moveSpeed: s.walkSpeed * 0.85,
          faceTarget: this.bb.lastKnownPlayerPos,
        };
      case "search": {
        if (
          !this.bb.searchAnchor ||
          Math.hypot(
            this.bb.searchAnchor.x - this.bb.position.x,
            this.bb.searchAnchor.z - this.bb.position.z,
          ) < 1.4
        ) {
          this.bb.searchAnchor =
            this.memory.nextSearchPoint() ?? this.bb.lastKnownPlayerPos;
        }
        return {
          moveTarget: this.bb.searchAnchor,
          moveSpeed: s.walkSpeed * 0.75,
          faceTarget: this.bb.searchAnchor,
        };
      }
      case "stalk":
        return {
          moveTarget: coordinator.getFlankPosition(this, player.position),
          moveSpeed: s.walkSpeed * 0.78,
          faceTarget: player.position,
        };
      case "approach":
        return {
          moveTarget: coordinator.getFlankPosition(this, player.position),
          moveSpeed: s.walkSpeed,
          faceTarget: player.position,
        };
      case "chase":
        return {
          moveTarget: coordinator.getFlankPosition(this, player.position),
          moveSpeed: s.chaseSpeed,
          faceTarget: player.position,
        };
      case "circle":
      case "reposition": {
        const ang =
          Math.atan2(
            this.bb.position.x - player.position.x,
            this.bb.position.z - player.position.z,
          ) +
          this.bb.circleDirection * 0.55;
        const r = this.def.stats.preferredCombatDistance + 0.8;
        const pt = {
          x: player.position.x + Math.sin(ang) * r,
          y: player.position.y,
          z: player.position.z + Math.cos(ang) * r,
        };
        return {
          moveTarget: pt,
          moveSpeed: s.walkSpeed * 0.9,
          faceTarget: player.position,
        };
      }
      case "retreat": {
        const ang = Math.atan2(
          this.bb.position.x - player.position.x,
          this.bb.position.z - player.position.z,
        );
        const pt = {
          x: this.bb.position.x + Math.sin(ang) * 4,
          y: this.bb.position.y,
          z: this.bb.position.z + Math.cos(ang) * 4,
        };
        return {
          moveTarget: pt,
          moveSpeed: s.walkSpeed,
          faceTarget: player.position,
        };
      }
      case "dodge": {
        const ang =
          Math.atan2(
            this.bb.position.x - player.position.x,
            this.bb.position.z - player.position.z,
          ) +
          this.bb.circleDirection * 1.45;
        const pt = {
          x: this.bb.position.x + Math.sin(ang) * 3.5,
          y: this.bb.position.y,
          z: this.bb.position.z + Math.cos(ang) * 3.5,
        };
        return {
          moveTarget: pt,
          moveSpeed: s.chaseSpeed * 1.2,
          faceTarget: player.position,
        };
      }
      case "prepare_attack":
        return {
          moveTarget: null,
          moveSpeed: 0,
          faceTarget: this.bb.lockedTargetPos ?? player.position,
        };
      default:
        return { moveTarget: null, moveSpeed: 0, faceTarget: null };
    }
  }

  private syncAnimationClip(): void {
    const speed = Math.hypot(this.bb.velocity.x, this.bb.velocity.z);
    if (this.bb.state === "defeated") this.bb.animationClip = "Defeat";
    else if (this.bb.state === "stagger") this.bb.animationClip = "Stagger";
    else if (this.bb.state === "enraged") this.bb.animationClip = "Enrage";
    else if (this.bb.state === "defend") this.bb.animationClip = "Defend";
    else if (this.bb.state === "dodge") this.bb.animationClip = "Dodge";
    else if (this.bb.state === "recover") this.bb.animationClip = "Recover";
    else if (this.bb.state === "prepare_attack" || this.bb.state === "attack") {
      this.bb.animationClip = this.bb.activeAttack?.animRef ?? "Attack";
    } else if (speed > this.def.stats.walkSpeed * 1.15) {
      this.bb.animationClip = "Run";
    } else if (speed > 0.35) {
      this.bb.animationClip = this.bb.state === "stalk" ? "Stalk" : "Walk";
    } else {
      this.bb.animationClip = "Idle";
    }
    this.bb.animationTimeScale =
      this.bb.animationClip === "Walk" || this.bb.animationClip === "Run"
        ? Math.max(
            0.65,
            Math.min(1.4, speed / Math.max(1, this.def.stats.walkSpeed)),
          )
        : 1.0;
  }

  getHudSnapshot(targeted = false): EnemyHudSnapshot {
    const exposed = new Set(this.weakness.getExposedWeakPoints(this.bb.state));
    for (const w of this.bb.exposedWeakPoints) exposed.add(w);
    return {
      instanceId: this.instanceId,
      enemyId: this.def.id,
      name: this.def.name,
      title: this.def.title,
      tier: this.def.tier,
      health: this.health.current,
      maxHealth: this.health.max,
      posture: this.posture.current,
      maxPosture: this.posture.max,
      phase: this.bb.currentPhase,
      maxPhase: this.def.phases.length,
      state: this.bb.state,
      staggered: this.posture.staggered,
      exposedWeakPoints: [...exposed],
      brokenArmour: this.weakness.getBrokenArmourIds(),
      distanceToPlayer: this.bb.distanceToPlayer,
      targeted,
      activeStatusEffects: [...this.bb.activeStatusEffects],
    };
  }
}
