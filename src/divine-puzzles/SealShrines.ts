import * as T from "three";
import type { HeightMap } from "../open-world/terrain/HeightMap";
import type { DivinePuzzleManager } from "./DivinePuzzleManager";
import { DIVINE_SEALS, type SealId } from "./DivineSealTypes";

export class SealShrines {
  readonly group = new T.Group();
  private crystals = new Map<SealId, T.Mesh>();
  private dormantMat = new T.MeshStandardMaterial({
    color: 0xc9a56a,
    emissive: 0x3a2a12,
    emissiveIntensity: 0.6,
    roughness: 0.4,
  });
  private activeMat = new T.MeshStandardMaterial({
    color: 0x8de7ff,
    emissive: 0x45c4eb,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  private time = 0;

  constructor(scene: T.Scene, heightMap?: HeightMap) {
    this.group.name = "DivineSealShrines";
    const baseGeo = new T.CylinderGeometry(0.65, 0.85, 0.9, 8);
    const baseMat = new T.MeshStandardMaterial({ color: 0x2a2d36, roughness: 0.85 });
    const crystalGeo = new T.OctahedronGeometry(0.32, 0);

    for (const seal of DIVINE_SEALS) {
      const y = heightMap ? heightMap.sampleHeight(seal.position.x, seal.position.z) : seal.position.y;
      const base = new T.Mesh(baseGeo, baseMat);
      base.position.set(seal.position.x, y + 0.45, seal.position.z);
      base.castShadow = true;
      base.receiveShadow = true;

      const crystal = new T.Mesh(crystalGeo, this.dormantMat);
      crystal.position.set(seal.position.x, y + 1.35, seal.position.z);
      this.group.add(base, crystal);
      this.crystals.set(seal.id, crystal);
    }
    scene.add(this.group);
  }

  update(dt: number, puzzles?: DivinePuzzleManager): void {
    this.time += dt;
    for (const [id, mesh] of this.crystals) {
      const done = puzzles?.completed.has(id) ?? false;
      mesh.material = done ? this.activeMat : this.dormantMat;
      mesh.rotation.y += dt * (done ? 1.5 : 0.6);
      mesh.position.y += Math.sin(this.time * 2.1 + id.length) * 0.001;
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.crystals.clear();
    this.group.removeFromParent();
  }
}
