import * as T from "three";
import { pine, undergrowth } from "./Foliage";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { height, seed, terrain, stoneMap } from "./Terrain";
import type { PhysicsWorld } from "../engine/PhysicsWorld";

export class Builder {
  rand = seed(17017);
  map = stoneMap();
  stone = new T.MeshStandardMaterial({
    map: this.map,
    bumpMap: this.map,
    bumpScale: 0.065,
    roughness: 0.88,
  });
  gold = new T.MeshStandardMaterial({
    color: 0xf8c372,
    metalness: 0.52,
    roughness: 0.36,
    map: this.map,
  });
  light = new T.MeshBasicMaterial({ color: new T.Color(2, 1.24, 0.46) });
  blue = new T.MeshBasicMaterial({ color: new T.Color(0.36, 2, 4) });
  block = new RoundedBoxGeometry(1, 1, 1, 1, 0.045);
  column = new T.CylinderGeometry(0.47, 0.5, 1, 12);
  rock = new T.DodecahedronGeometry(0.58, 0);
  brick = new T.BoxGeometry();
  leaf = new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: 0x171806 });
  private matrices = new Map<
    T.BufferGeometry,
    Map<T.Material, { m: T.Matrix4; c: T.Color }[]>
  >();
  private obj = new T.Object3D();
  details: T.InstancedMesh[] = [];
  constructor(
    public scene: T.Scene,
    public physics?: PhysicsWorld,
  ) {
    terrain(scene, this.map, physics);
  }
  add(
    geo: T.BufferGeometry,
    mat: T.Material,
    color: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const obj = this.obj;
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz);
    obj.updateMatrix();
    let batch = this.matrices.get(geo);
    if (!batch) this.matrices.set(geo, (batch = new Map()));
    let items = batch.get(mat);
    if (!items) batch.set(mat, (items = []));
    items.push({ m: obj.matrix.clone(), c: new T.Color(color) });
  }
  finish() {
    for (const [geo, batch] of this.matrices)
      for (const [mat, all] of batch) {
        const cells = new Map<string, typeof all>();
        for (const item of all) {
          const p = item.m.elements;
          const key =
            (mat === this.leaf && all.length > 1000) ||
            (geo === this.rock && this.physics)
              ? [Math.floor(p[12] / 26), Math.floor(p[14] / 26)].join()
              : "shared";
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key)!.push(item);
        }
        for (const [key, items] of cells) {
          const mesh = new T.InstancedMesh(geo, mat, items.length);
          items.forEach(({ m, c }, i) => {
            mesh.setMatrixAt(i, m);
            mesh.setColorAt(i, c);
          });
          mesh.receiveShadow = true;
          mesh.castShadow =
            mat === this.stone || mat === this.gold || mat.alphaTest > 0;
          if (key !== "shared") {
            mesh.computeBoundingSphere();
            if (mat === this.leaf) this.details.push(mesh);
          }
          this.scene.add(mesh);
        }
      }
    this.matrices.clear();
  }
  pillar(x: number, z: number, h: number, w = 1) {
    const y = height(x, z);
    const stone = 0x918777;
    const part = (
      a: number,
      b: number,
      r: number,
      geo: T.BufferGeometry = this.block,
    ) =>
      this.add(
        geo,
        this.stone,
        stone,
        x,
        y + a + b / 2,
        z,
        r * w,
        b,
        r * w,
        0,
        geo === this.block ? 0 : this.rand() * 0.18,
      );
    part(-0.4, 0.7, 1.68);
    part(0.3, 0.24, 1.42);
    part(0.54, 0.13, 1.27, this.column);
    const n = Math.ceil(h - 0.67),
      l = (h - 0.67) / n;
    for (let i = 0; i < n; i++)
      part(0.67 + i * l, l - 0.012, 1.03 - i * 0.023, this.column);
    for (const a of [0.74, h - 0.19, h - 0.09])
      part(a, 0.066, 1.09, this.column);
    if (h >= 5) {
      part(h, 0.18, 1.26, this.column);
      part(h + 0.18, 0.34, 1.49);
    } else
      this.add(this.rock, this.stone, stone, x, y + h, z, w, 0.46, w, 0.4, 0.1);
    this.physics?.box(x, y + h / 2, z, w, h, w);
    this.physics?.box(x, y + 0.22, z, w * 1.55, 0.52, w * 1.55);
  }
  ruins() {
    const r = this.rand;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++)
        this.pillar(
          side * (this.physics ? 8.8 : i === 0 ? 5.9 : 7.3),
          3 - i * 5,
          i === 1 || i === 2 ? 7 : 1.4 + r() * 5,
          1.4,
        );
      for (let j = 0; j < 2; j++)
        this.add(
          this.block,
          this.stone,
          0x766f63,
          side * (this.physics ? 8.8 : 7.3),
          7.7 + j * 0.45,
          -4.5,
          2.1,
          0.43,
          7,
        );
    }
    if (this.physics) {
      for (const x of [-3, 3]) this.pillar(x, -16, 7, 2);
      for (let j = 0; j < 3; j++) {
        this.add(
          this.block,
          this.stone,
          0x847d73,
          0,
          7.8 + j * 0.42,
          -16,
          9 - j * 0.5,
          0.41,
          2.6,
        );
      }
      this.physics.box(0, 8.2, -16, 9, 1.4, 2.6);
      for (let i = 0; i < 9; i++)
        this.pillar(
          -24 + Math.cos(i * 0.63) * 5,
          -8 + Math.sin(i * 0.63) * 5,
          2 + r() * 5,
        );
      for (let i = 0; i < 40; i++) {
        const a = (i * Math.PI) / 20;
        this.add(
          this.block,
          this.stone,
          0xbca784,
          Math.sin(a) * 7,
          0.04,
          Math.cos(a) * 7,
          1.06,
          0.1,
          0.6,
          0,
          a,
        );
      }
    }
    if (this.physics) {
      for (const s of [-1, 1]) {
        this.physics.box(s * 8.8, 7.91, -4.5, 2.1, 0.9, 7);
        this.physics.box(74 * s, 5, 0, 0.5, 40, 150);
        this.physics.box(0, 5, 74 * s, 150, 40, 0.5);
      }
    }
    for (let i = -62; i < 70; i++)
      for (let j = -1; j <= 1; j++) {
        const x = j * 1.22 + r() * 0.1,
          z = i * 0.88;
        if (this.physics && Math.abs(z) < 7) continue;
        this.add(
          Math.abs(z) > 27 ? this.brick : this.block,
          this.stone,
          0x998e80,
          x,
          height(x, z) + (this.physics ? -0.057 : 0.017),
          z,
          1.19,
          0.14,
          0.82,
          r() * 0.045,
          r() * 0.08,
          r() * 0.07,
        );
      }
    for (let i = 0; i < 450; i++) {
      const x = (r() - 0.5) * 118,
        z = (r() - 0.5) * 118,
        y = height(x, z),
        w = 0.4 + r() ** 3 * 4;
      if (Math.abs(x) < 4 || Math.hypot(x, z) < 10) continue;
      this.add(
        this.rock,
        this.stone,
        0x68665c,
        x,
        y,
        z,
        w,
        w * 0.78,
        w,
        r(),
        r(),
      );
      if (w > 1.7) this.physics?.box(x, y, z, w * 0.74, w * 0.68, w * 0.74);
    }
    for (let i = 0; i < 650; i++) {
      const x = (r() - 0.5) * 17,
        z = (r() - 0.5) * 18,
        w = 0.04 + r() ** 4 * 0.7;
      if (Math.abs(x) < 1.4 || (this.physics && Math.hypot(x, z) < 6)) continue;
      this.add(
        this.rock,
        this.stone,
        r() < 0.32 ? 0x535b37 : 0x736959,
        x,
        height(x, z) + w * 0.1,
        z,
        w,
        w * 0.65,
        w,
        r(),
        r(),
      );
    }
  }
  forest() {
    const r = this.rand;
    undergrowth(this);
    const varieties = [pine(17), pine(23)],
      card = new T.PlaneGeometry(0.52, 1);
    for (let i = 0; i < 415; i++) {
      const x = (r() - 0.5) * 142,
        z = (r() - 0.5) * 142;
      if (Math.abs(x) < 9 || Math.hypot(x, z) < 14) continue;
      const y = height(x, z),
        h = 4 + r() * 12;
      const angle = r() * 6,
        color = r() < 0.5 ? 0x283933 : 0x364332;
      for (let j = 0; j < 3; j++)
        this.add(
          card,
          varieties[i % 2],
          color,
          x,
          y + h * 0.5,
          z,
          h,
          h,
          h,
          0,
          angle + (j * Math.PI) / 3,
        );
      this.add(
        this.brick,
        this.stone,
        0x534435,
        x,
        y + h * 0.29,
        z,
        h * 0.027,
        h * 0.63,
        h * 0.027,
      );

      this.physics?.box(x, y + h * 0.3, z, h * 0.027, h * 0.6, h * 0.027);
    }
    const grass = new T.BufferGeometry(),
      v: number[] = [];
    for (let j = 0; j < 6; j++) {
      const x = r() - 0.5,
        z = r() - 0.5;
      v.push(
        x,
        0,
        z,
        x + 0.095,
        0,
        z + 0.04,
        x * 1.6,
        0.45 + r() * 0.8,
        z * 1.6,
      );
    }
    grass.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    grass.computeVertexNormals();
    for (let i = 0; i < 8150; i++) {
      const radius = i < 5200 ? 25 : 52,
        x = (r() - 0.5) * radius * 2,
        z = (r() - 0.5) * radius * 2;
      if (Math.abs(x) < 1.8 || (this.physics && Math.hypot(x, z) < 7.5))
        continue;
      const h = 0.12 + r() * 0.45;
      this.add(
        grass,
        this.leaf,
        r() < 0.38 ? 0x879052 : 0x48592d,
        x,
        height(x, z) - 0.025,
        z,
        h,
        h,
        h,
        0,
        r() * 6,
      );
    }
    const water = new T.Mesh(
      new T.CircleGeometry(1, 64),
      new T.MeshStandardMaterial({
        color: 0x386575,
        roughness: 0.19,
        metalness: 0.25,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    water.scale.set(7, 13, 1);
    water.position.set(20, -0.53, -6);
    this.scene.add(water);
  }
}
