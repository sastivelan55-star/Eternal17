import * as T from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { InspectionCamera } from "../camera/InspectionCamera";
import type { Settings } from "../config/Settings";
import { EventBus } from "../core/EventBus";
import { release } from "../engine/AssetManager";
import type { AudioManager } from "../engine/AudioManager";
import type { InputManager } from "../engine/InputManager";
import { PhysicsWorld } from "../engine/PhysicsWorld";
import { EnemyAnimator } from "../enemy-system/animation/EnemyAnimator";
import { MonsterCinematicPlayer } from "../enemy-system/cinematics/MonsterCinematics";
import { EnemyController } from "../enemy-system/core/EnemyController";
import { createCreatureRig } from "../enemy-system/creatures/CreatureModelFactory";
import {
  disposeCreatureRig,
  type CreatureRigInstance,
} from "../enemy-system/creatures/CreatureRigUtils";
import { EnemyEffects } from "../enemy-system/effects/EnemyEffects";
import type {
  EnemyHudSnapshot,
  PlayerTendencySnapshot,
} from "../enemy-system/types";
import { WorldEventBus } from "../open-world/core/WorldEvents";
import {
  LOCATION_BY_ID,
  PHASE5_ENEMY_ANCHORS,
} from "../open-world/core/WorldRegistry";
import { AmbientEffects } from "../open-world/effects/AmbientEffects";
import { CorruptionManager } from "../open-world/environment/CorruptionManager";
import { FogManager, LightingManager } from "../open-world/environment/LightingManager";
import { SkyManager } from "../open-world/environment/SkyManager";
import { WeatherManager } from "../open-world/environment/WeatherManager";
import { WindManager } from "../open-world/environment/WindManager";
import { DestructibleManager } from "../open-world/exploration/DestructibleManager";
import { DiscoverySystem } from "../open-world/exploration/DiscoverySystem";
import { InteractionSystem } from "../open-world/exploration/InteractionPoints";
import { WorldMapRenderer } from "../open-world/exploration/WorldMap";
import { LocationsManager } from "../open-world/locations/LocationsManager";
import { ChunkManager } from "../open-world/streaming/ChunkManager";
import { WorldLOD } from "../open-world/streaming/WorldLOD";
import { HeightMap } from "../open-world/terrain/HeightMap";
import { TerrainCollision } from "../open-world/terrain/TerrainCollision";
import { TerrainGenerator } from "../open-world/terrain/TerrainGenerator";
import type { LocationId, QualityTier, WeatherProfileId } from "../open-world/types";
import { VegetationManager } from "../open-world/vegetation/VegetationManager";
import { WaterWorldSystem } from "../open-world/water/RiverSystem";
import { WildlifeManager } from "../open-world/wildlife/WildlifeManager";
import { Player } from "../player/Player";
import { Builder } from "../world/Builder";
import { sanctuary } from "../world/Sanctuary";
import type { Progress } from "../weapon-system/inventory/progress";
import type { Ordinary } from "../weapon-system/types/index";
import { WeaponCombatBridge } from "./WeaponCombatBridge";
import { ProductionEnemyPorts } from "./WorldAdapters";
import type { CycleManager } from "../cycle-system/CycleManager";
import { ReapingEffects } from "../cycle-effects/ReapingEffects";
import { EchoPlayback } from "../memory-system/EchoPlayback";
import { MemoryManager, type MemorySnapshot } from "../memory-system/MemoryManager";
import { MemoryScars } from "../memory-system/MemoryScars";
import { DivinePuzzleManager } from "../divine-puzzles/DivinePuzzleManager";
import { SealShrines } from "../divine-puzzles/SealShrines";
import type { SealId } from "../divine-puzzles/DivineSealTypes";
import { NpcManager } from "../npc-system/NpcManager";
import type { NpcId } from "../npc-system/NpcTypes";
import { ReapingDirector } from "../reaping/ReapingDirector";
import { AwakenedPowers } from "../story-system/AwakenedPowers";
import {
  createInitialStoryState,
  type StoryProgressionState,
} from "../story-system/StoryTypes";
import type { ResetCoordinator } from "../world-reset/ResetCoordinator";

export interface UnifiedSceneCallbacks {
  onHudUpdate?: () => void;
  onDiscovery?: (name: string, subtitle: string) => void;
  onBossBanner?: (title: string | null, sub?: string) => void;
  onEchoCounter?: () => void;
  onOpenDialogue?: (npcId: NpcId) => void;
  onOpenPuzzle?: (sealId: SealId) => void;
  onOpenElyon?: (gatewayUnlocked: boolean) => void;
}

export class AetheriaWorldScene {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(37, 1, 0.08, 620);
  physics?: PhysicsWorld;
  fly?: InspectionCamera;
  player?: Player;
  combat?: WeaponCombatBridge;
  enemies?: EnemyController;
  enemyAnimator?: EnemyAnimator;
  enemyEffects?: EnemyEffects;
  monsterCinematics?: MonsterCinematicPlayer;

  // Open-World systems (active when world === true)
  worldEvents?: WorldEventBus;
  heightMap?: HeightMap;
  chunks?: ChunkManager;
  terrainCollision?: TerrainCollision;
  worldLod?: WorldLOD;
  sky?: SkyManager;
  lighting?: LightingManager;
  fog?: FogManager;
  wind?: WindManager;
  weather?: WeatherManager;
  corruption?: CorruptionManager;
  water?: WaterWorldSystem;
  vegetation?: VegetationManager;
  locations?: LocationsManager;
  ambient?: AmbientEffects;
  wildlife?: WildlifeManager;
  interactions?: InteractionSystem;
  destructibles?: DestructibleManager;
  discovery?: DiscoverySystem;
  worldMap?: WorldMapRenderer;

  // Phase 7 Cycle, Reaping & Memory systems
  memory?: MemoryManager;
  memoryScars?: MemoryScars;
  echoPlayback?: EchoPlayback;
  reapingEffects?: ReapingEffects;
  npcs?: NpcManager;
  puzzles?: DivinePuzzleManager;
  sealShrines?: SealShrines;
  reapingDirector?: ReapingDirector;
  awakenedPowers?: AwakenedPowers;
  story: StoryProgressionState = createInitialStoryState();
  lyraTrust = 0;
  braceletKept = false;
  private dialogueCamTarget: T.Vector3 | null = null;
  private cycleManagerRef?: CycleManager;

  // Legacy menu scene sun/sky refs (when world === false)
  private menuSun?: T.DirectionalLight;
  private menuDetails: T.InstancedMesh[] = [];
  private menuMist: T.Sprite[] = [];
  private menuElapsed = 0;

  private enemyRigs = new Map<string, CreatureRigInstance>();
  private spawnedAnchors = new Set<string>();
  private lockedEnemyId: string | null = null;
  latestEnemySnapshots: readonly EnemyHudSnapshot[] = [];
  devCorruptionOverride: number | null = null;
  private lastInWater = false;
  private waterStepCooldown = 0;

  constructor(
    readonly world: boolean,
    private readonly bus: EventBus,
    private readonly audio: AudioManager,
    private readonly callbacks: UnifiedSceneCallbacks = {},
  ) {}

  init(
    asset?: GLTF,
    options: {
      spawnPos?: [number, number, number];
      weaponProgress?: Progress;
      discoveredLocations?: readonly LocationId[];
      reflectionTendencies?: PlayerTendencySnapshot | null;
      waypoints?: readonly { id: string; label: string; position: { x: number; z: number } }[];
      cycleManager?: CycleManager;
      memoriesSnapshot?: MemorySnapshot;
      discoveredScars?: readonly string[];
      echoRecords?: readonly import("../memory-system/EchoPlayback").EchoRecord[];
      completedSeals?: readonly string[];
      lyraTrust?: number;
      braceletKept?: boolean;
      storyState?: StoryProgressionState;
    } = {},
  ): void {
    if (!this.world) {
      this.initMenuSanctuary();
      return;
    }

    this.physics = new PhysicsWorld();
    this.camera.fov = 61;
    this.fly = new InspectionCamera(this.camera);

    this.worldEvents = new WorldEventBus();
    const generator = new TerrainGenerator();
    this.heightMap = generator.heightMap;
    this.terrainCollision = new TerrainCollision(this.physics);
    this.vegetation = new VegetationManager(this.scene, this.heightMap);

    this.chunks = new ChunkManager(
      this.scene,
      generator,
      this.terrainCollision,
      this.worldEvents,
      (chunk) => this.vegetation?.populateChunk(chunk.key, chunk.cx, chunk.cz),
      (chunk) => this.vegetation?.unloadChunk(chunk.key),
    );
    this.chunks.setQuality("medium");
    this.vegetation.setQuality("medium");

    // Spawn coordinates: Dawnfall Village overlook (0, 88) or saved position
    const spawnX = options.spawnPos?.[0] ?? 0;
    const spawnZ = options.spawnPos?.[2] ?? 88;
    this.chunks.update({ x: spawnX, y: 0, z: spawnZ });

    this.worldLod = new WorldLOD(this.scene, this.heightMap);
    this.sky = new SkyManager(this.scene);
    this.lighting = new LightingManager(this.scene);
    this.fog = new FogManager(this.scene);
    this.wind = new WindManager();
    this.weather = new WeatherManager(this.scene);
    this.corruption = new CorruptionManager(this.worldEvents);
    this.water = new WaterWorldSystem(this.scene, this.heightMap, this.worldEvents);
    this.locations = new LocationsManager(this.scene, this.heightMap, this.physics);
    this.ambient = new AmbientEffects(this.scene);
    this.wildlife = new WildlifeManager(this.scene, this.heightMap);
    this.interactions = new InteractionSystem(this.locations.interactions, this.worldEvents);
    this.destructibles = new DestructibleManager(this.scene, this.heightMap, this.worldEvents);
    this.discovery = new DiscoverySystem(
      this.worldEvents,
      options.discoveredLocations ?? [],
      (id) => {
        const loc = LOCATION_BY_ID.get(id);
        if (loc) this.callbacks.onDiscovery?.(loc.name, loc.subtitle);
      },
    );
    this.worldMap = new WorldMapRenderer(this.heightMap);
    if (options.waypoints) {
      this.worldMap.model.waypoints.push(
        ...options.waypoints.map((w) => ({ ...w })),
      );
    }

    // Spawn Jack grounded on Dawnfall Village terrace
    this.player = new Player(this.physics, this.camera, asset, {
      x: spawnX,
      z: spawnZ,
      fallbackHeight: (u, v) => this.heightMap!.sampleHeight(u, v),
      maxWorldExtent: 396,
    });
    this.scene.add(this.player.model.root);

    // Contact shadow disc under Jack
    const contact = new T.Mesh(
      new T.CircleGeometry(1, 24),
      new T.MeshBasicMaterial({
        color: 0x0f0c0b,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.scale.set(0.3, 0.2, 1);
    contact.position.y = 0.015;
    this.player.model.root.add(contact);

    // Enemy & Combat Integration
    this.enemyAnimator = new EnemyAnimator();
    this.enemyEffects = new EnemyEffects(this.scene);
    this.monsterCinematics = new MonsterCinematicPlayer();

    const dummyPorts = new ProductionEnemyPorts(
      this.player,
      null as unknown as WeaponCombatBridge,
      this.heightMap,
      this.physics,
      this.bus,
      this.audio,
      {
        onEnemyHudUpdated: (snaps) => {
          this.latestEnemySnapshots = snaps;
        },
        onBossBanner: (_id, title) => this.callbacks.onBossBanner?.(title),
        onPhaseTransition: (_id, phase, label) =>
          this.callbacks.onBossBanner?.(label.toUpperCase(), `Phase ${phase}`),
        onCameraImpulse: (s) => this.player?.view.triggerImpulse(s),
        isCinematicActive: () => Boolean(this.monsterCinematics?.active),
        isDivineShieldActive: () => Boolean(this.awakenedPowers && this.awakenedPowers.shieldTimer > 0),
      },
      options.reflectionTendencies ?? null,
    );

    this.enemies = new EnemyController(dummyPorts, undefined, {
      onVfxEvent: (ev, pos) => this.enemyEffects?.emitBurst(ev, pos),
    });

    this.combat = new WeaponCombatBridge(
      this.player,
      this.scene,
      this.enemies,
      this.destructibles,
      this.audio,
      options.weaponProgress,
      {
        onCameraImpulse: (s) => this.player?.view.triggerImpulse(s),
        onEchoCounter: () => this.callbacks.onEchoCounter?.(),
      },
    );

    // Bind live combatBridge into ProductionEnemyPorts
    (dummyPorts as unknown as { combatBridge: WeaponCombatBridge }).combatBridge =
      this.combat;

    // Seed initial nearby forest predator so exploration near Whispering Forest finds active wildlife/monsters
    this.activateNearbyEncounters(true);

    // Phase 7 Memory, Scars, Echo Playback & Reaping systems
    this.cycleManagerRef = options.cycleManager;
    this.memory = new MemoryManager(options.cycleManager?.events);
    if (options.memoriesSnapshot) {
      this.memory.restore(options.memoriesSnapshot);
    }
    this.memoryScars = new MemoryScars(this.scene, this.heightMap);
    if (options.discoveredScars) {
      this.memoryScars.restoreDiscovered(options.discoveredScars);
    }
    this.echoPlayback = new EchoPlayback(this.scene);
    if (options.echoRecords) {
      this.echoPlayback.restoreRecords(options.echoRecords);
    } else {
      this.echoPlayback.recordEvent({
        id: "echo_dawnfall_flight",
        cycle: 1,
        label: "Echo: A villager fled toward the shrine as crimson beams tore the sky.",
        position: { x: -4, y: 4.0, z: 74 },
        yaw: 0.4,
        kind: "villager_flee",
      });
    }
    this.npcs = new NpcManager(
      this.scene,
      this.heightMap,
      options.cycleManager?.events,
    );
    this.puzzles = new DivinePuzzleManager(options.completedSeals ?? []);
    this.sealShrines = new SealShrines(this.scene, this.heightMap);
    this.awakenedPowers = new AwakenedPowers(this.scene);
    this.story = options.storyState
      ? { ...options.storyState, unlockedPowers: [...options.storyState.unlockedPowers] }
      : createInitialStoryState();
    this.lyraTrust = options.lyraTrust ?? 0;
    this.braceletKept = options.braceletKept ?? false;

    if (options.cycleManager) {
      this.reapingDirector = new ReapingDirector(
        options.cycleManager,
        this.npcs,
        this.memory,
        this.heightMap,
      );
      this.reapingEffects = new ReapingEffects(
        this.scene,
        this.reapingDirector.extraction.nodes,
      );
    }
  }

  private initMenuSanctuary(): void {
    const builder = new Builder(this.scene);
    builder.ruins();
    builder.forest();
    sanctuary(builder);
    builder.finish();
    this.menuDetails = builder.details;

    const sun = (this.menuSun = new T.DirectionalLight(0xffdb9f, 3.4));
    sun.position.set(-13, 19, -12);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      left: -11,
      right: 11,
      top: 11,
      bottom: -11,
      near: 0.1,
      far: 80,
    });
    sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(sun, new T.HemisphereLight(0xc9e4ff, 0x665345, 1.36));
    const rim = new T.DirectionalLight(0x96c9ef, 0.82);
    rim.position.set(4, 3, 5);
    this.scene.add(rim);
    this.scene.background = new T.Color(0x162230);
    this.scene.fog = new T.FogExp2(0x536e7d, 0.033);
  }

  get sun(): T.DirectionalLight {
    return this.lighting?.sun ?? this.menuSun!;
  }

  configure(s: Settings): void {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    if (!this.world) {
      this.menuMist.forEach(
        (m, i) =>
          (m.visible = i < (s.fog === "High" ? 12 : s.fog === "Medium" ? 6 : 0)),
      );
      return;
    }

    const qMap: Record<Settings["quality"], QualityTier> = {
      Low: "low",
      Medium: "medium",
      High: "high",
      Ultra: "ultra",
    };
    const tier = qMap[s.quality] ?? "medium";
    this.chunks?.setQuality(tier);
    this.vegetation?.setQuality(tier);
    const shadowSize = { Off: 512, Low: 512, Medium: 1024, High: 2048 }[s.shadow] ?? 1024;
    this.lighting?.setShadowMapSize(shadowSize);
    if (this.combat) {
      this.combat.trails.quality = s.quality === "Low" ? "low" : "high";
      this.combat.trails.reduced = s.reduced;
    }
  }

  fixed(input: InputManager): void {
    if (!this.world || !this.player || !this.heightMap) return;

    const pos = this.player.motor.position;
    const waterInfo = this.water?.sampleWaterAt(pos);
    this.player.fixed(input, {
      inWaterDepth: waterInfo?.inWater ? waterInfo.depth : 0,
      maxWorldExtent: 396,
      fallbackHeightSampler: (x, z) => this.heightMap!.sampleHeight(x, z),
    });

    if (this.player.motor.heavyLandingTriggered) {
      this.enemies?.emitNoise("heavy_landing", pos);
    } else if (this.player.motor.sprinting) {
      this.enemies?.emitNoise("sprinting", pos);
    } else if (this.player.motor.speed > 2.2) {
      this.enemies?.emitNoise("jogging", pos);
    } else if (this.player.motor.speed > 0.35) {
      this.enemies?.emitNoise(this.player.motor.crouching ? "crouching" : "walking", pos);
    }

    if (this.combat) {
      if (input.pressed.has("Mouse0") || input.pressed.has("KeyJ")) {
        this.combat.triggerLightAttack();
      }
      if (input.pressed.has("Mouse2") || input.pressed.has("KeyK")) {
        this.combat.triggerHeavyAttack();
      }
      if (input.pressed.has("KeyZ")) {
        this.combat.triggerSpecialAbility();
      }
      this.combat.triggerParryOrBlock(
        input.held.has("KeyQ"),
        input.pressed.has("KeyQ"),
      );
      for (const [key, slot] of [
        ["Digit1", "echo_blade"],
        ["Digit2", "twin_fangs"],
        ["Digit3", "earthbreaker"],
        ["Digit4", "celestial_spear"],
      ] as [string, Ordinary][]) {
        if (input.pressed.has(key)) this.combat.requestSwitch(slot, true);
      }
    }

    if (input.pressed.has("KeyE")) {
      const nearNpc = this.npcs?.findNearestInteractable(pos);
      const nearSeal = this.puzzles?.findNearestSeal(pos);
      const scar = this.memoryScars?.inspectNearest(pos);
      const nearElyon = Math.hypot(pos.x - 222, pos.z - -238) <= 5.5;
      if (nearElyon) {
        this.callbacks.onOpenElyon?.(Boolean(this.puzzles?.gatewayUnlocked));
      } else if (nearNpc) {
        this.dialogueCamTarget = nearNpc.position.clone();
        this.callbacks.onOpenDialogue?.(nearNpc.profile.id);
      } else if (nearSeal) {
        this.callbacks.onOpenPuzzle?.(nearSeal.id);
      } else if (scar) {
        this.memory?.unlock(scar.memoryId, this.cycleManagerRef?.cycle ?? 1);
        this.callbacks.onDiscovery?.(scar.label, "Memory Scar Preserved");
      } else {
        const res = this.interactions?.interactNearest(pos);
        if (res) {
          if (res.anchor.id === "forest_twin_fangs_shrine") {
            this.combat?.unlockForCondition("whispering_forest");
          } else if (res.anchor.id === "mountain_ancient_forge") {
            this.combat?.unlockForCondition("shattered_mountains");
          } else if (res.anchor.id === "temple_floodgate_tablet") {
            this.combat?.unlockForCondition("celestial_temple");
          }
          this.callbacks.onDiscovery?.(res.anchor.label, res.message);
        }
      }
    }

    if (input.pressed.has("KeyG")) {
      this.triggerEchoMemory();
    }
    if (this.story.divineAwakened && this.awakenedPowers) {
      if (input.pressed.has("KeyV")) {
        const hits = this.awakenedPowers.triggerLightningStrike(pos, this.enemies);
        this.callbacks.onDiscovery?.("LIGHTNING STRIKE", `Divine wrath struck ${hits} foe(s)`);
      }
      if (input.pressed.has("KeyT")) {
        this.awakenedPowers.triggerTimeDistortion();
        this.callbacks.onDiscovery?.("TIME DISTORTION", "Enemies slowed by Aureon's grace");
      }
      if (input.pressed.has("KeyB")) {
        this.awakenedPowers.triggerDivineShield();
        this.callbacks.onDiscovery?.("DIVINE SHIELD", "Celestial barrier active");
      }
      if (input.pressed.has("KeyY")) {
        const dest = this.awakenedPowers.triggerTeleportDash(
          pos,
          this.player.motor.yaw,
          (x, z) => this.heightMap?.sampleHeight(x, z) ?? pos.y,
        );
        if (dest) {
          this.chunks?.update({ x: dest.x, y: dest.y, z: dest.z });
          this.player.motor.teleportTo(dest.x, dest.z, dest.y);
          this.callbacks.onDiscovery?.("TELEPORT DASH", "Phase-stepped through Aetheria");
        }
      }
    }

    if (input.pressed.has("KeyL")) {
      this.toggleLockOn();
    }

    const enemyStep =
      (1 / 60) * (this.awakenedPowers && this.awakenedPowers.timeDistortionTimer > 0 ? 0.35 : 1);
    this.enemies?.step(enemyStep);
    this.syncEnemyRigs();
  }

  clearDialogueCamera(): void {
    this.dialogueCamTarget = null;
  }

  toggleLockOn(): void {
    if (!this.player || !this.enemies) return;
    if (this.lockedEnemyId) {
      this.lockedEnemyId = null;
      this.player.view.lockTarget = null;
      return;
    }
    const target = this.enemies.findNearestTargetable(this.player.motor.position);
    if (
      target &&
      Math.hypot(
        target.bb.position.x - this.player.motor.position.x,
        target.bb.position.z - this.player.motor.position.z,
      ) <= 26
    ) {
      this.lockedEnemyId = target.instanceId;
      this.player.view.lockTarget = new T.Vector3(
        target.bb.position.x,
        target.bb.position.y + target.def.dimensions.height * 0.55,
        target.bb.position.z,
      );
    }
  }

  private activateNearbyEncounters(initialOnly = false): void {
    if (!this.enemies || !this.player || !this.heightMap) return;
    const pos = this.player.motor.position;

    for (const anchor of PHASE5_ENEMY_ANCHORS) {
      if (this.spawnedAnchors.has(anchor.id)) continue;
      const dist = Math.hypot(anchor.position.x - pos.x, anchor.position.z - pos.z);
      const triggerRange = anchor.isBoss ? 44 : 56;
      if (initialOnly && anchor.isBoss) continue;
      if (dist > triggerRange) continue;

      if (anchor.enemyId === "hollow_beast") {
        // Coordinated Whispering Forest pack
        this.enemies.spawnEnemy("hollow_beast", { x: anchor.position.x - 4, y: anchor.position.y, z: anchor.position.z }, 0, [...anchor.patrolPoints]);
        this.enemies.spawnEnemy("hollow_beast", { x: anchor.position.x + 4, y: anchor.position.y, z: anchor.position.z - 3 }, 0, [...anchor.patrolPoints]);
      } else {
        this.enemies.spawnEnemy(anchor.enemyId, anchor.position, 0, [...anchor.patrolPoints]);
      }
      this.spawnedAnchors.add(anchor.id);
    }
    this.syncEnemyRigs();
  }

  private syncEnemyRigs(): void {
    if (!this.enemies) return;
    const live = new Set(this.enemies.entities.map((e) => e.instanceId));
    for (const e of this.enemies.entities) {
      if (!this.enemyRigs.has(e.instanceId)) {
        const rig = createCreatureRig(e.def.id);
        this.scene.add(rig.root);
        this.enemyRigs.set(e.instanceId, rig);
      }
    }
    for (const [id, rig] of this.enemyRigs) {
      if (!live.has(id)) {
        disposeCreatureRig(rig);
        this.enemyRigs.delete(id);
      }
    }
  }

  teleportToLocation(id: LocationId): void {
    const loc = LOCATION_BY_ID.get(id);
    if (!loc || !this.player || !this.chunks || !this.heightMap) return;
    const tx = loc.center.x;
    const tz = loc.center.z + (loc.id === "dawnfall_village" ? 16 : 12);
    this.chunks.update({ x: tx, y: loc.targetElevation, z: tz });
    const ty = loc.underground ? loc.targetElevation : this.heightMap.sampleHeight(tx, tz);
    this.player.motor.teleportTo(tx, tz, ty);
    this.activateNearbyEncounters(false);
  }

  setWeather(profile: WeatherProfileId): void {
    this.weather?.setWeather(profile);
    this.worldEvents?.emit("WeatherChanged", { weather: profile });
  }

  triggerEchoMemory(): boolean {
    if (!this.player || !this.echoPlayback || !this.memory) return false;
    const res = this.echoPlayback.activate(
      this.player.motor.position,
      this.memory.echoUnlocked,
    );
    if (res.activated && res.nearbyClue) {
      this.callbacks.onDiscovery?.("ECHO MEMORY", res.nearbyClue);
      return true;
    }
    if (!this.memory.echoUnlocked) {
      this.callbacks.onDiscovery?.("ECHO MEMORY LOCKED", "Survive The Reaping to awaken your memory.");
    }
    return false;
  }

  registerResetSubsystems(coordinator: ResetCoordinator): void {
    coordinator.register({
      id: "enemies_and_combat",
      clearTransientState: () => {
        this.enemies?.resetAll();
        this.spawnedAnchors.clear();
        this.syncEnemyRigs();
        this.lockedEnemyId = null;
        if (this.player) this.player.view.lockTarget = null;
      },
      restoreBaseline: () => {
        this.activateNearbyEncounters(true);
      },
      validateReset: () => Boolean(this.enemies && this.enemyRigs.size === this.enemies.entities.length),
    });

    coordinator.register({
      id: "world_environment_and_reaping",
      clearTransientState: () => {
        this.devCorruptionOverride = null;
        this.reapingDirector?.restore(this.destructibles);
      },
      restoreBaseline: () => {
        this.destructibles?.restoreAll();
        this.interactions?.resetTemporaryStates();
        this.corruption?.evaluate(1020);
        const variation = this.cycleManagerRef?.getVariation();
        if (variation) this.setWeather(variation.initialWeather);
      },
      validateReset: () => Boolean(this.corruption && this.destructibles),
    });

    coordinator.register({
      id: "jack_restoration",
      restoreBaseline: () => {
        if (!this.player) return;
        this.player.reset(0, 88, (u, v) => this.heightMap?.sampleHeight(u, v) ?? 4.0);
        this.player.health = this.player.maxHealth;
        this.player.motor.stamina.current = this.player.motor.stamina.max;
      },
      validateReset: () => {
        if (!this.player) return false;
        return this.player.health > 0 && Number.isFinite(this.player.motor.position.y);
      },
    });
  }

  restoreWorld(): void {
    this.devCorruptionOverride = null;
    this.reapingDirector?.restore(this.destructibles);
    this.destructibles?.restoreAll();
    this.interactions?.resetTemporaryStates();
    this.enemies?.resetAll();
    this.spawnedAnchors.clear();
    this.syncEnemyRigs();
    this.lockedEnemyId = null;
    if (this.player) this.player.view.lockTarget = null;
    this.activateNearbyEncounters(true);
    this.worldEvents?.emit("WorldRestored", { cycle: this.cycleManagerRef?.cycle ?? 1 });
  }

  update(
    dt: number,
    input: InputManager,
    s: Settings,
    alpha = 1,
    remainingCycleSeconds = 1020,
  ): void {
    if (!this.world) {
      if (!s.reduced) this.menuElapsed += dt;
      const t = this.menuElapsed;
      this.camera.position.set(
        0.16 * Math.sin(t * 0.13),
        2.07 + 0.035 * Math.sin(0.24 * t),
        8.85 + 0.09 * Math.sin(0.21 * t),
      );
      this.camera.lookAt(-Math.max(0, this.camera.aspect - 1.78) * 0.78, 2.3, 0);
      for (const mesh of this.menuDetails) {
        mesh.visible =
          this.camera.position.distanceToSquared(mesh.boundingSphere!.center) <
          (s.quality === "Low" ? 30 : 48) ** 2;
      }
      return;
    }

    if (!this.player) return;

    if (this.player.inspect && input.active) {
      this.fly?.update(dt, input, s);
    } else {
      // Update lock-on target position or release on defeat
      if (this.lockedEnemyId && this.enemies) {
        const target = this.enemies.entities.find(
          (e) => e.instanceId === this.lockedEnemyId && !e.health.defeated,
        );
        if (!target) {
          this.lockedEnemyId = null;
          this.player.view.lockTarget = null;
        } else {
          this.player.view.lockTarget?.set(
            target.bb.position.x,
            target.bb.position.y + target.def.dimensions.height * 0.55,
            target.bb.position.z,
          );
        }
      }
      this.player.update(dt, alpha, input, s);
    }

    if (this.dialogueCamTarget) {
      const pPos = this.player.motor.position;
      const mid = new T.Vector3(
        (pPos.x + this.dialogueCamTarget.x) * 0.5,
        pPos.y + 1.35,
        (pPos.z + this.dialogueCamTarget.z) * 0.5,
      );
      const dx = this.dialogueCamTarget.x - pPos.x;
      const dz = this.dialogueCamTarget.z - pPos.z;
      const sideX = -dz;
      const sideZ = dx;
      const len = Math.hypot(sideX, sideZ) || 1;
      const eye = new T.Vector3(
        mid.x + (sideX / len) * 2.6 - (dx / (Math.hypot(dx, dz) || 1)) * 1.1,
        mid.y + 0.35,
        mid.z + (sideZ / len) * 2.6 - (dz / (Math.hypot(dx, dz) || 1)) * 1.1,
      );
      this.camera.position.lerp(eye, 0.25);
      this.camera.lookAt(mid);
    }

    this.combat?.update(dt);

    const pos = this.player.motor.position;
    this.chunks?.update(pos, this.player.motor.velocity);

    // Activate nearby monster encounters dynamically as Jack travels
    this.activateNearbyEncounters(false);

    // 17-minute Cycle Corruption & Weather synchronization
    const effectiveTime =
      this.devCorruptionOverride !== null
        ? 1020 * (1 - this.devCorruptionOverride)
        : remainingCycleSeconds;
    const corr = this.corruption!.evaluate(effectiveTime);
    const wParams = this.weather!.getParams();

    this.wind?.update(dt, wParams.windScale, corr.windBoost);
    this.weather?.update(
      dt,
      pos,
      s.particles / 100,
      s.reduced || s.flashes,
    );

    const insideCave = Boolean(this.heightMap?.isInsideCave(pos));
    const region = this.discovery?.currentRegion ?? null;

    this.sky?.update(
      dt,
      this.camera.position,
      corr.corruptionIntensity,
      Math.max(corr.cloudCoverage, wParams.cloudCover),
      this.weather?.lightningFlash ?? 0,
    );
    this.lighting?.update(
      pos,
      region,
      insideCave,
      corr.corruptionIntensity,
      corr.sunDimming,
      this.weather?.lightningFlash ?? 0,
    );
    this.fog?.update(region, insideCave, corr.corruptionIntensity, wParams.fogDensityScale);
    this.chunks?.materialCtrl.setCorruption(corr.corruptionIntensity);
    this.chunks?.materialCtrl.setWetness(wParams.wetness);

    this.vegetation?.update(
      dt,
      this.wind?.speed ?? 1,
      pos,
      corr.corruptionIntensity,
    );
    this.water?.update(
      dt,
      pos,
      this.player.motor.speed > 0.4,
      this.wind?.speed ?? 1,
      corr.corruptionIntensity,
    );
    const waterState = this.water?.sampleWaterAt(pos);
    this.waterStepCooldown = Math.max(0, this.waterStepCooldown - dt);
    if (waterState?.inWater && this.player.motor.speed > 0.5 && this.waterStepCooldown <= 0) {
      this.audio.click();
      this.waterStepCooldown = 0.42;
      this.lastInWater = true;
    } else if (!waterState?.inWater) {
      this.lastInWater = false;
    }
    void this.lastInWater;

    this.locations?.update(
      dt,
      this.wind?.direction.x ?? 0.7,
      this.wind?.direction.y ?? 0.6,
    );
    this.ambient?.update(
      dt,
      pos,
      this.wind?.direction.x ?? 0.7,
      this.wind?.direction.y ?? 0.6,
      corr.corruptionIntensity,
      s.particles / 100,
      corr.wildlifeFactor,
    );
    this.wildlife?.update(dt, pos, corr.wildlifeFactor);
    this.destructibles?.update(dt);
    this.interactions?.update(dt);
    this.discovery?.update(dt, pos);
    this.memoryScars?.update(dt);
    this.echoPlayback?.update(dt);
    const threatPositions = this.enemies
      ? this.enemies.entities
          .filter((e) => !e.health.defeated)
          .map((e) => ({ x: e.bb.position.x, z: e.bb.position.z }))
      : [];
    this.npcs?.update(dt, pos, effectiveTime, threatPositions);
    this.sealShrines?.update(dt, this.puzzles);
    this.awakenedPowers?.update(dt, this.story.divineAwakened, pos, s.reduced);

    const cycleState = this.cycleManagerRef?.state ?? "PEACEFUL";
    this.reapingEffects?.update(dt, pos, {
      showShadowPresence: effectiveTime <= 180 && effectiveTime > 30,
      showMalithArrival:
        effectiveTime <= 30 ||
        cycleState === "DIVINE_ARRIVAL" ||
        cycleState === "RESOURCE_EXTRACTION" ||
        cycleState === "MONSTER_INVASION" ||
        cycleState === "WORLD_COLLAPSE",
      showExtraction:
        cycleState === "RESOURCE_EXTRACTION" || cycleState === "MONSTER_INVASION",
      showRebirthMotes: cycleState === "REBIRTH" || cycleState === "RESTORING",
      reducedMotion: s.reduced || s.flashes,
    });

    // Update enemy rigs & VFX
    if (this.enemies && this.enemyAnimator) {
      for (const e of this.enemies.entities) {
        const rig = this.enemyRigs.get(e.instanceId);
        if (rig) this.enemyAnimator.update(dt, e, rig);
      }
      this.enemyEffects?.update(dt, this.enemies.entities, this.enemies.abilities);
    }

    if (this.monsterCinematics?.active) {
      this.monsterCinematics.update(dt, this.camera);
    }
  }

  dispose(): void {
    this.combat?.dispose();
    this.enemies?.resetAll();
    for (const rig of this.enemyRigs.values()) disposeCreatureRig(rig);
    this.enemyRigs.clear();
    this.enemyEffects?.dispose();
    this.chunks?.dispose();
    this.terrainCollision?.dispose();
    this.worldLod?.dispose();
    this.sky?.dispose();
    this.lighting?.dispose();
    this.weather?.dispose();
    this.water?.dispose();
    this.vegetation?.dispose();
    this.locations?.dispose();
    this.ambient?.dispose();
    this.wildlife?.dispose();
    this.destructibles?.dispose();
    this.memoryScars?.dispose();
    this.echoPlayback?.dispose();
    this.reapingEffects?.dispose();
    this.npcs?.dispose();
    this.sealShrines?.dispose();
    this.awakenedPowers?.dispose();
    this.worldEvents?.clear();
    this.menuSun?.shadow.dispose();
    this.player?.dispose();
    this.physics?.dispose();
    release(this.scene);
  }
}
