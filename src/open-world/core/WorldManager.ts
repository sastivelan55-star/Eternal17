import * as T from "three";
import type { Settings } from "../../config/Settings";
import type { PhysicsWorld } from "../../engine/PhysicsWorld";
import type {
  LocationId,
  QualityTier,
  Vec3,
  WeatherProfileId,
} from "../types";
import type { WorldIntegrationPorts } from "./contracts.bridge";
import { DEFAULT_WORLD_SEED } from "./WorldConfig";
import { WorldEventBus } from "./WorldEvents";
import {
  AETHERIA_LOCATIONS,
  LOCATION_BY_ID,
  PHASE5_ENEMY_ANCHORS,
} from "./WorldRegistry";
import { AmbientEffects } from "../effects/AmbientEffects";
import { CorruptionManager } from "../environment/CorruptionManager";
import { FogManager, LightingManager } from "../environment/LightingManager";
import { SkyManager } from "../environment/SkyManager";
import { WeatherManager } from "../environment/WeatherManager";
import { WindManager } from "../environment/WindManager";
import { DestructibleManager } from "../exploration/DestructibleManager";
import { DiscoverySystem } from "../exploration/DiscoverySystem";
import { InteractionSystem } from "../exploration/InteractionPoints";
import { WorldMapRenderer } from "../exploration/WorldMap";
import { LocationsManager } from "../locations/LocationsManager";
import { ChunkManager } from "../streaming/ChunkManager";
import { WorldLOD } from "../streaming/WorldLOD";
import { HeightMap } from "../terrain/HeightMap";
import { TerrainCollision } from "../terrain/TerrainCollision";
import { TerrainGenerator } from "../terrain/TerrainGenerator";
import { VegetationManager } from "../vegetation/VegetationManager";
import { WaterWorldSystem } from "../water/RiverSystem";
import { WildlifeManager } from "../wildlife/WildlifeManager";

export class WorldManager {
  readonly events = new WorldEventBus();
  readonly generator: TerrainGenerator;
  readonly heightMap: HeightMap;
  readonly collision: TerrainCollision;
  readonly chunks: ChunkManager;
  readonly lod: WorldLOD;
  readonly sky: SkyManager;
  readonly lighting: LightingManager;
  readonly fog: FogManager;
  readonly wind = new WindManager();
  readonly corruption: CorruptionManager;
  readonly weather: WeatherManager;
  readonly water: WaterWorldSystem;
  readonly vegetation: VegetationManager;
  readonly locations: LocationsManager;
  readonly ambient: AmbientEffects;
  readonly wildlife: WildlifeManager;
  readonly interactions: InteractionSystem;
  readonly destructibles: DestructibleManager;
  readonly discovery: DiscoverySystem;
  readonly worldMap: WorldMapRenderer;

  quality: QualityTier = "high";
  manualCorruptionBoost = 0;
  private lastAudioZone = "";
  private qualityPresetParticles = 1.0;

  constructor(
    readonly scene: T.Scene,
    readonly physics?: PhysicsWorld,
    seed = DEFAULT_WORLD_SEED,
    initialDiscovered: readonly LocationId[] = [],
  ) {
    this.generator = new TerrainGenerator(seed);
    this.heightMap = this.generator.heightMap;
    this.collision = new TerrainCollision(physics);

    this.vegetation = new VegetationManager(scene, this.heightMap);
    this.chunks = new ChunkManager(
      scene,
      this.generator,
      this.collision,
      this.events,
      (chunk) => this.vegetation.populateChunk(chunk.key, chunk.cx, chunk.cz),
      (chunk) => this.vegetation.unloadChunk(chunk.key),
    );
    this.lod = new WorldLOD(scene, this.heightMap);
    this.sky = new SkyManager(scene);
    this.lighting = new LightingManager(scene);
    this.fog = new FogManager(scene);
    this.corruption = new CorruptionManager(this.events);
    this.weather = new WeatherManager(scene);
    this.water = new WaterWorldSystem(scene, this.heightMap, this.events);
    this.locations = new LocationsManager(scene, this.heightMap, physics);
    this.ambient = new AmbientEffects(scene);
    this.wildlife = new WildlifeManager(scene, this.heightMap);
    this.interactions = new InteractionSystem(this.locations.interactions, this.events);
    this.destructibles = new DestructibleManager(scene, this.heightMap, this.events);
    this.discovery = new DiscoverySystem(this.events, initialDiscovered);
    this.worldMap = new WorldMapRenderer(this.heightMap);
  }

  ensureAreaLoaded(pos: Vec3): void {
    this.chunks.update(pos, undefined, 16);
  }

  configure(settings: Settings): void {
    const tier: QualityTier =
      settings.quality === "Low"
        ? "low"
        : settings.quality === "Medium"
          ? "medium"
          : "high";
    this.setQuality(tier);
  }

  setQuality(tier: QualityTier): void {
    this.quality = tier;
    this.chunks.setQuality(tier);
    this.vegetation.setQuality(tier);
    this.qualityPresetParticles =
      tier === "low" ? 0.3 : tier === "medium" ? 0.65 : tier === "ultra" ? 1.25 : 1.0;
    this.lighting.setShadowMapSize(
      tier === "low" ? 512 : tier === "medium" ? 1024 : 2048,
    );
  }

  setWeather(profile: WeatherProfileId): void {
    this.weather.setWeather(profile);
    this.events.emit("WeatherChanged", { weather: profile });
  }

  restoreWorld(cycle = 1): void {
    this.manualCorruptionBoost = 0;
    this.destructibles.restoreAll();
    this.interactions.resetTemporaryStates();
    this.corruption.evaluate(1020, 0);
    this.events.emit("WorldRestored", { cycle });
  }

  update(
    dt: number,
    playerPos: T.Vector3,
    playerVel: T.Vector3,
    cameraPos: T.Vector3,
    remainingCycleSeconds: number,
    reducedMotion: boolean,
    onAudioZone?: (
      zone: "village" | "forest" | "mountains" | "caverns" | "temple" | "corrupted",
      corruption: number,
    ) => void,
  ): void {
    const pVec: Vec3 = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
    const vVec: Vec3 = { x: playerVel.x, y: playerVel.y, z: playerVel.z };

    this.chunks.update(pVec, vVec, 2);
    this.discovery.update(dt, pVec);
    this.interactions.update(dt);
    this.destructibles.update(dt);

    const corr = this.corruption.evaluate(remainingCycleSeconds, this.manualCorruptionBoost);
    const wParams = this.weather.getParams();

    this.wind.update(dt, wParams.windScale, corr.windBoost);
    this.weather.update(dt, playerPos, this.qualityPresetParticles, reducedMotion);

    const insideCave = this.heightMap.isInsideCave(pVec);
    const region = this.discovery.currentRegion;

    this.sky.update(
      dt,
      cameraPos,
      corr.corruptionIntensity,
      Math.max(wParams.cloudCover, corr.cloudCoverage),
      this.weather.lightningFlash,
    );
    this.lighting.update(
      playerPos,
      region,
      insideCave,
      corr.corruptionIntensity,
      corr.sunDimming,
      this.weather.lightningFlash,
    );
    this.fog.update(region, insideCave, corr.corruptionIntensity, wParams.fogDensityScale);

    this.chunks.materialCtrl.setCorruption(corr.corruptionIntensity);
    this.chunks.materialCtrl.setWetness(wParams.wetness);

    const playerMoving = Math.hypot(playerVel.x, playerVel.z) > 0.35;
    this.water.update(dt, pVec, playerMoving, this.wind.speed, corr.corruptionIntensity);
    this.vegetation.update(dt, this.wind.speed, playerPos, corr.corruptionIntensity);
    this.locations.update(
      dt,
      this.wind.direction.x * this.wind.speed,
      this.wind.direction.y * this.wind.speed,
    );
    this.ambient.update(
      dt,
      playerPos,
      this.wind.direction.x * this.wind.speed,
      this.wind.direction.y * this.wind.speed,
      corr.corruptionIntensity,
      this.qualityPresetParticles,
      corr.wildlifeFactor,
    );
    this.wildlife.update(dt, playerPos, corr.wildlifeFactor);

    const locDef = region ? LOCATION_BY_ID.get(region) : undefined;
    const zone = locDef?.audioZone ?? "forest";
    if (zone !== this.lastAudioZone) {
      this.lastAudioZone = zone;
      onAudioZone?.(zone, corr.corruptionIntensity);
    }
  }

  getIntegrationPorts(): WorldIntegrationPorts {
    return {
      terrain: {
        sampleHeight: (x, z) => this.heightMap.sampleHeight(x, z),
        sampleDetails: (x, z) => this.heightMap.sampleDetails(x, z),
        isWalkable: (x, z, maxSlope = 46) =>
          this.heightMap.sampleSlopeDeg(x, z) <= maxSlope,
        isInsideCave: (pos) => this.heightMap.isInsideCave(pos),
      },
      enemySpawns: {
        getEnemyAnchors: (locId) =>
          locId
            ? PHASE5_ENEMY_ANCHORS.filter((a) => a.locationId === locId)
            : PHASE5_ENEMY_ANCHORS,
        getArenaNavigationPoints: (anchorId) =>
          PHASE5_ENEMY_ANCHORS.find((a) => a.id === anchorId)?.patrolPoints ?? [],
        getFlightBounds: (locId) => {
          const loc = AETHERIA_LOCATIONS.find((l) => l.id === locId);
          return {
            minY: (loc?.targetElevation ?? 0) + 1.0,
            maxY: (loc?.targetElevation ?? 0) + 16.0,
            radius: loc?.plateauRadius ?? 24,
          };
        },
      },
      cycleEnvironment: {
        applyCycleTime: (rem, boost = 0) => {
          const s = this.corruption.evaluate(rem, boost);
          return {
            stage: s.stage,
            corruptionIntensity: s.corruptionIntensity,
            reapingActive: s.reapingActive,
          };
        },
        setWeather: (w) => this.setWeather(w),
        restoreWorld: () => this.restoreWorld(),
      },
      discoveryPersistence: {
        getDiscoveredLocations: () => [...this.discovery.discovered],
        markDiscovered: (id) => {
          this.discovery.discovered.add(id);
        },
        getCustomWaypoints: () => this.worldMap.model.waypoints,
        saveCustomWaypoints: (wps) => {
          this.worldMap.model.waypoints = wps.map((w) => ({
            ...w,
            position: { ...w.position },
          }));
        },
      },
      audioZones: {
        onZoneChanged: () => {},
        onFootstepWater: () => {},
      },
    };
  }

  dispose(): void {
    this.events.clear();
    this.wildlife.dispose();
    this.ambient.dispose();
    this.destructibles.dispose();
    this.locations.dispose();
    this.water.dispose();
    this.weather.dispose();
    this.sky.dispose();
    this.lighting.dispose();
    this.lod.dispose();
    this.chunks.dispose();
    this.vegetation.dispose();
    this.collision.dispose();
  }
}
