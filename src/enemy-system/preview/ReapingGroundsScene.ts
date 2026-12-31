import * as T from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { defaults } from "../../config/Settings";
import { AssetManager, release } from "../../engine/AssetManager";
import { InputManager } from "../../engine/InputManager";
import { PhysicsWorld } from "../../engine/PhysicsWorld";
import { Player } from "../../player/Player";
import { Builder } from "../../world/Builder";
import { height } from "../../world/Terrain";
import { EnemyAnimator } from "../animation/EnemyAnimator";
import { MonsterCinematicPlayer } from "../cinematics/MonsterCinematics";
import { EnemyController } from "../core/EnemyController";
import type { EnemyEntity } from "../core/EnemyEntity";
import { createCreatureRig } from "../creatures/CreatureModelFactory";
import {
  disposeCreatureRig,
  type CreatureRigInstance,
} from "../creatures/CreatureRigUtils";
import { EnemyEffects } from "../effects/EnemyEffects";
import { EnemySpawner } from "../spawning/EnemySpawner";
import {
  MockEnemyPorts,
  createMockPlayerState,
} from "../adapters/mockAdapters";
import type {
  DifficultyPreset,
  EnemyId,
  ObstacleVolume,
  Vec3Like,
  WaypointNode,
  WeaponCategory,
} from "../types";
import { EnemyHUD } from "../ui/EnemyHUD";

export interface PreviewDebugFlags {
  aiEnabled: boolean;
  showAttackVolumes: boolean;
  showNavigation: boolean;
  showVisionCones: boolean;
  showHearingRange: boolean;
  showAiState: boolean;
  showWeakPoints: boolean;
  showTendencies: boolean;
}

export class ReapingGroundsScene {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(58, 1, 0.08, 450);
  readonly physics = new PhysicsWorld();
  readonly sun = new T.DirectionalLight(0xffd79e, 3.2);
  readonly ports: MockEnemyPorts;
  readonly controller: EnemyController;
  readonly spawner: EnemySpawner;
  readonly animator = new EnemyAnimator();
  readonly effects: EnemyEffects;
  readonly cinematics = new MonsterCinematicPlayer();
  readonly hud: EnemyHUD;
  readonly flags: PreviewDebugFlags = {
    aiEnabled: true,
    showAttackVolumes: false,
    showNavigation: false,
    showVisionCones: false,
    showHearingRange: false,
    showAiState: true,
    showWeakPoints: true,
    showTendencies: true,
  };

  player!: Player;
  private rigs = new Map<string, CreatureRigInstance>();
  private debugGroup = new T.Group();
  private navLines?: T.LineSegments;
  private visionLines?: T.LineSegments;
  private hearingLines?: T.LineSegments;
  private volumeMeshes: T.Mesh[] = [];
  private playerAttackVisual?: T.Mesh;
  private playerShieldVisual?: T.Mesh;

  // Preview player combat state (isolated; never modifies production Player)
  private playerActionTimer = 0;
  private playerAttackCooldown = 0;
  private playerParryTimer = 0;
  private playerDodgeTimer = 0;
  private playerDodgeVel = new T.Vector3();
  private playerJumpVel = 0;
  private playerJumpOffset = 0;
  private weaponCategory: WeaponCategory = "echo_blade";
  private simTime = 0;
  private attackSerial = 1;
  private lastSpawnedEnemyId: EnemyId = "hollow_beast";

  constructor(
    uiContainer: HTMLElement,
    private readonly assets: AssetManager,
  ) {
    const obstacles = this.buildEnvironmentObstacles();
    const waypoints = this.buildNavigationGraph();
    this.ports = new MockEnemyPorts(
      {
        heightSampler: (x, z) => height(x, z),
        obstacles,
        waypoints,
      },
      createMockPlayerState({ position: { x: 0, y: 0, z: 6 } }),
    );
    this.ports.hud = {
      updateEnemyHud: (snaps) => this.hud.update(0, snaps),
      showBossBanner: (id, title) =>
        this.hud.showPhaseBanner(title, id.replace("_", " "), 2.5),
      hideBossBanner: () => this.hud.hideBanner(),
      notifyPhaseTransition: (id, phase, label) =>
        this.hud.notifyPhaseTransition(id, phase, label),
    };
    this.ports.cinematic = {
      requestEnemyIntro: async (enemyId, instanceId) => {
        const ent = this.controller.entities.find(
          (e) => e.instanceId === instanceId,
        );
        if (ent) this.playIntro(enemyId, ent.bb.position, ent.bb.yaw);
      },
      triggerCameraImpulse: () => {},
      isCinematicActive: () => this.cinematics.active,
    };

    this.effects = new EnemyEffects(this.scene);
    this.hud = new EnemyHUD(uiContainer);
    this.controller = new EnemyController(this.ports, undefined, {
      onVfxEvent: (ev, pos) => this.effects.emitBurst(ev, pos),
    });
    this.spawner = new EnemySpawner(
      EnemySpawner.createDefaultSpawnTable(),
      this.ports.navigation,
      this.ports.worldEvents,
    );
    this.debugGroup.name = "Phase5DebugVisuals";
    this.scene.add(this.debugGroup);
  }

  private buildEnvironmentObstacles(): ObstacleVolume[] {
    const obs: ObstacleVolume[] = [];
    // Ruined stone pillars framing the Reaping Grounds arena
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * 9.5;
        const z = 4 - i * 6.5;
        obs.push({
          id: `pillar_${side}_${i}`,
          kind: "cylinder",
          position: { x, y: height(x, z) + 2.5, z },
          radius: 0.9,
          height: 5.5,
          blocksSight: true,
          blocksMovement: true,
        });
      }
    }
    // Tactical walls for LoS & ambush testing
    obs.push(
      {
        id: "west_wall",
        kind: "box",
        position: { x: -6.5, y: 1.8, z: -12 },
        halfExtents: { x: 2.8, y: 2.0, z: 0.7 },
        blocksSight: true,
        blocksMovement: true,
      },
      {
        id: "east_wall",
        kind: "box",
        position: { x: 6.5, y: 1.8, z: -12 },
        halfExtents: { x: 2.8, y: 2.0, z: 0.7 },
        blocksSight: true,
        blocksMovement: true,
      },
      {
        id: "monument_plinth",
        kind: "box",
        position: { x: 0, y: 1.5, z: -20 },
        halfExtents: { x: 2.0, y: 2.0, z: 1.2 },
        blocksSight: true,
        blocksMovement: true,
      },
    );
    return obs;
  }

  private buildNavigationGraph(): WaypointNode[] {
    const pts: [string, number, number, string[]][] = [
      ["center", 0, 0, ["north_mid", "south_mid", "west_lane", "east_lane"]],
      ["south_mid", 0, 8, ["center", "west_south", "east_south"]],
      [
        "north_mid",
        0,
        -8,
        ["center", "west_north", "east_north", "monument_front"],
      ],
      ["monument_front", 0, -16, ["north_mid", "west_north", "east_north"]],
      ["west_lane", -13, 0, ["center", "west_south", "west_north"]],
      ["east_lane", 13, 0, ["center", "east_south", "east_north"]],
      ["west_south", -13, 8, ["south_mid", "west_lane"]],
      ["east_south", 13, 8, ["south_mid", "east_lane"]],
      ["west_north", -13, -15, ["north_mid", "monument_front", "west_lane"]],
      ["east_north", 13, -15, ["north_mid", "monument_front", "east_lane"]],
    ];
    return pts.map(([id, x, z, neighbors]) => ({
      id,
      position: { x, y: height(x, z), z },
      neighbors,
      tag: "patrol",
    }));
  }

  async init(): Promise<void> {
    const builder = new Builder(this.scene, this.physics);
    builder.ruins();
    builder.forest();

    // Add Reaping Grounds tactical walls & fractured monument
    for (const obs of this.ports.obstacles) {
      if (obs.kind === "cylinder") {
        builder.pillar(obs.position.x, obs.position.z, 5.2, 1.2);
      } else if (obs.halfExtents) {
        const y = height(obs.position.x, obs.position.z);
        builder.add(
          builder.block,
          builder.stone,
          0x686761,
          obs.position.x,
          y + obs.halfExtents.y,
          obs.position.z,
          obs.halfExtents.x * 2,
          obs.halfExtents.y * 2,
          obs.halfExtents.z * 2,
        );
        this.physics.box(
          obs.position.x,
          y + obs.halfExtents.y,
          obs.position.z,
          obs.halfExtents.x * 2,
          obs.halfExtents.y * 2,
          obs.halfExtents.z * 2,
        );
      }
    }
    // Fractured gold monument glyph on the north plinth
    builder.add(
      builder.block,
      builder.gold,
      0xc9a56a,
      0,
      height(0, -20) + 4.3,
      -20,
      0.35,
      2.2,
      0.35,
      0,
      0,
      0.4,
    );
    builder.finish();

    const jackAsset: GLTF | undefined = await this.assets
      .load("model", "./assets/characters/jack/jack.glb")
      .catch(() => undefined);

    this.player = new Player(this.physics, this.camera, jackAsset);
    this.player.motor.reset(0, 6);
    this.player.blade.attach("right");
    this.scene.add(this.player.model.root);

    // Preview attack & parry visual rings on Jack
    this.playerAttackVisual = new T.Mesh(
      new T.RingGeometry(
        0.9,
        2.2,
        24,
        1,
        -Math.PI * 0.45,
        Math.PI * 0.9,
      ).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x68b7d9,
        transparent: true,
        opacity: 0.6,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    this.playerAttackVisual.visible = false;
    this.scene.add(this.playerAttackVisual);

    this.playerShieldVisual = new T.Mesh(
      new T.RingGeometry(0.55, 0.8, 24).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0xc9a56a,
        transparent: true,
        opacity: 0.65,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    this.playerShieldVisual.visible = false;
    this.scene.add(this.playerShieldVisual);

    // Lighting & atmosphere
    this.sun.position.set(-14, 22, -14);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, {
      left: -34,
      right: 34,
      top: 34,
      bottom: -34,
      near: 0.5,
      far: 90,
    });
    this.sun.shadow.mapSize.setScalar(1024);
    this.sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(this.sun, new T.HemisphereLight(0xaec8dc, 0x4b3b36, 1.25));
    const crimsonRim = new T.DirectionalLight(0xa52b32, 0.75);
    crimsonRim.position.set(12, 8, -22);
    this.scene.add(crimsonRim);

    this.scene.background = new T.Color(0x161d28);
    this.scene.fog = new T.FogExp2(0x28323f, 0.017);
    this.buildStaticNavigationVisuals();
  }

  private buildStaticNavigationVisuals(): void {
    const wps = this.ports.waypoints;
    const verts: number[] = [];
    const seen = new Set<string>();
    for (const a of wps) {
      for (const nId of a.neighbors) {
        const key = a.id < nId ? `${a.id}:${nId}` : `${nId}:${a.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const b = wps.find((w) => w.id === nId);
        if (!b) continue;
        verts.push(a.position.x, a.position.y + 0.25, a.position.z);
        verts.push(b.position.x, b.position.y + 0.25, b.position.z);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    this.navLines = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color: 0x68b7d9,
        transparent: true,
        opacity: 0.75,
      }),
    );
    this.navLines.visible = false;
    this.debugGroup.add(this.navLines);

    this.visionLines = new T.LineSegments(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({
        color: 0xc9a56a,
        transparent: true,
        opacity: 0.65,
      }),
    );
    this.visionLines.visible = false;
    this.debugGroup.add(this.visionLines);

    this.hearingLines = new T.LineSegments(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({
        color: 0x58ffc9,
        transparent: true,
        opacity: 0.45,
      }),
    );
    this.hearingLines.visible = false;
    this.debugGroup.add(this.hearingLines);
  }

  spawnMonster(
    enemyId: EnemyId,
    x = 0,
    z = -10,
    withIntro = false,
  ): EnemyEntity | null {
    this.lastSpawnedEnemyId = enemyId;
    const check = this.spawner.validateSpawnPosition(
      { x, y: 0, z },
      this.ports.playerState.position,
      0.8,
      2.5,
    );
    const pos = check.valid
      ? check.position
      : { x: x + 4, y: height(x + 4, z - 4), z: z - 4 };
    const entity = this.controller.spawnEnemy(enemyId, pos, 0, [
      { x: pos.x - 5, y: pos.y, z: pos.z + 2 },
      { x: pos.x + 5, y: pos.y, z: pos.z - 2 },
    ]);
    if (!entity) return null;
    const rig = createCreatureRig(enemyId);
    this.scene.add(rig.root);
    this.rigs.set(entity.instanceId, rig);
    if (withIntro) {
      this.playIntro(enemyId, entity.bb.position, entity.bb.yaw);
    }
    return entity;
  }

  spawnScenario(
    scenario: "group_hunt" | "mixed" | "puzzle_failure" | "reaping_invasion",
  ): void {
    this.resetEncounter();
    if (scenario === "group_hunt") {
      this.spawnMonster("hollow_beast", -5, -10);
      this.spawnMonster("hollow_beast", 0, -13);
      this.spawnMonster("hollow_beast", 5, -10);
      this.hud.showPhaseBanner(
        "PACK HUNT",
        "Three Hollow Beasts stalk the court",
        2.4,
      );
    } else if (scenario === "mixed") {
      this.spawnMonster("hollow_beast", -6, -9);
      this.spawnMonster("stone_guardian", 0, -14);
      this.spawnMonster("shadow_walker", 6, -10);
      this.hud.showPhaseBanner(
        "MIXED ENCOUNTER",
        "Predator, Colossus & Wraith",
        2.4,
      );
    } else if (scenario === "puzzle_failure") {
      this.ports.worldEvents.emit({
        type: "PuzzleFailed",
        location: { x: 0, y: 0, z: -12 },
        puzzleId: "sanctuary_seal_01",
      });
      this.spawnMonster("shadow_walker", -4, -12);
      this.spawnMonster("hollow_beast", 4, -12);
      this.hud.showPhaseBanner(
        "SEAL SHATTERED",
        "Failed puzzle summoned guardians",
        2.4,
      );
    } else {
      this.ports.worldEvents.emit({ type: "ReapingStarted", cycle: 1 });
      this.spawnMonster("hollow_beast", -7, -11);
      this.spawnMonster("hollow_beast", 7, -11);
      this.spawnMonster("stone_guardian", 0, -15);
      this.spawnMonster("fallen_seraph", 0, -21);
      this.hud.showPhaseBanner(
        "THE REAPING",
        "Malith's corruption descends",
        2.8,
      );
    }
  }

  playIntro(enemyId?: EnemyId, anchor?: Vec3Like, yaw = 0): void {
    const id = enemyId ?? this.lastSpawnedEnemyId;
    const target = this.controller.entities.find((e) => e.def.id === id);
    const pos = anchor ?? target?.bb.position ?? { x: 0, y: 0, z: -10 };
    const script = this.cinematics.start(id, pos, target?.bb.yaw ?? yaw, () => {
      this.hud.hideBanner();
    });
    this.hud.showPhaseBanner(script.title, script.subtitle, script.duration);
  }

  setDifficulty(preset: DifficultyPreset): void {
    this.controller.setDifficulty(preset);
  }

  setWeaponCategory(category: WeaponCategory): void {
    this.weaponCategory = category;
    this.ports.playerState.weaponCategory = category;
    this.ports.playerState.currentAction = "weapon_switch";
    this.ports.playerState.actionTimestamp = this.simTime;
  }

  restoreHealth(): void {
    this.ports.playerHealth = this.ports.playerMaxHealth;
    this.ports.playerState.alive = true;
    this.controller.abilities.playerStatuses.clear();
  }

  resetEncounter(): void {
    this.cinematics.skip();
    this.controller.resetAll();
    for (const rig of this.rigs.values()) {
      disposeCreatureRig(rig);
    }
    this.rigs.clear();
    this.effects.clear();
    this.ports.worldEvents.emit({ type: "WorldReset", cycle: 1 });
    this.restoreHealth();
  }

  triggerPlayerAction(
    action: "light" | "heavy" | "parry" | "dodge" | "jump",
  ): void {
    if (!this.ports.playerState.alive) return;
    if (action === "jump") {
      if (this.playerJumpOffset <= 0.01) {
        this.playerJumpVel = 6.2;
      }
      return;
    }
    if (action === "dodge") {
      if (this.playerDodgeTimer > 0) return;
      this.playerDodgeTimer = 0.36;
      const yaw = this.player.motor.yaw;
      this.playerDodgeVel.set(Math.sin(yaw) * 8.5, 0, Math.cos(yaw) * 8.5);
      this.ports.playerState.currentAction = "dodge_back";
      this.ports.playerState.actionTimestamp = this.simTime;
      return;
    }
    if (action === "parry") {
      this.playerParryTimer = 0.48;
      this.ports.playerState.currentAction = "parry";
      this.ports.playerState.actionTimestamp = this.simTime;
      return;
    }
    if (this.playerAttackCooldown > 0) return;

    const isHeavy = action === "heavy";
    this.playerAttackCooldown = isHeavy ? 0.68 : 0.36;
    this.playerActionTimer = isHeavy ? 0.45 : 0.25;
    this.ports.playerAttackActive = true;
    this.ports.playerRecoveryWindow = isHeavy;
    this.ports.playerState.currentAction = isHeavy
      ? "heavy_attack"
      : "light_attack";
    this.ports.playerState.actionTimestamp = this.simTime;

    const baseDamage =
      this.weaponCategory === "earthbreaker"
        ? isHeavy
          ? 52
          : 30
        : this.weaponCategory === "celestial_spear"
          ? isHeavy
            ? 42
            : 24
          : this.weaponCategory === "twin_fangs"
            ? isHeavy
              ? 34
              : 18
            : isHeavy
              ? 40
              : 22;

    const reach = this.weaponCategory === "celestial_spear" ? 3.4 : 2.6;
    const postureDmg = isHeavy ? 38 : 16;

    this.controller.applyPlayerMeleeHit(
      this.ports.playerState.position,
      this.player.motor.yaw,
      reach,
      135,
      {
        amount: baseDamage,
        postureDamage: postureDmg,
        weaponCategory: this.weaponCategory,
        attackType: isHeavy ? "heavy" : "light",
        attackInstanceId: `player_${this.attackSerial++}`,
      },
    );

    this.controller.emitNoise(
      this.weaponCategory === "earthbreaker" ? "hammer_impact" : "sword_impact",
      this.ports.playerState.position,
    );
  }

  fixedStep(dt: number, input: InputManager): void {
    this.simTime += dt;
    this.controller.aiEnabled = this.flags.aiEnabled;

    if (!this.cinematics.active && input.active) {
      this.player.fixed(input);
    }

    // Preview jump arc
    if (this.playerJumpOffset > 0 || this.playerJumpVel > 0) {
      this.playerJumpOffset += this.playerJumpVel * dt;
      this.playerJumpVel -= 18 * dt;
      if (this.playerJumpOffset <= 0) {
        this.playerJumpOffset = 0;
        this.playerJumpVel = 0;
      }
    }

    // Preview action timers
    this.playerAttackCooldown = Math.max(0, this.playerAttackCooldown - dt);
    this.playerActionTimer = Math.max(0, this.playerActionTimer - dt);
    this.playerParryTimer = Math.max(0, this.playerParryTimer - dt);
    this.playerDodgeTimer = Math.max(0, this.playerDodgeTimer - dt);
    if (this.playerActionTimer <= 0) {
      this.ports.playerAttackActive = false;
      this.ports.playerRecoveryWindow = false;
    }

    if (this.playerDodgeTimer > 0) {
      this.player.motor.position.x += this.playerDodgeVel.x * dt;
      this.player.motor.position.z += this.playerDodgeVel.z * dt;
    }

    // Sync observable player state
    const pos = this.player.motor.position;
    this.ports.playerState.position = {
      x: pos.x,
      y: pos.y + this.playerJumpOffset,
      z: pos.z,
    };
    this.ports.playerState.yaw = this.player.motor.yaw;
    this.ports.playerState.grounded = this.playerJumpOffset <= 0.02;
    this.ports.playerState.dodging = this.playerDodgeTimer > 0;
    this.ports.playerState.parrying = this.playerParryTimer > 0.18;
    this.ports.playerState.blocking =
      this.playerParryTimer > 0 && this.playerParryTimer <= 0.18;
    this.ports.playerState.sprinting =
      !input.held.has("ShiftLeft") && this.player.motor.speed > 2.6;

    if (this.player.motor.speed > 2.6) {
      this.controller.emitNoise("sprinting", this.ports.playerState.position);
    } else if (this.player.motor.speed > 0.4) {
      this.controller.emitNoise("walking", this.ports.playerState.position);
    }

    // Step Phase 5 EnemyController
    this.controller.step(dt);

    // Clean up rigs of despawned enemies
    const liveIds = new Set(this.controller.entities.map((e) => e.instanceId));
    for (const [id, rig] of this.rigs) {
      if (!liveIds.has(id)) {
        disposeCreatureRig(rig);
        this.rigs.delete(id);
      }
    }
  }

  updateRender(dt: number, alpha: number, input: InputManager): void {
    this.player.update(dt, alpha, input, defaults);
    this.player.model.root.position.y += this.playerJumpOffset;

    if (this.playerAttackVisual) {
      this.playerAttackVisual.visible = this.playerActionTimer > 0;
      this.playerAttackVisual.position.set(
        this.player.model.root.position.x,
        this.player.model.root.position.y + 0.9,
        this.player.model.root.position.z,
      );
      this.playerAttackVisual.rotation.y = this.player.motor.yaw;
    }
    if (this.playerShieldVisual) {
      this.playerShieldVisual.visible = this.playerParryTimer > 0;
      this.playerShieldVisual.position.set(
        this.player.model.root.position.x,
        this.player.model.root.position.y + 0.15,
        this.player.model.root.position.z,
      );
    }

    for (const e of this.controller.entities) {
      const rig = this.rigs.get(e.instanceId);
      if (rig) this.animator.update(dt, e, rig);
    }

    this.effects.update(
      dt,
      this.controller.entities,
      this.controller.abilities,
    );
    this.hud.update(
      dt,
      this.controller.entities.map((e, i) => e.getHudSnapshot(i === 0)),
    );

    if (this.cinematics.active) {
      this.cinematics.update(dt, this.camera);
    }

    this.updateDebugVisualizers();
  }

  private updateDebugVisualizers(): void {
    if (this.navLines) this.navLines.visible = this.flags.showNavigation;

    if (this.visionLines) {
      this.visionLines.visible = this.flags.showVisionCones;
      if (this.flags.showVisionCones) {
        const verts: number[] = [];
        for (const e of this.controller.entities) {
          if (e.health.defeated) continue;
          const halfFov =
            (e.def.perception.horizontalFovDeg * 0.5 * Math.PI) / 180;
          const r = e.def.perception.sightRange;
          const y = e.bb.position.y + 0.35;
          for (const ang of [e.bb.yaw - halfFov, e.bb.yaw + halfFov]) {
            verts.push(e.bb.position.x, y, e.bb.position.z);
            verts.push(
              e.bb.position.x - Math.sin(ang) * r,
              y,
              e.bb.position.z - Math.cos(ang) * r,
            );
          }
        }
        this.visionLines.geometry.dispose();
        this.visionLines.geometry = new T.BufferGeometry();
        this.visionLines.geometry.setAttribute(
          "position",
          new T.Float32BufferAttribute(verts, 3),
        );
      }
    }

    if (this.hearingLines) {
      this.hearingLines.visible = this.flags.showHearingRange;
      if (this.flags.showHearingRange) {
        const verts: number[] = [];
        const p = this.ports.playerState.position;
        const r =
          this.player.motor.speed > 2.6
            ? 16
            : this.player.motor.speed > 0.4
              ? 5
              : 2;
        const segs = 24;
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          verts.push(
            p.x + Math.cos(a0) * r,
            p.y + 0.15,
            p.z + Math.sin(a0) * r,
            p.x + Math.cos(a1) * r,
            p.y + 0.15,
            p.z + Math.sin(a1) * r,
          );
        }
        this.hearingLines.geometry.dispose();
        this.hearingLines.geometry = new T.BufferGeometry();
        this.hearingLines.geometry.setAttribute(
          "position",
          new T.Float32BufferAttribute(verts, 3),
        );
      }
    }

    // Attack volumes debug spheres
    for (const m of this.volumeMeshes) m.removeFromParent();
    this.volumeMeshes.length = 0;
    if (this.flags.showAttackVolumes) {
      for (const e of this.controller.entities) {
        if (!e.bb.activeAttack || e.bb.attackSubPhase === "none") continue;
        const m = new T.Mesh(
          new T.SphereGeometry(e.bb.activeAttack.volumeRadius, 12, 8),
          new T.MeshBasicMaterial({
            color: e.bb.attackSubPhase === "active" ? 0xff3b3b : 0xffb84d,
            wireframe: true,
          }),
        );
        m.position.set(e.bb.position.x, e.bb.position.y + 1.0, e.bb.position.z);
        this.debugGroup.add(m);
        this.volumeMeshes.push(m);
      }
    }
  }

  dispose(): void {
    this.resetEncounter();
    this.spawner.dispose();
    this.effects.dispose();
    this.hud.dispose();
    this.player?.dispose();
    this.physics.dispose();
    this.sun.shadow.dispose();
    release(this.scene);
  }
}
