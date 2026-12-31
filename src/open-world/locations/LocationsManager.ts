import * as T from "three";
import type { PhysicsWorld } from "../../engine/PhysicsWorld";
import type { HeightMap } from "../terrain/HeightMap";
import type { InteractionAnchor } from "../types";
import { buildAshenBattlefield } from "./AshenBattlefield";
import { buildCelestialGateway } from "./CelestialGateway";
import { buildCrystalCaverns } from "./CrystalCaverns";
import { buildDawnfallVillage } from "./DawnfallVillage";
import { buildForgottenLibrary } from "./ForgottenLibrary";
import { createWorldPalette, LocationBuilder, type WorldPalette } from "./LocationHelpers";
import { buildMirrorSanctuary } from "./MirrorSanctuary";
import { buildShatteredMountains } from "./ShatteredMountains";
import { buildSunkenTemple } from "./SunkenTemple";
import { buildThroneOfRuin } from "./ThroneOfRuin";
import { buildWhisperingForest } from "./WhisperingForest";

export class LocationsManager {
  readonly group = new T.Group();
  readonly palette: WorldPalette;
  readonly interactions: InteractionAnchor[] = [];
  private floatingStones: { mesh: T.Object3D; baseY: number; phase: number }[] = [];
  private jackDoorMesh?: T.Mesh;
  private doorOpenRatio = 0;
  private chimneySmoke: T.Points;
  private smokeBase: T.Vector3[] = [];
  private smokePositions: Float32Array;
  private time = 0;

  constructor(
    scene: T.Scene,
    heightMap: HeightMap,
    physics?: PhysicsWorld,
  ) {
    this.group.name = "AetheriaLocations";
    this.palette = createWorldPalette();
    const builder = new LocationBuilder(this.group, this.palette, heightMap, physics);

    const village = buildDawnfallVillage(builder, this.interactions);
    this.jackDoorMesh = village.doorMesh;
    this.smokeBase = village.chimneyPositions;

    buildWhisperingForest(builder, this.interactions);
    buildShatteredMountains(builder, this.interactions);
    buildCrystalCaverns(builder, this.interactions);
    buildSunkenTemple(builder, this.interactions);
    buildForgottenLibrary(builder, this.interactions);
    buildAshenBattlefield(builder, this.interactions);
    buildMirrorSanctuary(builder, this.interactions, this.floatingStones);
    buildCelestialGateway(builder, this.interactions, this.floatingStones);
    buildThroneOfRuin(builder, this.interactions, this.floatingStones);

    // Chimney smoke particles above Dawnfall cottages
    const count = Math.max(1, this.smokeBase.length) * 18;
    this.smokePositions = new Float32Array(count * 3);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(this.smokePositions, 3));
    this.chimneySmoke = new T.Points(
      geo,
      new T.PointsMaterial({
        color: 0xd9d2c5,
        size: 0.48,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    this.group.add(this.chimneySmoke);
    scene.add(this.group);
  }

  update(dt: number, windX: number, windZ: number): void {
    this.time += dt;

    // Gentle levitation of Mirror Sanctuary, Celestial Gateway, and Throne shards
    for (const item of this.floatingStones) {
      item.mesh.position.y = item.baseY + Math.sin(this.time * 1.1 + item.phase) * 0.45;
      item.mesh.rotation.y += dt * 0.12;
    }

    // Animate Jack's door opening/closing smoothly
    const doorAnchor = this.interactions.find((a) => a.id === "dawnfall_jack_door");
    if (this.jackDoorMesh && doorAnchor) {
      const target = doorAnchor.state === "open" ? 1 : 0;
      this.doorOpenRatio += (target - this.doorOpenRatio) * Math.min(1, dt * 7);
      this.jackDoorMesh.rotation.y = this.doorOpenRatio * 1.35;
      this.jackDoorMesh.position.x = doorAnchor.position.x - Math.sin(this.doorOpenRatio * 1.35) * 0.55;
    }

    // Chimney smoke drift
    if (this.smokeBase.length > 0) {
      let idx = 0;
      for (const base of this.smokeBase) {
        for (let k = 0; k < 18; k++) {
          const life = ((this.time * 0.38 + k / 18) % 1);
          this.smokePositions[idx * 3] = base.x + windX * life * 2.8 + Math.sin(life * 5 + k) * 0.3;
          this.smokePositions[idx * 3 + 1] = base.y + life * 4.5;
          this.smokePositions[idx * 3 + 2] = base.z + windZ * life * 2.8;
          idx++;
        }
      }
      this.chimneySmoke.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose(): void {
    this.chimneySmoke.geometry.dispose();
    (this.chimneySmoke.material as T.Material).dispose();
    this.palette.dispose();
    this.group.removeFromParent();
  }
}
