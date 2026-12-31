import * as T from "three";
import type { PhysicsWorld } from "../../engine/PhysicsWorld";
import type { HeightMap } from "../terrain/HeightMap";

export interface WorldPalette {
  stone: T.MeshStandardMaterial;
  darkStone: T.MeshStandardMaterial;
  wood: T.MeshStandardMaterial;
  roofTile: T.MeshStandardMaterial;
  plaster: T.MeshStandardMaterial;
  gold: T.MeshStandardMaterial;
  ivory: T.MeshStandardMaterial;
  obsidian: T.MeshStandardMaterial;
  blueCrystal: T.MeshStandardMaterial;
  crimsonCrystal: T.MeshStandardMaterial;
  banner: T.MeshStandardMaterial;
  iron: T.MeshStandardMaterial;
  mirror: T.MeshStandardMaterial;
  geometries: T.BufferGeometry[];
  dispose(): void;
}

export function createWorldPalette(): WorldPalette {
  const stone = new T.MeshStandardMaterial({ color: 0x6e6c65, roughness: 0.88 });
  const darkStone = new T.MeshStandardMaterial({ color: 0x3b3c40, roughness: 0.9 });
  const wood = new T.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.85 });
  const roofTile = new T.MeshStandardMaterial({ color: 0x5f3229, roughness: 0.78 });
  const plaster = new T.MeshStandardMaterial({ color: 0xc8bfae, roughness: 0.9 });
  const gold = new T.MeshStandardMaterial({ color: 0xc9a56a, metalness: 0.65, roughness: 0.34 });
  const ivory = new T.MeshStandardMaterial({ color: 0xe8e1d2, roughness: 0.55, metalness: 0.12 });
  const obsidian = new T.MeshStandardMaterial({ color: 0x161419, roughness: 0.62, metalness: 0.32 });
  const blueCrystal = new T.MeshStandardMaterial({
    color: 0x68b7d9,
    emissive: 0x2a88b5,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const crimsonCrystal = new T.MeshStandardMaterial({
    color: 0xa52b32,
    emissive: 0x8d1b24,
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });
  const banner = new T.MeshStandardMaterial({ color: 0x213d60, roughness: 0.82, side: T.DoubleSide });
  const iron = new T.MeshStandardMaterial({ color: 0x3e444b, metalness: 0.72, roughness: 0.42 });
  const mirror = new T.MeshStandardMaterial({
    color: 0x9ac6d8,
    metalness: 0.88,
    roughness: 0.08,
    emissive: 0x1b3f54,
    emissiveIntensity: 0.45,
  });

  const geometries: T.BufferGeometry[] = [];
  return {
    stone,
    darkStone,
    wood,
    roofTile,
    plaster,
    gold,
    ivory,
    obsidian,
    blueCrystal,
    crimsonCrystal,
    banner,
    iron,
    mirror,
    geometries,
    dispose() {
      for (const g of geometries) g.dispose();
      [
        stone,
        darkStone,
        wood,
        roofTile,
        plaster,
        gold,
        ivory,
        obsidian,
        blueCrystal,
        crimsonCrystal,
        banner,
        iron,
        mirror,
      ].forEach((m) => m.dispose());
    },
  };
}

export class LocationBuilder {
  readonly boxGeo = new T.BoxGeometry(1, 1, 1);
  readonly cylGeo = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  readonly coneGeo = new T.ConeGeometry(0.7, 1, 4);
  readonly octGeo = new T.OctahedronGeometry(0.5, 0);

  constructor(
    readonly root: T.Group,
    readonly palette: WorldPalette,
    readonly heightMap: HeightMap,
    readonly physics?: PhysicsWorld,
  ) {
    palette.geometries.push(this.boxGeo, this.cylGeo, this.coneGeo, this.octGeo);
  }

  addBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
    ry = 0,
    rx = 0,
    rz = 0,
    collide = false,
  ): T.Mesh {
    const m = new T.Mesh(this.boxGeo, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    this.root.add(m);
    if (collide && this.physics && Math.abs(ry) < 0.05 && Math.abs(rx) < 0.05) {
      this.physics.box(x, y, z, w, h, d);
    }
    return m;
  }

  addPillar(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    mat: T.Material,
    collide = true,
  ): T.Mesh {
    const m = new T.Mesh(this.cylGeo, mat);
    m.position.set(x, y + height * 0.5, z);
    m.scale.set(radius * 2, height, radius * 2);
    m.castShadow = true;
    m.receiveShadow = true;
    this.root.add(m);
    if (collide && this.physics) {
      this.physics.cylinder(x, y + height * 0.5, z, height, radius);
    }
    return m;
  }

  addCottage(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    hasChimney = true,
  ): void {
    const y = this.heightMap.sampleHeight(x, z);
    // Stone foundation
    this.addBox(x, y + 0.3, z, w + 0.4, 0.7, d + 0.4, this.palette.stone, ry, 0, 0, true);
    // Timber & plaster body
    this.addBox(x, y + 0.65 + h * 0.5, z, w, h, d, this.palette.plaster, ry, 0, 0, true);
    // Corner timber beams
    for (const sx of [-0.48, 0.48]) {
      for (const sz of [-0.48, 0.48]) {
        const rx = sx * w * Math.cos(ry) - sz * d * Math.sin(ry);
        const rz = sx * w * Math.sin(ry) + sz * d * Math.cos(ry);
        this.addBox(x + rx, y + 0.65 + h * 0.5, z + rz, 0.28, h + 0.1, 0.28, this.palette.wood, ry);
      }
    }
    // Pitched roof
    const roof = new T.Mesh(this.coneGeo, this.palette.roofTile);
    roof.position.set(x, y + 0.65 + h + 1.35, z);
    roof.rotation.y = ry + Math.PI * 0.25;
    roof.scale.set(Math.max(w, d) * 1.15, 2.7, Math.max(w, d) * 1.15);
    roof.castShadow = true;
    roof.receiveShadow = true;
    this.root.add(roof);

    if (hasChimney) {
      this.addBox(
        x + Math.cos(ry) * (w * 0.3),
        y + h + 2.1,
        z - Math.sin(ry) * (w * 0.3),
        0.65,
        2.2,
        0.65,
        this.palette.stone,
      );
    }
  }

  addCrystalCluster(x: number, y: number, z: number, scale: number, mat: T.Material): void {
    for (let i = 0; i < 3; i++) {
      const m = new T.Mesh(this.octGeo, mat);
      m.position.set(x + (i - 1) * 0.35 * scale, y + 0.6 * scale, z + (i % 2) * 0.25 * scale);
      m.scale.set(0.38 * scale, (1.1 + i * 0.25) * scale, 0.38 * scale);
      m.rotation.set((i - 1) * 0.22, i * 1.1, (i - 1) * 0.18);
      m.castShadow = true;
      this.root.add(m);
    }
  }

  addSeventeenRing(x: number, y: number, z: number, radius: number, mat: T.Material): void {
    for (let i = 0; i < 16; i++) {
      const a = (i / 17) * Math.PI * 2;
      this.addBox(
        x + Math.cos(a) * radius,
        y,
        z + Math.sin(a) * radius,
        0.55,
        0.9,
        0.35,
        mat,
        -a,
      );
    }
  }
}
