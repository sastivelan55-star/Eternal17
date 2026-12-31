import * as T from "three";
import { CHUNK_SIZE, QUALITY_PRESETS } from "../core/WorldConfig";
import { hash2D, SeededRng } from "../core/WorldSeed";
import type { HeightMap } from "../terrain/HeightMap";
import type { QualityTier } from "../types";
import { createFoliageMaterials, type FoliageShaderController } from "./FoliageShader";
import { createSharedVegetationAssets, type SharedVegetationGeometries } from "./TreeGenerator";

interface ChunkVegetationGroup {
  group: T.Group;
  disposables: T.InstancedMesh[];
}

export class VegetationManager {
  readonly group = new T.Group();
  readonly assets: SharedVegetationGeometries;
  readonly foliageShader: FoliageShaderController;
  private chunkGroups = new Map<string, ChunkVegetationGroup>();
  private quality: QualityTier = "high";
  private time = 0;

  constructor(
    scene: T.Scene,
    private readonly heightMap: HeightMap,
  ) {
    this.group.name = "AetheriaVegetation";
    this.assets = createSharedVegetationAssets();
    this.foliageShader = createFoliageMaterials();
    scene.add(this.group);
  }

  setQuality(tier: QualityTier): void {
    this.quality = tier;
  }

  populateChunk(key: string, cx: number, cz: number): void {
    if (this.chunkGroups.has(key)) return;
    const preset = QUALITY_PRESETS[this.quality];
    const seed = Math.floor(hash2D(cx + 100, cz + 100, 17017) * 1000000) + 17;
    const rng = new SeededRng(seed);
    const originX = cx * CHUNK_SIZE;
    const originZ = cz * CHUNK_SIZE;

    const trunkMatrices: { m: T.Matrix4; c: T.Color }[] = [];
    const canopyMatrices: { m: T.Matrix4; c: T.Color }[] = [];
    const grassMatrices: { m: T.Matrix4; c: T.Color }[] = [];
    const rockMatrices: { m: T.Matrix4; c: T.Color }[] = [];
    const mushMatrices: T.Matrix4[] = [];

    const obj = new T.Object3D();

    // Trees & boulders (varied density per biome)
    const treeTrials = Math.floor(28 * preset.treeDensity);
    for (let i = 0; i < treeTrials; i++) {
      const wx = originX + (rng.next() - 0.5) * (CHUNK_SIZE - 4);
      const wz = originZ + (rng.next() - 0.5) * (CHUNK_SIZE - 4);
      const sample = this.heightMap.sampleDetails(wx, wz);

      if (sample.pathMask > 0.2 || sample.waterMask > 0.25 || sample.slopeDeg > 28) continue;
      if (sample.biome === "celestial" || sample.biome === "sanctuary_water") continue;
      if (sample.biome === "village_meadow" && Math.hypot(wx, wz - 72) < 34) continue;
      if (sample.biome === "ruins_plateau" && Math.hypot(wx - 168, wz + 108) < 32) continue;

      const isForest = sample.biome === "forest";
      const isAshen = sample.biome === "ashen_waste" || sample.biome === "volcanic_ruin";
      if (!isForest && rng.next() > (isAshen ? 0.22 : 0.42)) continue;

      const scaleH = isForest ? 5.5 + rng.next() * 7.5 : 3.8 + rng.next() * 4.5;
      const scaleW = 0.75 + rng.next() * 0.75;
      const rotY = rng.next() * Math.PI * 2;

      obj.position.set(wx, sample.height - 0.12, wz);
      obj.rotation.set((rng.next() - 0.5) * 0.06, rotY, (rng.next() - 0.5) * 0.06);
      obj.scale.set(scaleW, scaleH, scaleW);
      obj.updateMatrix();
      trunkMatrices.push({
        m: obj.matrix.clone(),
        c: new T.Color(isAshen ? 0x262123 : isForest ? 0x46382c : 0x564536),
      });

      if (!isAshen) {
        obj.position.set(wx, sample.height + scaleH * 0.55, wz);
        obj.scale.set(scaleW * (1.2 + rng.next() * 0.7), scaleH * 0.48, scaleW * (1.2 + rng.next() * 0.7));
        obj.updateMatrix();
        canopyMatrices.push({
          m: obj.matrix.clone(),
          c: new T.Color(
            sample.corruptionMask > 0.25
              ? 0x4f3532
              : isForest
                ? 0x243b2f
                : 0x3b5336,
          ).multiplyScalar(0.85 + rng.next() * 0.32),
        });
      }
    }

    // Grass tufts & ferns
    const grassTrials = Math.floor(145 * preset.grassDensity);
    for (let i = 0; i < grassTrials; i++) {
      const wx = originX + (rng.next() - 0.5) * (CHUNK_SIZE - 2);
      const wz = originZ + (rng.next() - 0.5) * (CHUNK_SIZE - 2);
      const sample = this.heightMap.sampleDetails(wx, wz);
      if (sample.pathMask > 0.3 || sample.waterMask > 0.3 || sample.slopeDeg > 30) continue;
      if (sample.biome === "ashen_waste" || sample.biome === "volcanic_ruin" || sample.biome === "celestial") continue;

      const s = 0.65 + rng.next() * 0.85;
      obj.position.set(wx, sample.height - 0.03, wz);
      obj.rotation.set(0, rng.next() * Math.PI * 2, 0);
      obj.scale.set(s, s * (0.8 + rng.next() * 0.6), s);
      obj.updateMatrix();
      grassMatrices.push({
        m: obj.matrix.clone(),
        c: new T.Color(sample.biome === "forest" ? 0x3d5434 : 0x62733e).multiplyScalar(0.75 + rng.next() * 0.45),
      });

      if (sample.biome === "forest" && rng.next() < 0.06) {
        obj.scale.setScalar(0.85);
        obj.updateMatrix();
        mushMatrices.push(obj.matrix.clone());
      }
    }

    // Scattered rocks
    const rockTrials = 10;
    for (let i = 0; i < rockTrials; i++) {
      const wx = originX + (rng.next() - 0.5) * (CHUNK_SIZE - 4);
      const wz = originZ + (rng.next() - 0.5) * (CHUNK_SIZE - 4);
      const sample = this.heightMap.sampleDetails(wx, wz);
      if (sample.pathMask > 0.25) continue;
      const w = 0.45 + rng.next() * 1.35;
      obj.position.set(wx, sample.height - w * 0.15, wz);
      obj.rotation.set(rng.next() * 2, rng.next() * 6, rng.next() * 2);
      obj.scale.set(w, w * 0.65, w);
      obj.updateMatrix();
      rockMatrices.push({
        m: obj.matrix.clone(),
        c: new T.Color(sample.biome === "forest" ? 0x4b5544 : 0x686761),
      });
    }

    const chunkGroup = new T.Group();
    chunkGroup.name = `veg_${key}`;
    const disposables: T.InstancedMesh[] = [];

    const addInst = (
      geo: T.BufferGeometry,
      mat: T.Material,
      items: { m: T.Matrix4; c: T.Color }[],
      castShadow: boolean,
    ) => {
      if (items.length === 0) return;
      const inst = new T.InstancedMesh(geo, mat, items.length);
      items.forEach((it, idx) => {
        inst.setMatrixAt(idx, it.m);
        inst.setColorAt(idx, it.c);
      });
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      inst.computeBoundingSphere();
      chunkGroup.add(inst);
      disposables.push(inst);
    };

    addInst(this.assets.trunkGeo, this.assets.trunkMat, trunkMatrices, true);
    addInst(this.assets.pineCanopyGeo, this.foliageShader.canopyMaterial, canopyMatrices, true);
    addInst(this.assets.grassBladeGeo, this.foliageShader.grassMaterial, grassMatrices, false);
    addInst(this.assets.rockGeo, this.assets.rockMat, rockMatrices, true);

    if (mushMatrices.length > 0) {
      const mInst = new T.InstancedMesh(
        this.assets.mushroomGeo,
        this.assets.mushroomMat,
        mushMatrices.length,
      );
      mushMatrices.forEach((m, idx) => mInst.setMatrixAt(idx, m));
      mInst.computeBoundingSphere();
      chunkGroup.add(mInst);
      disposables.push(mInst);
    }

    this.group.add(chunkGroup);
    this.chunkGroups.set(key, { group: chunkGroup, disposables });
  }

  unloadChunk(key: string): void {
    const cg = this.chunkGroups.get(key);
    if (!cg) return;
    for (const inst of cg.disposables) {
      inst.dispose();
    }
    cg.group.removeFromParent();
    this.chunkGroups.delete(key);
  }

  update(dt: number, windSpeed: number, playerPos: T.Vector3, corruption: number): void {
    this.time += dt;
    this.foliageShader.update(this.time, windSpeed, playerPos, corruption);
  }

  dispose(): void {
    for (const key of [...this.chunkGroups.keys()]) {
      this.unloadChunk(key);
    }
    this.assets.dispose();
    this.foliageShader.dispose();
    this.group.removeFromParent();
  }
}
