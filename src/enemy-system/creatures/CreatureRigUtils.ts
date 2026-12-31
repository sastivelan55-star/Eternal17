import * as T from "three";

export interface CreatureRigInstance {
  root: T.Group;
  joints: Record<string, T.Object3D>;
  armourMeshes?: Record<string, T.Object3D>;
  weakPointMeshes?: Record<string, T.Object3D>;
  segmentObjects?: T.Object3D[];
  disposableGeometries: T.BufferGeometry[];
  disposableMaterials: T.Material[];
}

export const ART_COLORS = {
  obsidian: 0x090a0d,
  midnight: 0x101722,
  ancientGold: 0xc9a56a,
  sacredIvory: 0xe8e1d2,
  weatheredStone: 0x686761,
  divineBlue: 0x68b7d9,
  corruptionRed: 0xa52b32,
  darkCrimson: 0x4d101a,
  forestGreen: 0x263b32,
  venomGreen: 0x3b8c4e,
  darkFur: 0x1e1c21,
  bonePlate: 0x9b9282,
} as const;

export function makePBRMaterial(
  pool: T.Material[],
  opts: T.MeshStandardMaterialParameters,
): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial(opts);
  pool.push(mat);
  return mat;
}

export function trackGeo<G extends T.BufferGeometry>(
  pool: T.BufferGeometry[],
  geo: G,
): G {
  pool.push(geo);
  return geo;
}

export function addPart(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): T.Mesh {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function makeJoint(
  name: string,
  parent: T.Object3D,
  joints: Record<string, T.Object3D>,
  x = 0,
  y = 0,
  z = 0,
): T.Group {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  joints[name] = g;
  return g;
}

export function disposeCreatureRig(rig: CreatureRigInstance): void {
  rig.root.removeFromParent();
  for (const g of rig.disposableGeometries) g.dispose();
  for (const m of rig.disposableMaterials) m.dispose();
  rig.root.clear();
}
