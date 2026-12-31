import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { createJack } from "./JackRig";
import { clips } from "../animation/Clips";
import { release } from "../engine/AssetManager";
export const aliases: Record<string, string> = {
  Hips: "Hips",
  Chest: "Chest",
  Head: "Head",
  LeftHand: "LeftHand",
  RightHand: "RightHand",
  LeftShoulder: "LeftShoulder",
  RightForearm: "RightForearm",
};
export function mapBones(root: T.Object3D, names = aliases) {
  const result: Record<string, T.Object3D> = {};
  for (const [slot, name] of Object.entries(names)) {
    const b = root.getObjectByName(name);
    if (!b) throw Error("Missing rig node " + name);
    result[slot] = b;
  }
  return result;
}
export function modelData(asset?: GLTF) {
  if (asset)
    try {
      mapBones(asset.scene);
      if (
        !["Idle", "Walk", "Jog", "Turn", "Look", "Fall"].every((n) =>
          asset.animations.some((c) => c.name === n),
        )
      )
        throw Error("Incomplete actions");
      return {
        model: clone(asset.scene),
        actions: asset.animations,
        cached: true,
      };
    } catch (e) {
      console.warn("Incompatible Jack rig. Using embedded model.", e);
    }
  return { model: createJack(), actions: clips(), cached: false };
}
export class PlayerModel {
  root = new T.Group();
  rig: T.Object3D;
  actions: T.AnimationClip[];
  cached: boolean;
  sockets: Record<string, T.Group> = {};
  constructor(asset?: GLTF) {
    const data = modelData(asset);
    this.rig = data.model;
    this.actions = data.actions;
    this.cached = data.cached;
    this.root.add(this.rig);
    this.rig.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        if (m instanceof T.SkinnedMesh)
          m.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.5);
      }
    });
    const bones = mapBones(this.rig);
    const socket = (key: string, bone: string, x = 0, y = 0, z = 0) => {
      const obj = (this.sockets[key] = new T.Group());
      obj.name = key;
      obj.position.set(x, y, z);
      bones[bone].add(obj);
      return obj;
    };
    socket("right", "RightHand", 0, -0.08, -0.039);
    socket("left", "LeftHand", 0, -0.08, -0.039);
    socket("headgear", "Head", 0, 0.18);
    socket("pauldron", "LeftShoulder");
    socket("effects", "RightForearm");
    socket("cape", "Chest", 0, 0.17, 0.12);
    const back = socket("back", "Chest", 0.269, 0.285, 0.172);
    back.rotation.set(-0.237, 0, -0.57);
    const mantle = this.rig.getObjectByName("Mantle");
    if (mantle) {
      mantle.add(back);
      back.position.set(0.263, 0.11, 0.074);
    }
    const sheath = (this.sockets.sheath = new T.Group());
    back.add(sheath);
  }
  dispose() {
    this.root.removeFromParent();
    this.rig.removeFromParent();
    release(this.root);
    if (!this.cached) release(this.rig);
    else
      this.rig.traverse((n) => {
        if (n instanceof T.SkinnedMesh) n.skeleton.dispose();
      });
  }
}
