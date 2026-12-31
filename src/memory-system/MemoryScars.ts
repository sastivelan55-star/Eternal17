import * as T from "three";
import type { HeightMap } from "../open-world/terrain/HeightMap";

export interface MemoryScarSpec {
  id: string;
  label: string;
  locationId: string;
  memoryId: string;
  position: { x: number; y: number; z: number };
  discovered: boolean;
}

export class MemoryScars {
  readonly group = new T.Group();
  readonly scars: MemoryScarSpec[] = [];
  private meshes = new Map<string, T.Mesh>();
  private time = 0;

  constructor(scene: T.Scene, heightMap?: HeightMap) {
    this.group.name = "MemoryScars";
    const sampleY = (x: number, z: number, fallback: number) =>
      heightMap ? heightMap.sampleHeight(x, z) + 0.45 : fallback;

    const specs: Omit<MemoryScarSpec, "discovered">[] = [
      {
        id: "scar_bracelet",
        label: "Fractured Divine Bracelet",
        locationId: "dawnfall_village",
        memoryId: "scar_bracelet_clue",
        position: { x: -6, y: sampleY(-6, 76, 4.45), z: 76 },
      },
      {
        id: "scar_silent_monument",
        label: "Silent Monument Trace",
        locationId: "whispering_forest",
        memoryId: "the_silent_monument",
        position: { x: -116, y: sampleY(-116, 16, 7.95), z: 16 },
      },
      {
        id: "scar_guardian_tablet",
        label: "Shattered Armour Inscription",
        locationId: "shattered_mountains",
        memoryId: "the_guardians_heart",
        position: { x: -134, y: sampleY(-134, -150, 26.45), z: -150 },
      },
      {
        id: "scar_ashen_shard",
        label: "Aureon's Fractured Shard",
        locationId: "ashen_battlefield",
        memoryId: "maliths_harvest",
        position: { x: 14, y: sampleY(14, -128, 8.95), z: -128 },
      },
    ];

    const geo = new T.OctahedronGeometry(0.28, 0);
    const mat = new T.MeshStandardMaterial({
      color: 0xc9a56a,
      emissive: 0x4cc4df,
      emissiveIntensity: 0.75,
      roughness: 0.35,
      metalness: 0.55,
    });

    for (const s of specs) {
      this.scars.push({ ...s, discovered: false });
      const mesh = new T.Mesh(geo, mat);
      mesh.position.set(s.position.x, s.position.y, s.position.z);
      mesh.name = s.id;
      this.group.add(mesh);
      this.meshes.set(s.id, mesh);
    }

    scene.add(this.group);
  }

  inspectNearest(
    pos: { x: number; y: number; z: number },
    radius = 3.2,
  ): MemoryScarSpec | null {
    for (const s of this.scars) {
      const d = Math.hypot(s.position.x - pos.x, s.position.z - pos.z);
      if (d <= radius) {
        s.discovered = true;
        return s;
      }
    }
    return null;
  }

  update(dt: number): void {
    this.time += dt;
    for (const [id, mesh] of this.meshes) {
      mesh.rotation.y += dt * 0.9;
      mesh.position.y += Math.sin(this.time * 2.2 + id.length) * 0.0015;
    }
  }

  serializeDiscovered(): string[] {
    return this.scars.filter((s) => s.discovered).map((s) => s.id);
  }

  restoreDiscovered(ids: readonly string[]): void {
    const set = new Set(ids);
    for (const s of this.scars) s.discovered = set.has(s.id);
  }

  dispose(): void {
    for (const m of this.meshes.values()) {
      m.geometry.dispose();
      (m.material as T.Material).dispose();
      break; // shared geo/mat
    }
    this.meshes.clear();
    this.group.removeFromParent();
  }
}
