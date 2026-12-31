import * as T from "three";
import {
  ART_COLORS,
  type CreatureRigInstance,
  addPart,
  makeJoint,
  makePBRMaterial,
  trackGeo,
} from "./CreatureRigUtils";

export function createShadowWalkerRig(): CreatureRigInstance {
  const root = new T.Group();
  root.name = "ShadowWalker";
  const joints: Record<string, T.Object3D> = {};
  const weakPointMeshes: Record<string, T.Object3D> = {};
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const cloakMat = makePBRMaterial(mats, {
    color: ART_COLORS.midnight,
    roughness: 0.88,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  const shadowCloth = makePBRMaterial(mats, {
    color: 0x16141d,
    roughness: 0.82,
  });
  const maskMat = makePBRMaterial(mats, {
    color: ART_COLORS.sacredIvory,
    roughness: 0.45,
    metalness: 0.15,
  });
  const goldMat = makePBRMaterial(mats, {
    color: ART_COLORS.ancientGold,
    roughness: 0.35,
    metalness: 0.65,
  });
  const eyeGlow = makePBRMaterial(mats, {
    color: ART_COLORS.corruptionRed,
    emissive: ART_COLORS.corruptionRed,
    emissiveIntensity: 1.9,
  });
  const daggerMat = makePBRMaterial(mats, {
    color: 0x241d29,
    metalness: 0.72,
    roughness: 0.25,
    emissive: ART_COLORS.darkCrimson,
    emissiveIntensity: 0.5,
  });

  const cyl = trackGeo(geos, new T.CylinderGeometry(0.5, 0.42, 1, 10));
  const box = trackGeo(geos, new T.BoxGeometry(1, 1, 1));
  const cone = trackGeo(geos, new T.ConeGeometry(0.45, 1, 8));

  const hips = makeJoint("Hips", root, joints, 0, 1.0, 0);
  addPart(hips, cyl, shadowCloth, 0, 0, 0, 0, 0, 0, 0.36, 0.24, 0.26);

  const chest = makeJoint("Chest", hips, joints, 0, 0.32, 0);
  addPart(chest, cyl, cloakMat, 0, 0.18, 0, 0, 0, 0, 0.42, 0.48, 0.28);
  addPart(
    chest,
    box,
    goldMat,
    0,
    0.22,
    -0.14,
    0,
    0,
    Math.PI * 0.25,
    0.16,
    0.16,
    0.04,
  );

  // Torn asymmetric cloak panels
  const cloak = makeJoint("Cloak", chest, joints, 0, 0.38, 0.14);
  addPart(cloak, box, cloakMat, 0, -0.58, 0.08, 0.16, 0, 0, 0.54, 1.15, 0.04);
  addPart(
    cloak,
    cone,
    cloakMat,
    -0.22,
    -0.68,
    0.1,
    0.18,
    0,
    -0.14,
    0.24,
    0.9,
    0.06,
  );

  // Hooded head & broken ancient mask
  const head = makeJoint("Head", chest, joints, 0, 0.5, -0.02);
  addPart(head, cone, cloakMat, 0, 0.12, 0.02, -0.15, 0, 0, 0.34, 0.42, 0.38);
  addPart(
    head,
    box,
    maskMat,
    -0.03,
    0.08,
    -0.13,
    0.05,
    0,
    -0.08,
    0.17,
    0.22,
    0.06,
  );
  addPart(
    head,
    box,
    goldMat,
    0.03,
    0.12,
    -0.13,
    0.05,
    0,
    0.12,
    0.06,
    0.12,
    0.05,
  );
  for (const s of [-1, 1]) {
    addPart(
      head,
      box,
      eyeGlow,
      s * 0.05,
      0.1,
      -0.165,
      0,
      0,
      0,
      0.045,
      0.018,
      0.02,
    );
  }
  const backMark = addPart(
    chest,
    box,
    eyeGlow,
    0,
    0.2,
    0.15,
    0,
    0,
    0,
    0.12,
    0.18,
    0.04,
  );
  weakPointMeshes.back_exposure = backMark;

  // Agile arms + dual thin curved daggers
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const arm = makeJoint(`${label}Arm`, chest, joints, s * 0.25, 0.36, 0);
    addPart(arm, cyl, shadowCloth, 0, -0.18, 0, 0, 0, 0, 0.12, 0.34, 0.12);
    const forearm = makeJoint(`${label}Forearm`, arm, joints, 0, -0.35, 0);
    addPart(
      forearm,
      cyl,
      cloakMat,
      0,
      -0.16,
      -0.04,
      0.28,
      0,
      0,
      0.1,
      0.32,
      0.1,
    );
    const dagger = makeJoint(`${label}Dagger`, forearm, joints, 0, -0.31, -0.1);
    addPart(
      dagger,
      cone,
      daggerMat,
      0,
      -0.02,
      -0.26,
      -Math.PI * 0.5,
      0,
      0,
      0.055,
      0.54,
      0.022,
    );
    addPart(dagger, box, goldMat, 0, -0.02, -0.02, 0, 0, 0, 0.08, 0.03, 0.03);
  }

  // Agile legs
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const leg = makeJoint(`${label}Leg`, hips, joints, s * 0.12, -0.08, 0);
    addPart(leg, cyl, shadowCloth, 0, -0.24, 0, 0, 0, 0, 0.15, 0.48, 0.16);
    const shin = makeJoint(`${label}Shin`, leg, joints, 0, -0.46, 0);
    addPart(shin, cyl, cloakMat, 0, -0.22, 0, 0, 0, 0, 0.12, 0.44, 0.12);
    addPart(shin, box, shadowCloth, 0, -0.44, -0.05, 0, 0, 0, 0.11, 0.08, 0.22);
  }

  return {
    root,
    joints,
    weakPointMeshes,
    disposableGeometries: geos,
    disposableMaterials: mats,
  };
}
