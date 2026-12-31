import * as T from "three";
import { SeededRng } from "../core/WorldSeed";
import type { HeightMap } from "../terrain/HeightMap";

interface BirdAgent {
  home: T.Vector3;
  pos: T.Vector3;
  angle: number;
  speed: number;
  radius: number;
  fleeTimer: number;
}

export class WildlifeManager {
  readonly group = new T.Group();
  private birds: BirdAgent[] = [];
  private birdMesh: T.InstancedMesh;
  private butterflyMesh: T.InstancedMesh;
  private butterflies: { base: T.Vector3; phase: number }[] = [];
  private dummy = new T.Object3D();
  private time = 0;

  constructor(scene: T.Scene, heightMap: HeightMap) {
    this.group.name = "AetheriaWildlife";
    const rng = new SeededRng(909);

    // Lightweight chevron bird geometry
    const birdGeo = new T.ConeGeometry(0.16, 0.52, 4);
    birdGeo.rotateX(Math.PI * 0.5);
    const birdMat = new T.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.7 });

    const flockCenters = [
      { x: 0, z: 72 }, // Dawnfall Village
      { x: -115, z: 12 }, // Whispering Forest
      { x: 130, z: 36 }, // Sunken Temple skies
    ];

    for (const fc of flockCenters) {
      for (let i = 0; i < 8; i++) {
        const y = heightMap.sampleHeight(fc.x, fc.z) + 5 + rng.next() * 7;
        const angle = rng.next() * Math.PI * 2;
        const radius = 6 + rng.next() * 14;
        const pos = new T.Vector3(
          fc.x + Math.cos(angle) * radius,
          y,
          fc.z + Math.sin(angle) * radius,
        );
        this.birds.push({
          home: new T.Vector3(fc.x, y, fc.z),
          pos,
          angle,
          speed: 0.45 + rng.next() * 0.35,
          radius,
          fleeTimer: 0,
        });
      }
    }

    this.birdMesh = new T.InstancedMesh(birdGeo, birdMat, this.birds.length);
    this.birdMesh.frustumCulled = false;
    this.group.add(this.birdMesh);

    // Butterflies near Dawnfall meadows & Forest clearings
    const bGeo = new T.PlaneGeometry(0.18, 0.14);
    const bMat = new T.MeshBasicMaterial({ color: 0xe3c36e, side: T.DoubleSide });
    for (let i = 0; i < 18; i++) {
      const bx = (rng.next() - 0.5) * 32;
      const bz = 58 + (rng.next() - 0.5) * 28;
      this.butterflies.push({
        base: new T.Vector3(bx, heightMap.sampleHeight(bx, bz) + 1.1, bz),
        phase: rng.next() * 6,
      });
    }
    this.butterflyMesh = new T.InstancedMesh(bGeo, bMat, this.butterflies.length);
    this.butterflyMesh.frustumCulled = false;
    this.group.add(this.butterflyMesh);

    scene.add(this.group);
  }

  update(dt: number, playerPos: T.Vector3, wildlifeFactor: number): void {
    this.time += dt;
    const activeBirds = Math.floor(this.birds.length * wildlifeFactor);
    this.birdMesh.count = activeBirds;

    for (let i = 0; i < activeBirds; i++) {
      const b = this.birds[i];
      const dToPlayer = b.pos.distanceTo(playerPos);
      if (dToPlayer < 12) {
        b.fleeTimer = 3.0;
      }
      if (b.fleeTimer > 0) {
        b.fleeTimer = Math.max(0, b.fleeTimer - dt);
        b.pos.y += dt * 3.5;
        b.angle += b.speed * 2.2 * dt;
      } else {
        b.angle += b.speed * dt;
        const targetY = b.home.y + Math.sin(this.time * 1.3 + i) * 0.6;
        b.pos.y += (targetY - b.pos.y) * dt;
      }
      b.pos.x = b.home.x + Math.cos(b.angle) * b.radius;
      b.pos.z = b.home.z + Math.sin(b.angle) * b.radius;

      this.dummy.position.copy(b.pos);
      this.dummy.rotation.set(0, -b.angle, Math.sin(this.time * 9 + i) * 0.25);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.birdMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.birdMesh.instanceMatrix.needsUpdate = true;

    const activeButterflies = Math.floor(this.butterflies.length * wildlifeFactor);
    this.butterflyMesh.count = activeButterflies;
    for (let i = 0; i < activeButterflies; i++) {
      const bf = this.butterflies[i];
      this.dummy.position.set(
        bf.base.x + Math.sin(this.time * 1.4 + bf.phase) * 1.6,
        bf.base.y + Math.sin(this.time * 3.2 + bf.phase) * 0.35,
        bf.base.z + Math.cos(this.time * 1.1 + bf.phase) * 1.6,
      );
      this.dummy.rotation.set(0, this.time * 2 + bf.phase, Math.sin(this.time * 14 + i) * 0.6);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.butterflyMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.butterflyMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.birdMesh.geometry.dispose();
    (this.birdMesh.material as T.Material).dispose();
    this.butterflyMesh.geometry.dispose();
    (this.butterflyMesh.material as T.Material).dispose();
    this.group.removeFromParent();
  }
}
