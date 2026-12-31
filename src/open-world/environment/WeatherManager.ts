import * as T from "three";
import { SeededRng } from "../core/WorldSeed";
import type { WeatherProfileId } from "../types";

export interface WeatherParams {
  cloudCover: number;
  fogDensityScale: number;
  windScale: number;
  wetness: number;
  rainOpacity: number;
  lightningChance: number;
}

export const WEATHER_PROFILES: Record<WeatherProfileId, WeatherParams> = {
  clear: { cloudCover: 0.18, fogDensityScale: 0.78, windScale: 0.8, wetness: 0, rainOpacity: 0, lightningChance: 0 },
  partly_cloudy: { cloudCover: 0.42, fogDensityScale: 0.92, windScale: 1.0, wetness: 0.05, rainOpacity: 0, lightningChance: 0 },
  overcast: { cloudCover: 0.72, fogDensityScale: 1.15, windScale: 1.15, wetness: 0.2, rainOpacity: 0, lightningChance: 0 },
  light_rain: { cloudCover: 0.82, fogDensityScale: 1.28, windScale: 1.3, wetness: 0.75, rainOpacity: 0.55, lightningChance: 0 },
  mist: { cloudCover: 0.6, fogDensityScale: 1.65, windScale: 0.6, wetness: 0.35, rainOpacity: 0, lightningChance: 0 },
  wind: { cloudCover: 0.48, fogDensityScale: 0.95, windScale: 2.1, wetness: 0.1, rainOpacity: 0, lightningChance: 0 },
  corrupted_storm: { cloudCover: 0.95, fogDensityScale: 1.48, windScale: 2.4, wetness: 0.65, rainOpacity: 0.72, lightningChance: 0.28 },
};

export class WeatherManager {
  current: WeatherProfileId = "partly_cloudy";
  lightningFlash = 0;
  private rng = new SeededRng(606);
  private rainPoints: T.Points;
  private rainPositions: Float32Array;
  private readonly rainCount = 720;

  constructor(scene: T.Scene) {
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (this.rng.next() - 0.5) * 44;
      this.rainPositions[i * 3 + 1] = this.rng.next() * 20;
      this.rainPositions[i * 3 + 2] = (this.rng.next() - 0.5) * 44;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(this.rainPositions, 3));
    const mat = new T.PointsMaterial({
      color: 0xaec8d6,
      size: 0.11,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainPoints = new T.Points(geo, mat);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    scene.add(this.rainPoints);
  }

  setWeather(profile: WeatherProfileId): void {
    this.current = profile;
  }

  getParams(): WeatherParams {
    return WEATHER_PROFILES[this.current];
  }

  update(
    dt: number,
    playerPos: T.Vector3,
    particleScale: number,
    reducedMotion: boolean,
  ): void {
    const params = this.getParams();
    const mat = this.rainPoints.material as T.PointsMaterial;

    if (params.rainOpacity > 0.01) {
      this.rainPoints.visible = true;
      mat.opacity = params.rainOpacity;
      this.rainPoints.geometry.setDrawRange(
        0,
        Math.floor(this.rainCount * Math.min(1, particleScale)),
      );
      this.rainPoints.position.set(playerPos.x, playerPos.y, playerPos.z);

      for (let i = 0; i < this.rainCount; i++) {
        let y = this.rainPositions[i * 3 + 1] - 18 * dt;
        if (y < -1) y = 19;
        this.rainPositions[i * 3 + 1] = y;
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    } else {
      this.rainPoints.visible = false;
    }

    if (!reducedMotion && params.lightningChance > 0 && this.rng.next() < params.lightningChance * dt) {
      this.lightningFlash = 1.0;
    } else {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }
  }

  dispose(): void {
    this.rainPoints.removeFromParent();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as T.Material).dispose();
  }
}
