import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { release } from "../engine/AssetManager";
export class EchoBlade {
  weapon = new T.Group();
  sheath = new T.Group();
  drawn = false;
  constructor(
    readonly right: T.Object3D,
    readonly back: T.Object3D,
    readonly left: T.Object3D,
  ) {
    const gold = new T.MeshStandardMaterial({
      color: 0xd2a353,
      metalness: 0.58,
      roughness: 0.35,
    });
    const leather = new T.MeshStandardMaterial({
      color: 0x382422,
      roughness: 0.7,
    });
    const metal = new T.MeshStandardMaterial({
      color: 0x9fbac5,
      roughness: 0.37,
      metalness: 0.54,
    });
    const gem = new T.MeshStandardMaterial({
      color: 0x64c9db,
      emissive: 0x16669a,
    });
    const add = (
      target: T.Group,
      g: T.BufferGeometry,
      m: T.Material,
      x: number,
      y: number,
      z = 0,
      rz = 0,
    ) => {
      const mesh = new T.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.rotation.z = rz;
      mesh.castShadow = true;
      target.add(mesh);
    };
    const tube = (r: number, h: number) => new T.CylinderGeometry(r, r, h, 10);
    const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
    add(this.weapon, tube(0.019, 0.205), leather, 0, 0.012);
    for (let i = 0; i < 8; i++)
      add(this.weapon, tube(0.021, 0.006), gold, 0, -0.074 + i * 0.025);
    add(this.weapon, new T.OctahedronGeometry(0.044), gold, 0, 0.139);
    add(this.weapon, new T.OctahedronGeometry(0.023), gem, 0, 0.14, 0.028);
    for (const s of [-1, 1])
      add(
        this.weapon,
        box(0.139, 0.027, 0.039),
        gold,
        s * 0.066,
        -0.11,
        0,
        -s * 0.22,
      );
    add(this.weapon, new T.OctahedronGeometry(0.055), gold, 0, -0.107);
    add(this.weapon, new T.OctahedronGeometry(0.032), gem, 0, -0.107, 0.04);
    add(
      this.weapon,
      new T.CylinderGeometry(0.046, 0.024, 0.74, 4).scale(1, 1, 0.34),
      metal,
      0,
      -0.49,
    );
    add(
      this.weapon,
      new T.CylinderGeometry(0.024, 0.001, 0.075, 4).scale(1, 1, 0.34),
      metal,
      0,
      -0.897,
    );
    add(this.weapon, box(0.006, 0.642, 0.028), gold, 0, -0.46);
    for (let i = 0; i < 5; i++)
      add(
        this.weapon,
        box(0.013, 0.013, 0.034),
        gem,
        0,
        -0.18 - i * 0.046,
        0,
        0.785,
      );
    add(this.sheath, box(0.076, 0.77, 0.047), leather, 0, -0.56);
    for (const y of [-0.186, -0.209, -0.364, -0.847, -0.924])
      add(this.sheath, box(0.081, 0.016, 0.054), gold, 0, y);
    add(this.sheath, new T.OctahedronGeometry(0.042), gold, 0, -0.94);
    for (const obj of [this.weapon, this.sheath]) {
      const parts = new Map<T.Material, T.BufferGeometry[]>();
      for (const child of obj.children as T.Mesh<
        T.BufferGeometry,
        T.Material
      >[]) {
        child.updateMatrix();
        const g = child.geometry.index
          ? child.geometry.toNonIndexed()
          : child.geometry;
        g.applyMatrix4(child.matrix);
        if (!parts.has(child.material)) parts.set(child.material, []);
        parts.get(child.material)!.push(g);
      }
      obj.clear();
      for (const [mat, geos] of parts)
        add(obj, mergeGeometries(geos), mat, 0, 0);
    }
    back.add(this.sheath);
    this.attach("back");
  }
  attach(slot: "back" | "right" | "left") {
    this.drawn = slot !== "back";
    this[slot].add(this.weapon);
    this.weapon.rotation.set(this.drawn ? 1.42 : 0, 0, 0);
  }
  visible(value: boolean) {
    this.weapon.visible = this.sheath.visible = value;
  }
  dispose() {
    this.weapon.removeFromParent();
    this.sheath.removeFromParent();
    release(this.weapon);
    release(this.sheath);
  }
}
