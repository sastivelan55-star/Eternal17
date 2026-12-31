import * as T from "three";
import type { EnemyAbilityManager } from "../abilities/EnemyAbility";
import type { EnemyEntity } from "../core/EnemyEntity";
import type { Vec3Like } from "../types";

interface TransientEffect {
  mesh: T.Mesh;
  age: number;
  lifetime: number;
  growSpeed: number;
  riseSpeed: number;
}

export class EnemyEffects {
  readonly group = new T.Group();
  private transient: TransientEffect[] = [];
  private projectileMeshes = new Map<string, T.Mesh>();
  private shockwaveMeshes = new Map<string, T.Mesh>();
  private poolMeshes = new Map<string, T.Mesh>();
  private decoyMeshes = new Map<string, T.Mesh>();
  private telegraphMeshes = new Map<string, T.Mesh>();

  private sphereGeo = new T.SphereGeometry(0.32, 10, 8);
  private ringGeo = new T.RingGeometry(0.85, 1.0, 32).rotateX(-Math.PI / 2);
  private discGeo = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  private decoyGeo = new T.CapsuleGeometry(0.28, 1.15, 4, 8);

  private venomMat = new T.MeshStandardMaterial({
    color: 0x55d86b,
    emissive: 0x2ba844,
    emissiveIntensity: 1.5,
  });
  private lightBoltMat = new T.MeshStandardMaterial({
    color: 0x68b7d9,
    emissive: 0xc9a56a,
    emissiveIntensity: 1.6,
  });
  private shockMat = new T.MeshBasicMaterial({
    color: 0xc9a56a,
    transparent: true,
    opacity: 0.72,
    side: T.DoubleSide,
    depthWrite: false,
  });
  private poolMat = new T.MeshBasicMaterial({
    color: 0x2fa844,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  private decoyMat = new T.MeshBasicMaterial({
    color: 0x281729,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  private telegraphMat = new T.MeshBasicMaterial({
    color: 0xa52b32,
    transparent: true,
    opacity: 0.36,
    side: T.DoubleSide,
    depthWrite: false,
  });
  private sparkMat = new T.MeshBasicMaterial({
    color: 0xff9b54,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });

  constructor(scene: T.Scene) {
    this.group.name = "Phase5Effects";
    scene.add(this.group);
  }

  emitBurst(kind: string, position: Vec3Like): void {
    if (this.transient.length > 48) return;
    const isSmoke = kind.includes("smoke") || kind.includes("dust");
    const isAfterimage = kind.includes("afterimage");
    const mesh = new T.Mesh(
      isAfterimage ? this.decoyGeo : this.sphereGeo,
      isAfterimage ? this.decoyMat : isSmoke ? this.poolMat : this.sparkMat,
    );
    mesh.position.set(
      position.x,
      position.y + (isAfterimage ? 0.9 : 0.45),
      position.z,
    );
    if (!isAfterimage) mesh.scale.setScalar(isSmoke ? 1.4 : 0.55);
    this.group.add(mesh);
    this.transient.push({
      mesh,
      age: 0,
      lifetime: isAfterimage ? 0.55 : isSmoke ? 0.7 : 0.32,
      growSpeed: isSmoke ? 2.4 : isAfterimage ? 0.1 : 1.6,
      riseSpeed: isSmoke ? 1.1 : 0.25,
    });
  }

  update(
    dt: number,
    enemies: readonly EnemyEntity[],
    abilities: EnemyAbilityManager,
  ): void {
    // Transient bursts
    for (let i = this.transient.length - 1; i >= 0; i--) {
      const fx = this.transient[i];
      fx.age += dt;
      fx.mesh.position.y += fx.riseSpeed * dt;
      fx.mesh.scale.addScalar(fx.growSpeed * dt);
      if (fx.age >= fx.lifetime) {
        fx.mesh.removeFromParent();
        this.transient.splice(i, 1);
      }
    }

    // Active projectiles
    const activeProj = new Set<string>();
    for (const p of abilities.projectiles) {
      if (!p.active) continue;
      activeProj.add(p.id);
      let m = this.projectileMeshes.get(p.id);
      if (!m) {
        m = new T.Mesh(
          this.sphereGeo,
          p.kind === "venom" ? this.venomMat : this.lightBoltMat,
        );
        this.group.add(m);
        this.projectileMeshes.set(p.id, m);
      }
      m.position.set(p.position.x, p.position.y, p.position.z);
      m.scale.setScalar(p.radius * 2.2);
    }
    for (const [id, m] of this.projectileMeshes) {
      if (!activeProj.has(id)) {
        m.removeFromParent();
        this.projectileMeshes.delete(id);
      }
    }

    // Active shockwaves
    const activeWaves = new Set<string>();
    for (const w of abilities.shockwaves) {
      activeWaves.add(w.id);
      let m = this.shockwaveMeshes.get(w.id);
      if (!m) {
        m = new T.Mesh(this.ringGeo, this.shockMat);
        this.group.add(m);
        this.shockwaveMeshes.set(w.id, m);
      }
      m.position.set(w.center.x, w.center.y + 0.08, w.center.z);
      m.scale.setScalar(w.currentRadius);
    }
    for (const [id, m] of this.shockwaveMeshes) {
      if (!activeWaves.has(id)) {
        m.removeFromParent();
        this.shockwaveMeshes.delete(id);
      }
    }

    // Active poison pools
    const activePools = new Set<string>();
    for (const pool of abilities.poisonPools) {
      activePools.add(pool.id);
      let m = this.poolMeshes.get(pool.id);
      if (!m) {
        m = new T.Mesh(this.discGeo, this.poolMat);
        this.group.add(m);
        this.poolMeshes.set(pool.id, m);
      }
      m.position.set(pool.center.x, pool.center.y + 0.05, pool.center.z);
      m.scale.setScalar(pool.radius);
    }
    for (const [id, m] of this.poolMeshes) {
      if (!activePools.has(id)) {
        m.removeFromParent();
        this.poolMeshes.delete(id);
      }
    }

    // Shadow Walker decoys
    const activeDecoys = new Set<string>();
    for (const d of abilities.decoys) {
      activeDecoys.add(d.id);
      let m = this.decoyMeshes.get(d.id);
      if (!m) {
        m = new T.Mesh(this.decoyGeo, this.decoyMat);
        this.group.add(m);
        this.decoyMeshes.set(d.id, m);
      }
      m.position.set(d.position.x, d.position.y + 0.9, d.position.z);
      m.rotation.y = d.yaw;
    }
    for (const [id, m] of this.decoyMeshes) {
      if (!activeDecoys.has(id)) {
        m.removeFromParent();
        this.decoyMeshes.delete(id);
      }
    }

    // Attack telegraphs
    const activeTelegraphs = new Set<string>();
    for (const e of enemies) {
      if (
        (e.bb.attackSubPhase === "prepare" ||
          e.bb.attackSubPhase === "telegraph") &&
        e.bb.activeAttack &&
        e.bb.activeAttack.damage > 0
      ) {
        activeTelegraphs.add(e.instanceId);
        let m = this.telegraphMeshes.get(e.instanceId);
        if (!m) {
          m = new T.Mesh(this.ringGeo, this.telegraphMat);
          this.group.add(m);
          this.telegraphMeshes.set(e.instanceId, m);
        }
        const origin =
          e.bb.activeAttack.locksTargetOnTelegraph && e.bb.lockedTargetPos
            ? e.bb.lockedTargetPos
            : e.bb.position;
        m.position.set(origin.x, origin.y + 0.06, origin.z);
        m.scale.setScalar(
          e.bb.activeAttack.volumeType === "area"
            ? e.bb.activeAttack.volumeRadius
            : Math.min(3.5, e.bb.activeAttack.range * 0.65),
        );
      }
    }
    for (const [id, m] of this.telegraphMeshes) {
      if (!activeTelegraphs.has(id)) {
        m.removeFromParent();
        this.telegraphMeshes.delete(id);
      }
    }
  }

  clear(): void {
    for (const fx of this.transient) fx.mesh.removeFromParent();
    this.transient.length = 0;
    for (const m of this.projectileMeshes.values()) m.removeFromParent();
    for (const m of this.shockwaveMeshes.values()) m.removeFromParent();
    for (const m of this.poolMeshes.values()) m.removeFromParent();
    for (const m of this.decoyMeshes.values()) m.removeFromParent();
    for (const m of this.telegraphMeshes.values()) m.removeFromParent();
    this.projectileMeshes.clear();
    this.shockwaveMeshes.clear();
    this.poolMeshes.clear();
    this.decoyMeshes.clear();
    this.telegraphMeshes.clear();
  }

  dispose(): void {
    this.clear();
    this.group.removeFromParent();
    this.sphereGeo.dispose();
    this.ringGeo.dispose();
    this.discGeo.dispose();
    this.decoyGeo.dispose();
    this.venomMat.dispose();
    this.lightBoltMat.dispose();
    this.shockMat.dispose();
    this.poolMat.dispose();
    this.decoyMat.dispose();
    this.telegraphMat.dispose();
    this.sparkMat.dispose();
  }
}
