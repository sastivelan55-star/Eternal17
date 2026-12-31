import * as T from "three";
import type { NpcProfile } from "./NpcTypes";

export interface NpcRig {
  root: T.Group;
  headPivot: T.Group;
  leftArm: T.Group;
  rightArm: T.Group;
  leftLeg: T.Group;
  rightLeg: T.Group;
  torso: T.Mesh;
}

export function buildNpcRig(profile: NpcProfile): NpcRig {
  const root = new T.Group();
  root.name = profile.id;

  const skinMat = new T.MeshStandardMaterial({ color: 0xdab89d, roughness: 0.78 });
  const tunicMat = new T.MeshStandardMaterial({ color: profile.tunicColor, roughness: 0.76 });
  const accentMat = new T.MeshStandardMaterial({ color: profile.accentColor, roughness: 0.55 });
  const hairMat = new T.MeshStandardMaterial({ color: profile.hairColor, roughness: 0.85 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x26211e, roughness: 0.85 });

  // Legs
  const legGeo = new T.CapsuleGeometry(0.085, 0.56, 4, 6);
  const leftLeg = new T.Group();
  leftLeg.position.set(-0.11, 0.72, 0);
  const lLegMesh = new T.Mesh(legGeo, darkMat);
  lLegMesh.position.y = -0.34;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);

  const rightLeg = new T.Group();
  rightLeg.position.set(0.11, 0.72, 0);
  const rLegMesh = new T.Mesh(legGeo, darkMat);
  rLegMesh.position.y = -0.34;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);

  // Torso
  const torso = new T.Mesh(new T.CylinderGeometry(0.21, 0.17, 0.62, 8), tunicMat);
  torso.position.y = 1.05;
  torso.castShadow = true;

  // Arms
  const armGeo = new T.CapsuleGeometry(0.068, 0.44, 4, 6);
  const leftArm = new T.Group();
  leftArm.position.set(-0.27, 1.32, 0);
  const lArmMesh = new T.Mesh(armGeo, tunicMat);
  lArmMesh.position.y = -0.24;
  leftArm.add(lArmMesh);

  const rightArm = new T.Group();
  rightArm.position.set(0.27, 1.32, 0);
  const rArmMesh = new T.Mesh(armGeo, tunicMat);
  rArmMesh.position.y = -0.24;
  rightArm.add(rArmMesh);

  // Head + Hair
  const headPivot = new T.Group();
  headPivot.position.set(0, 1.42, 0);
  const headMesh = new T.Mesh(new T.SphereGeometry(0.145, 10, 8), skinMat);
  headMesh.position.y = 0.13;
  headMesh.castShadow = true;
  const hairMesh = new T.Mesh(new T.SphereGeometry(0.155, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairMesh.position.y = 0.145;
  headPivot.add(headMesh, hairMesh);

  // Distinct Accessories
  if (profile.accessory === "scarf") {
    const scarf = new T.Mesh(new T.TorusGeometry(0.16, 0.04, 6, 12), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.37;
    root.add(scarf);
    // Protected gold bracelet on Lyra's wrist
    const bracelet = new T.Mesh(new T.TorusGeometry(0.075, 0.018, 6, 10), new T.MeshStandardMaterial({ color: 0xe3b963, emissive: 0x3b2c0a, metalness: 0.7, roughness: 0.3 }));
    bracelet.rotation.x = Math.PI / 2;
    bracelet.position.set(0, -0.42, 0);
    rightArm.add(bracelet);
  } else if (profile.accessory === "hammer") {
    const handle = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.52, 6), darkMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, -0.46, 0.16);
    const head = new T.Mesh(new T.BoxGeometry(0.14, 0.12, 0.2), accentMat);
    head.position.set(0, -0.46, 0.4);
    rightArm.add(handle, head);
  } else if (profile.accessory === "pack") {
    const pack = new T.Mesh(new T.BoxGeometry(0.32, 0.38, 0.18), accentMat);
    pack.position.set(0, 1.08, -0.22);
    root.add(pack);
  } else if (profile.accessory === "staff") {
    const staff = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 1.65, 6), accentMat);
    staff.position.set(0, -0.1, 0.18);
    rightArm.add(staff);
  } else if (profile.accessory === "spear") {
    const shaft = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1.9, 6), darkMat);
    shaft.position.set(0, 0.05, 0.18);
    const tip = new T.Mesh(new T.ConeGeometry(0.05, 0.2, 5), accentMat);
    tip.position.set(0, 1.05, 0.18);
    rightArm.add(shaft, tip);
  } else if (profile.accessory === "hat") {
    const brim = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.03, 10), accentMat);
    brim.position.y = 0.24;
    const crown = new T.Mesh(new T.CylinderGeometry(0.14, 0.16, 0.12, 8), accentMat);
    crown.position.y = 0.31;
    headPivot.add(brim, crown);
  }

  root.add(leftLeg, rightLeg, torso, leftArm, rightArm, headPivot);
  root.scale.setScalar(profile.heightScale);

  return { root, headPivot, leftArm, rightArm, leftLeg, rightLeg, torso };
}
