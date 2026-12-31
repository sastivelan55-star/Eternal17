import * as T from "three";
import { weapon } from "../config/registry";
import type { WeaponId, WeaponAttack, Window } from "../types/index";
const V = T.Vector3;
export class Trails extends T.Group {
  quality: "low" | "high" = "high";
  reduced = false;
  private age = 0;
  private echoes = Array.from({ length: 3 }, () => ({
    node: new T.Group(),
    life: 0,
    mat: new T.MeshBasicMaterial({
      color: 0x70ffed,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  }));
  private echoIndex = 0;
  private ring = new T.Mesh(
    new T.RingGeometry(0.963, 1, 80),
    new T.MeshBasicMaterial({
      color: 0xffbd6d,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  private particles = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.026),
    new T.MeshBasicMaterial({ color: 0xffb354, transparent: true }),
    64,
  );
  private point = new V();
  private direction = new V();
  private impact = false;
  private ghost = new T.Object3D();
  private ribbons = [0, 1].map(() => {
    const geom = new T.BufferGeometry();
    geom.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(20 * 6), 3),
    );
    const indices: number[] = [];
    for (let i = 0; i < 38; i += 2)
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    geom.setIndex(indices);
    const mesh = new T.Mesh(
      geom,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    );
    mesh.frustumCulled = false;
    this.add(mesh);
    return { mesh, count: 0, age: 0 };
  });
  constructor() {
    super();
    this.add(this.ring, this.particles, ...this.echoes.map((e) => e.node));
    this.ring.rotation.x = -Math.PI / 2;
    this.particles.frustumCulled = false;
    this.reset();
  }
  reset() {
    for (const r of this.ribbons) {
      r.mesh.visible = false;
      r.count = 0;
    }
    for (const e of this.echoes) {
      e.node.visible = false;
      e.life = 0;
    }
    this.age = 2;
    this.particles.visible = this.ring.visible = false;
  }
  strike(id: WeaponId, a: WeaponAttack, w: Window, nodes: T.Object3D[]) {
    const index = w.hand === "right" ? 0 : 1,
      obj = nodes[index];
    if (!obj) return;
    const d = weapon(id);
    if (a.motion === "rush" && this.quality === "high" && !this.reduced) {
      const e = this.echoes[this.echoIndex++ % 3];
      e.node.clear();
      for (const part of obj.children)
        if (part instanceof T.Mesh)
          e.node.add(new T.Mesh(part.geometry, e.mat));
      obj.matrixWorld.decompose(
        e.node.position,
        e.node.quaternion,
        e.node.scale,
      );
      e.life = 0.23;
      e.node.visible = true;
    }
    obj.localToWorld(this.point.set(...d.sockets[index].tip));
    this.direction.set(0, 1, 0).transformDirection(obj.matrixWorld);
    this.age = 0;
    this.impact = a.radius > 0;
    this.particles.material.color.set(d.effects.color);
    if (this.impact) {
      this.point.y = 0.03;
      this.ring.position.copy(this.point);
    }
  }
  step(
    dt: number,
    id: WeaponId,
    nodes: T.Object3D[],
    a?: WeaponAttack,
    elapsed = 0,
  ) {
    const d = weapon(id),
      f = d.effects;
    this.ribbons.forEach((r, i) => {
      const obj = nodes[i],
        p = r.mesh.geometry.attributes.position as T.BufferAttribute;
      if (
        obj &&
        a?.windows.some(
          (w) =>
            w.hand === d.sockets[i].hand &&
            elapsed > w.start - 0.12 &&
            elapsed < w.end + 0.045,
        )
      ) {
        const data = p.array as Float32Array;
        data.copyWithin(6, 0, data.length - 6);
        const tip = obj.localToWorld(new V(...d.sockets[i].tip)),
          base = obj.localToWorld(new V(...d.sockets[i].base));
        tip.toArray(data, 0);
        base.lerp(tip, id === "celestial_spear" ? 0.91 : 0.43).toArray(data, 3);
        p.needsUpdate = true;
        r.count = Math.min(this.quality === "low" ? 5 : 16, r.count + 1);
        r.age = 0;
      } else r.age += dt;
      if (r.age > f.lifetime) r.count = 0;
      r.mesh.geometry.setDrawRange(0, Math.max(0, r.count - 1) * 6);
      r.mesh.visible = r.count > 1;
      r.mesh.material.opacity =
        (this.reduced ? 0.13 : 0.49) * Math.max(0, 1 - r.age / f.lifetime);
      r.mesh.material.color.set(f.color);
    });
    for (const e of this.echoes) {
      if (e.life > 0) {
        e.life -= dt;
        e.mat.opacity = Math.max(0, e.life * 1.65);
        e.node.visible = e.life > 0;
      }
    }
    this.age += dt;
    const t = this.age / (this.impact ? 0.8 : 0.44);
    this.particles.visible = t < 1;
    this.ring.visible = this.impact && t < 1;
    if (t >= 1) return;
    this.ring.scale.setScalar(0.1 + 3.9 * Math.sqrt(t));
    this.ring.material.opacity = (this.reduced ? 0.17 : 0.58) * (1 - t);
    this.particles.count = this.quality === "low" ? 18 : 64;
    this.particles.material.opacity = 1 - t;
    for (let i = 0; i < this.particles.count; i++) {
      const o = this.ghost,
        theta = i * 2.4,
        s = Math.sin(theta),
        c = Math.cos(theta),
        r = t * (0.4 + (i % 11) * 0.1) * (this.impact ? 3 : 0.36);
      o.position
        .copy(this.point)
        .add(
          new V(s * r, Math.sin(t * Math.PI) * (0.05 + (i % 7) * 0.09), c * r),
        );
      if (!this.impact)
        o.position.addScaledVector(this.direction, (i % 8) * t * 0.26);
      o.scale.setScalar((1 - t) * (0.37 + (i % 5) * 0.25));
      o.rotation.set(t * i, theta, 1);
      if (id === "celestial_spear") {
        o.scale.set(0.22, 0.22, 4);
        o.lookAt(o.position.clone().add(this.direction));
      }
      if (this.impact && i % 3 === 0) {
        o.scale.set(0.42, 0.1, 11);
        o.rotation.set(0, theta, 0);
        o.position.y = 0.038;
      }
      this.particles.setMatrixAt(i, o.matrix);
    }
    this.particles.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.removeFromParent();
    for (const o of [
      this.ring,
      this.particles,
      ...this.ribbons.map((r) => r.mesh),
    ]) {
      o.material.dispose();
      o.geometry.dispose();
    }
    for (const e of this.echoes) {
      e.node.clear();
      e.mat.dispose();
    }
    this.particles.dispose();
    this.clear();
  }
}
