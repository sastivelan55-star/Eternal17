import * as T from "three";
import type { Socket, WeaponId, XYZ } from "../types/index";
import { weapon } from "../config/registry";
export const mounts: Record<Socket, [string, XYZ, XYZ]> = {
  right: ["RightHand", [0, -0.08, -0.039], [0, 0, 0]],
  left: ["LeftHand", [0, -0.08, -0.039], [0, 0, 0]],
  back: ["Mantle", [0.22, 0.1, 0.1], [Math.PI, 0, -0.56]],
  heavyBack: ["Mantle", [0.23, 0.16, 0.215], [Math.PI, 0, -0.47]],
  spearBack: ["Mantle", [-0.14, -0.52, 0.14], [0, 0, -0.29]],
  leftHip: ["Hips", [-0.21, 0.045, 0.03], [2.52, 0, 0]],
  rightHip: ["Hips", [0.21, 0.045, 0.03], [2.52, 0, 0]],
};
export function mapSockets(rig: T.Object3D) {
  const map = new Map<Socket, T.Group>();
  for (const name of Object.keys(mounts) as Socket[]) {
    const [bone, p, r] = mounts[name],
      node = rig.getObjectByName(bone);
    if (!node) throw Error("Missing socket bone " + bone);
    const anchor = new T.Group();
    anchor.position.set(...p);
    anchor.rotation.set(...r);
    anchor.name = "mount_" + name;
    node.add(anchor);
    map.set(name, anchor);
  }
  return map;
}
export class Loadout {
  active: T.Object3D[] = [];
  readonly sockets: Map<Socket, T.Group>;
  readonly models: Map<WeaponId, T.Object3D[]>;
  constructor(
    sockets: Map<Socket, T.Group>,
    models: Map<WeaponId, T.Object3D[]>,
  ) {
    this.sockets = sockets;
    this.models = models;
  }
  attach(id: WeaponId, drawn: boolean) {
    if (id === "divine_blade") return false;
    const next = this.models.get(id),
      slots = weapon(id).sockets;
    if (
      !next ||
      next.length !== slots.length ||
      slots.some((s) => !this.sockets.has(drawn ? s.hand : s.stored))
    )
      return false;
    this.clear();
    this.active = next;
    slots.forEach((s, i) => {
      const n = next[i];
      this.sockets.get(drawn ? s.hand : s.stored)!.add(n);
      n.position.set(...s.grip);
      n.rotation.set(0, 0, 0);
      n.scale.setScalar(1);
    });
    return true;
  }
  clear() {
    for (const n of this.active) n.removeFromParent();
    this.active = [];
  }
  dispose() {
    this.clear();
    this.sockets.forEach((n) => n.removeFromParent());
    this.sockets.clear();
  }
}
