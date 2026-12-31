import * as T from "three";
import type { WorldEventBus } from "../core/WorldEvents";
import type { HeightMap } from "../terrain/HeightMap";
import type { DestructibleSpec, Vec3 } from "../types";

interface DestructibleItem {
  spec: DestructibleSpec;
  mesh: T.Mesh;
}

interface DebrisParticle {
  mesh: T.Mesh;
  vel: T.Vector3;
  age: number;
}

export class DestructibleManager {
  readonly group = new T.Group();
  readonly items: DestructibleItem[] = [];
  private debris: DebrisParticle[] = [];
  private boxGeo = new T.BoxGeometry(1, 1, 1);
  private cylGeo = new T.CylinderGeometry(0.42, 0.46, 1, 8);
  private octGeo = new T.OctahedronGeometry(0.5, 0);
  private woodMat = new T.MeshStandardMaterial({ color: 0x6a4930, roughness: 0.85 });
  private clayMat = new T.MeshStandardMaterial({ color: 0x8b5b43, roughness: 0.78 });
  private crystalMat = new T.MeshStandardMaterial({
    color: 0xa52b32,
    emissive: 0x8d1b24,
    emissiveIntensity: 1.4,
  });

  constructor(
    scene: T.Scene,
    heightMap: HeightMap,
    private readonly events?: WorldEventBus,
  ) {
    this.group.name = "AetheriaDestructibles";
    const placements: Omit<DestructibleSpec, "health" | "state">[] = [
      { id: "crate_village_1", kind: "crate", locationId: "dawnfall_village", position: { x: 10, y: 0, z: 76 }, scale: 0.9 },
      { id: "barrel_village_1", kind: "barrel", locationId: "dawnfall_village", position: { x: 11.4, y: 0, z: 75.5 }, scale: 0.9 },
      { id: "pottery_village_1", kind: "pottery", locationId: "dawnfall_village", position: { x: -11, y: 0, z: 82 }, scale: 0.7 },
      { id: "barricade_forest_1", kind: "barricade", locationId: "whispering_forest", position: { x: -104, y: 0, z: 18 }, scale: 1.2 },
      { id: "crate_mountain_1", kind: "crate", locationId: "shattered_mountains", position: { x: -165, y: 0, z: -152 }, scale: 1.0 },
      { id: "crystal_ashen_1", kind: "corrupted_crystal", locationId: "ashen_battlefield", position: { x: 6, y: 0, z: -125 }, scale: 1.2 },
      { id: "crystal_ashen_2", kind: "corrupted_crystal", locationId: "ashen_battlefield", position: { x: 22, y: 0, z: -140 }, scale: 1.2 },
    ];

    for (const p of placements) {
      const y = heightMap.sampleHeight(p.position.x, p.position.z);
      const spec: DestructibleSpec = {
        ...p,
        position: { x: p.position.x, y, z: p.position.z },
        health: p.kind === "barricade" || p.kind === "corrupted_crystal" ? 40 : 20,
        state: "intact",
      };
      const geo =
        p.kind === "barrel" || p.kind === "pottery"
          ? this.cylGeo
          : p.kind === "corrupted_crystal"
            ? this.octGeo
            : this.boxGeo;
      const mat =
        p.kind === "pottery"
          ? this.clayMat
          : p.kind === "corrupted_crystal"
            ? this.crystalMat
            : this.woodMat;
      const mesh = new T.Mesh(geo, mat);
      mesh.position.set(spec.position.x, y + 0.5 * spec.scale, spec.position.z);
      mesh.scale.set(
        p.kind === "barricade" ? 2.2 : spec.scale,
        spec.scale,
        p.kind === "barricade" ? 0.5 : spec.scale,
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.items.push({ spec, mesh });
    }

    scene.add(this.group);
  }

  damageInRadius(center: Vec3, radius: number, amount: number): DestructibleSpec[] {
    const broken: DestructibleSpec[] = [];
    for (const it of this.items) {
      if (it.spec.state === "destroyed") continue;
      const d = Math.hypot(it.spec.position.x - center.x, it.spec.position.z - center.z);
      if (d <= radius) {
        it.spec.health = Math.max(0, it.spec.health - amount);
        if (it.spec.health <= 0) {
          it.spec.state = "destroyed";
          it.mesh.visible = false;
          this.spawnDebris(it.spec.position, it.mesh.material as T.Material);
          this.events?.emit("DestructibleBroken", {
            id: it.spec.id,
            kind: it.spec.kind,
            position: it.spec.position,
          });
          broken.push(it.spec);
        } else {
          it.spec.state = "damaged";
          it.mesh.scale.y *= 0.85;
        }
      }
    }
    return broken;
  }

  private spawnDebris(pos: Vec3, mat: T.Material): void {
    if (this.debris.length > 24) return;
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(this.boxGeo, mat);
      m.position.set(pos.x, pos.y + 0.4, pos.z);
      m.scale.setScalar(0.22);
      this.group.add(m);
      this.debris.push({
        mesh: m,
        vel: new T.Vector3((i - 1.5) * 1.8, 3.2, ((i % 2) - 0.5) * 2.4),
        age: 0,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      d.vel.y -= 14 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += dt * 4;
      if (d.age >= 1.4) {
        d.mesh.removeFromParent();
        this.debris.splice(i, 1);
      }
    }
  }

  restoreAll(): void {
    for (const it of this.items) {
      it.spec.health = it.spec.kind === "barricade" || it.spec.kind === "corrupted_crystal" ? 40 : 20;
      it.spec.state = "intact";
      it.mesh.visible = true;
      it.mesh.scale.set(
        it.spec.kind === "barricade" ? 2.2 : it.spec.scale,
        it.spec.scale,
        it.spec.kind === "barricade" ? 0.5 : it.spec.scale,
      );
    }
  }

  dispose(): void {
    for (const d of this.debris) d.mesh.removeFromParent();
    this.debris = [];
    this.boxGeo.dispose();
    this.cylGeo.dispose();
    this.octGeo.dispose();
    this.woodMat.dispose();
    this.clayMat.dispose();
    this.crystalMat.dispose();
    this.group.removeFromParent();
  }
}
