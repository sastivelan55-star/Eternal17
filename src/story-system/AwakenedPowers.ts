import * as T from "three";
import type { EnemyController } from "../enemy-system/core/EnemyController";

export class AwakenedPowers {
  readonly auraGroup = new T.Group();
  private ringMesh: T.Mesh;
  private shardMeshes: T.Mesh[] = [];
  private boltMesh: T.Mesh;
  private boltTimer = 0;
  shieldTimer = 0;
  timeDistortionTimer = 0;
  dashCooldown = 0;
  lightningCooldown = 0;
  private time = 0;

  constructor(scene: T.Scene) {
    this.auraGroup.name = "JackDivineAwakeningAura";
    const goldMat = new T.MeshBasicMaterial({
      color: 0xf0c975,
      transparent: true,
      opacity: 0.65,
      side: T.DoubleSide,
    });
    const cyanMat = new T.MeshBasicMaterial({
      color: 0x74dcff,
      transparent: true,
      opacity: 0.72,
    });

    this.ringMesh = new T.Mesh(new T.TorusGeometry(0.95, 0.03, 6, 24), goldMat);
    this.ringMesh.rotation.x = Math.PI / 2;
    this.ringMesh.position.y = 0.15;
    this.auraGroup.add(this.ringMesh);

    const shardGeo = new T.OctahedronGeometry(0.1, 0);
    for (let i = 0; i < 6; i++) {
      const m = new T.Mesh(shardGeo, i % 2 === 0 ? cyanMat : goldMat);
      this.auraGroup.add(m);
      this.shardMeshes.push(m);
    }

    this.boltMesh = new T.Mesh(
      new T.CylinderGeometry(0.12, 0.28, 18, 6),
      new T.MeshBasicMaterial({ color: 0x9beeff, transparent: true, opacity: 0.85 }),
    );
    this.boltMesh.visible = false;
    scene.add(this.boltMesh);

    this.auraGroup.visible = false;
    scene.add(this.auraGroup);
  }

  triggerTeleportDash(
    playerPos: T.Vector3,
    yaw: number,
    sampleHeight: (x: number, z: number) => number,
  ): { x: number; y: number; z: number } | null {
    if (this.dashCooldown > 0) return null;
    this.dashCooldown = 1.8;
    const tx = Math.max(-390, Math.min(390, playerPos.x - Math.sin(yaw) * 7.5));
    const tz = Math.max(-390, Math.min(390, playerPos.z - Math.cos(yaw) * 7.5));
    const ty = sampleHeight(tx, tz);
    return { x: tx, y: ty, z: tz };
  }

  triggerLightningStrike(
    playerPos: T.Vector3,
    enemies?: EnemyController,
  ): number {
    if (this.lightningCooldown > 0) return 0;
    this.lightningCooldown = 4.0;
    const targetPos = new T.Vector3(playerPos.x, playerPos.y, playerPos.z - 5);
    let hits = 0;

    if (enemies) {
      for (const e of enemies.entities) {
        if (e.health.defeated) continue;
        const d = Math.hypot(e.bb.position.x - playerPos.x, e.bb.position.z - playerPos.z);
        if (d <= 16) {
          e.health.applyDamage(65);
          e.posture.addPostureDamage(45, 0);
          targetPos.set(e.bb.position.x, e.bb.position.y, e.bb.position.z);
          hits++;
        }
      }
    }

    this.boltMesh.position.set(targetPos.x, targetPos.y + 9, targetPos.z);
    this.boltMesh.visible = true;
    this.boltTimer = 0.28;
    return hits;
  }

  triggerDivineShield(): void {
    this.shieldTimer = 4.5;
  }

  triggerTimeDistortion(): void {
    this.timeDistortionTimer = 6.0;
  }

  update(
    dt: number,
    awakened: boolean,
    playerPos: T.Vector3,
    reducedMotion: boolean,
  ): void {
    this.time += dt;
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.lightningCooldown = Math.max(0, this.lightningCooldown - dt);
    this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    this.timeDistortionTimer = Math.max(0, this.timeDistortionTimer - dt);

    if (this.boltTimer > 0) {
      this.boltTimer = Math.max(0, this.boltTimer - dt);
      if (this.boltTimer === 0) this.boltMesh.visible = false;
    }

    this.auraGroup.visible = awakened;
    if (!awakened) return;

    this.auraGroup.position.copy(playerPos);
    if (!reducedMotion) {
      this.ringMesh.rotation.z += dt * 1.4;
      for (let i = 0; i < this.shardMeshes.length; i++) {
        const ang = this.time * 1.6 + (i / this.shardMeshes.length) * Math.PI * 2;
        this.shardMeshes[i].position.set(
          Math.cos(ang) * 1.15,
          1.0 + Math.sin(this.time * 2.4 + i) * 0.35,
          Math.sin(ang) * 1.15,
        );
        this.shardMeshes[i].rotation.y += dt * 2.0;
      }
    }
  }

  dispose(): void {
    this.auraGroup.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
    this.boltMesh.geometry.dispose();
    (this.boltMesh.material as T.Material).dispose();
    this.boltMesh.removeFromParent();
    this.auraGroup.removeFromParent();
  }
}
