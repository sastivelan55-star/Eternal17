import * as T from "three";
import {
  ART_COLORS,
  type CreatureRigInstance,
  addPart,
  makeJoint,
  makePBRMaterial,
  trackGeo,
} from "./CreatureRigUtils";

export function createForgottenReflectionRig(): CreatureRigInstance {
  const root = new T.Group();
  root.name = "ForgottenReflection";
  const joints: Record<string, T.Object3D> = {};
  const weakPointMeshes: Record<string, T.Object3D> = {};
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const obsidianMat = makePBRMaterial(mats, {
    color: ART_COLORS.obsidian,
    roughness: 0.62,
    metalness: 0.35,
  });
  const crackedArmour = makePBRMaterial(mats, {
    color: 0x24262f,
    roughness: 0.52,
    metalness: 0.48,
  });
  const capeMat = makePBRMaterial(mats, {
    color: ART_COLORS.darkCrimson,
    roughness: 0.85,
    side: T.DoubleSide,
  });
  const maskMat = makePBRMaterial(mats, {
    color: 0x8b8680,
    roughness: 0.5,
    metalness: 0.2,
  });
  const crimsonGlow = makePBRMaterial(mats, {
    color: ART_COLORS.corruptionRed,
    emissive: ART_COLORS.corruptionRed,
    emissiveIntensity: 1.9,
  });
  const goldMat = makePBRMaterial(mats, {
    color: ART_COLORS.ancientGold,
    roughness: 0.38,
    metalness: 0.6,
  });

  const cyl = trackGeo(geos, new T.CylinderGeometry(0.5, 0.44, 1, 10));
  const box = trackGeo(geos, new T.BoxGeometry(1, 1, 1));
  const cone = trackGeo(geos, new T.ConeGeometry(0.42, 1, 6));
  const oct = trackGeo(geos, new T.OctahedronGeometry(0.5, 0));

  // Humanoid proportions mirroring Jack (~1.82 m)
  const hips = makeJoint("Hips", root, joints, 0, 0.94, 0);
  addPart(hips, cyl, obsidianMat, 0, 0, 0, 0, 0, 0, 0.34, 0.26, 0.24);
  addPart(hips, box, goldMat, 0, 0.04, -0.13, 0, 0, 0, 0.14, 0.08, 0.03);

  const chest = makeJoint("Chest", hips, joints, 0, 0.32, 0);
  addPart(chest, box, crackedArmour, 0, 0.18, 0, 0, 0, 0, 0.42, 0.42, 0.26);
  // Corrupted divine cracks across chest
  addPart(
    chest,
    box,
    crimsonGlow,
    -0.04,
    0.2,
    -0.135,
    0,
    0,
    0.4,
    0.24,
    0.025,
    0.02,
  );
  addPart(
    chest,
    box,
    crimsonGlow,
    0.05,
    0.16,
    -0.135,
    0,
    0,
    -0.5,
    0.18,
    0.025,
    0.02,
  );

  // Broken half-cape (mirroring Jack's left-swept mantle)
  const mantle = makeJoint("Mantle", chest, joints, -0.04, 0.36, 0.14);
  addPart(
    mantle,
    box,
    capeMat,
    -0.06,
    -0.45,
    0.08,
    0.14,
    0,
    -0.08,
    0.48,
    0.92,
    0.03,
  );
  addPart(
    mantle,
    box,
    goldMat,
    -0.06,
    -0.32,
    0.1,
    0.14,
    0,
    0.785,
    0.14,
    0.14,
    0.02,
  );

  // Head & fragmented face covering
  const head = makeJoint("Head", chest, joints, 0, 0.46, -0.01);
  addPart(head, cyl, obsidianMat, 0, 0.11, 0, 0, 0, 0, 0.2, 0.24, 0.22);
  addPart(head, box, maskMat, 0.03, 0.1, -0.11, 0.04, 0, 0.1, 0.15, 0.2, 0.05);
  addPart(
    head,
    box,
    crimsonGlow,
    -0.04,
    0.12,
    -0.115,
    0,
    0,
    0,
    0.055,
    0.022,
    0.02,
  );

  const wp = addPart(
    chest,
    oct,
    crimsonGlow,
    0,
    0.2,
    -0.14,
    0,
    0,
    0,
    0.12,
    0.16,
    0.08,
  );
  weakPointMeshes.pattern_break = wp;

  // Arms & Corrupted Dark Echo Blade
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const arm = makeJoint(`${label}Arm`, chest, joints, s * 0.24, 0.34, 0);
    addPart(arm, cyl, obsidianMat, 0, -0.16, 0, 0, 0, 0, 0.12, 0.3, 0.12);
    if (s < 0) {
      addPart(
        arm,
        box,
        crackedArmour,
        -0.03,
        0.02,
        0,
        0,
        0,
        0.25,
        0.18,
        0.14,
        0.2,
      );
    }
    const forearm = makeJoint(`${label}Forearm`, arm, joints, 0, -0.32, 0);
    addPart(forearm, cyl, crackedArmour, 0, -0.15, 0, 0, 0, 0, 0.1, 0.28, 0.1);

    if (s > 0) {
      const sword = makeJoint("DarkBlade", forearm, joints, 0, -0.28, -0.04);
      addPart(
        sword,
        cyl,
        goldMat,
        0,
        0,
        -0.05,
        Math.PI * 0.5,
        0,
        0,
        0.035,
        0.24,
        0.035,
      );
      addPart(sword, box, goldMat, 0, 0, -0.16, 0, 0, 0, 0.24, 0.03, 0.04);
      addPart(sword, box, obsidianMat, 0, 0, -0.62, 0, 0, 0, 0.07, 0.022, 0.86);
      addPart(
        sword,
        cone,
        obsidianMat,
        0,
        0,
        -1.1,
        -Math.PI * 0.5,
        0,
        0,
        0.07,
        0.16,
        0.022,
      );
      addPart(
        sword,
        box,
        crimsonGlow,
        0,
        0,
        -0.56,
        0,
        0,
        0,
        0.018,
        0.026,
        0.68,
      );
    }
  }

  // Legs
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const leg = makeJoint(`${label}Leg`, hips, joints, s * 0.11, -0.08, 0);
    addPart(leg, cyl, obsidianMat, 0, -0.23, 0, 0, 0, 0, 0.15, 0.45, 0.16);
    const shin = makeJoint(`${label}Shin`, leg, joints, 0, -0.44, 0);
    addPart(shin, cyl, crackedArmour, 0, -0.21, 0, 0, 0, 0, 0.12, 0.42, 0.12);
    addPart(shin, box, obsidianMat, 0, -0.42, -0.05, 0, 0, 0, 0.12, 0.08, 0.24);
  }

  return {
    root,
    joints,
    weakPointMeshes,
    disposableGeometries: geos,
    disposableMaterials: mats,
  };
}
