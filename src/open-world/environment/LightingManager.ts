import * as T from "three";
import type { LocationId } from "../types";

export class LightingManager {
  readonly sun = new T.DirectionalLight(0xffdfb0, 3.0);
  readonly hemi = new T.HemisphereLight(0xbcd8ed, 0x5c4f42, 1.35);
  readonly caveFill = new T.PointLight(0x68b7d9, 0, 42, 1.2);
  private targetPos = new T.Vector3();

  constructor(scene: T.Scene) {
    this.sun.position.set(-28, 42, -32);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, {
      left: -46,
      right: 46,
      top: 46,
      bottom: -46,
      near: 1,
      far: 140,
    });
    this.sun.shadow.mapSize.setScalar(1024);
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.bias = -0.00025;
    this.sun.target.position.copy(this.targetPos);

    scene.add(this.sun, this.sun.target, this.hemi, this.caveFill);
  }

  setShadowMapSize(size: number): void {
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.setScalar(size);
    }
  }

  update(
    playerPos: T.Vector3,
    region: LocationId | null,
    insideCave: boolean,
    corruption: number,
    sunDimming: number,
    lightning: number,
  ): void {
    // Follow player cleanly for sharp local shadows
    this.targetPos.set(
      Math.round(playerPos.x * 0.5) * 2,
      playerPos.y,
      Math.round(playerPos.z * 0.5) * 2,
    );
    this.sun.position.set(
      this.targetPos.x - 28,
      this.targetPos.y + 42,
      this.targetPos.z - 32,
    );
    this.sun.target.position.copy(this.targetPos);

    const peaceSun = new T.Color(0xffdfb0);
    const corruptSun = new T.Color(0xc95550);
    this.sun.color.copy(peaceSun).lerp(corruptSun, corruption);

    const interiorScale = insideCave ? 0.25 : region === "forgotten_library" ? 0.68 : 1.0;
    this.sun.intensity = Math.max(0.4, (3.0 - sunDimming * 1.65) * interiorScale) + lightning * 1.8;

    const peaceSky = new T.Color(0xbcd8ed);
    const corruptSky = new T.Color(0x5f323b);
    this.hemi.color.copy(peaceSky).lerp(corruptSky, corruption);
    this.hemi.intensity = insideCave ? 0.85 : 1.35 - corruption * 0.35;

    this.caveFill.position.set(playerPos.x, playerPos.y + 3.5, playerPos.z);
    this.caveFill.intensity = insideCave ? 3.2 : 0;
  }

  dispose(): void {
    this.sun.shadow.dispose();
  }
}

export class FogManager {
  readonly fog = new T.FogExp2(0x7d929b, 0.0052);

  constructor(scene: T.Scene) {
    scene.fog = this.fog;
  }

  update(
    region: LocationId | null,
    insideCave: boolean,
    corruption: number,
    weatherFogScale: number,
  ): void {
    const peaceColor = new T.Color(0x7c939d);
    const corruptColor = new T.Color(0x3a181e);
    const caveColor = new T.Color(0x162430);

    this.fog.color.copy(peaceColor).lerp(corruptColor, corruption);
    if (insideCave) this.fog.color.copy(caveColor);

    const baseDensity =
      insideCave
        ? 0.022
        : region === "shattered_mountains" || region === "whispering_forest"
          ? 0.0072
          : 0.0046;
    this.fog.density = baseDensity * weatherFogScale * (1 + corruption * 0.35);
  }
}
