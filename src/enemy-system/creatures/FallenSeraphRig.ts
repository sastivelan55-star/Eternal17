import * as T from "three";
import {
  ART_COLORS,
  type CreatureRigInstance,
  addPart,
  makeJoint,
  makePBRMaterial,
  trackGeo,
} from "./CreatureRigUtils";

export function createFallenSeraphRig(): CreatureRigInstance {
  const root = new T.Group();
  root.name = "FallenSeraph";
  const joints: Record<string, T.Object3D> = {};
  const weakPointMeshes: Record<string, T.Object3D> = {};
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const ivoryMat = makePBRMaterial(mats, {
    color: ART_COLORS.sacredIvory,
    roughness: 0.48,
    metalness: 0.22,
  });
  const goldMat = makePBRMaterial(mats, {
    color: ART_COLORS.ancientGold,
    roughness: 0.3,
    metalness: 0.72,
  });
  const wingMetal = makePBRMaterial(mats, {
    color: 0x3b3d46,
    roughness: 0.38,
    metalness: 0.68,
  });
  const crimsonVein = makePBRMaterial(mats, {
    color: ART_COLORS.corruptionRed,
    emissive: ART_COLORS.corruptionRed,
    emissiveIntensity: 1.5,
  });
  const divineCrystal = makePBRMaterial(mats, {
    color: ART_COLORS.divineBlue,
    emissive: ART_COLORS.divineBlue,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });

  const cyl = trackGeo(geos, new T.CylinderGeometry(0.5, 0.4, 1, 10));
  const box = trackGeo(geos, new T.BoxGeometry(1, 1, 1));
  const cone = trackGeo(geos, new T.ConeGeometry(0.4, 1, 6));
  const oct = trackGeo(geos, new T.OctahedronGeometry(0.5, 0));

  const pelvis = makeJoint("Pelvis", root, joints, 0, 1.18, 0);
  addPart(pelvis, cyl, ivoryMat, 0, 0, 0, 0, 0, 0, 0.42, 0.28, 0.3);
  addPart(pelvis, box, goldMat, 0, -0.14, -0.14, 0.15, 0, 0, 0.32, 0.45, 0.06);

  const chest = makeJoint("Chest", pelvis, joints, 0, 0.36, 0);
  addPart(chest, box, ivoryMat, 0, 0.22, 0, 0, 0, 0, 0.56, 0.52, 0.34);
  addPart(
    chest,
    box,
    goldMat,
    0,
    0.25,
    -0.18,
    0,
    0,
    Math.PI * 0.25,
    0.22,
    0.22,
    0.05,
  );
  addPart(chest, box, crimsonVein, 0, 0.24, 0.18, 0, 0, 0, 0.1, 0.36, 0.04);

  // Head & fractured celestial halo
  const head = makeJoint("Head", chest, joints, 0, 0.62, 0);
  addPart(head, cyl, ivoryMat, 0, 0.12, 0, 0, 0, 0, 0.24, 0.28, 0.26);
  addPart(head, box, goldMat, 0, 0.22, -0.08, -0.15, 0, 0, 0.28, 0.14, 0.2);
  addPart(head, box, crimsonVein, 0, 0.11, -0.14, 0, 0, 0, 0.16, 0.03, 0.03);
  // Floating halo fragments
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    addPart(
      head,
      box,
      i === 2 ? crimsonVein : goldMat,
      Math.sin(a) * 0.44,
      0.32 + Math.cos(a) * 0.16,
      0.12,
      0,
      0,
      -a,
      0.12,
      0.04,
      0.04,
    );
  }

  // Multi-jointed broken metallic wings + destructible wing crystals
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const wingRoot = makeJoint(
      `${label}WingRoot`,
      chest,
      joints,
      s * 0.24,
      0.38,
      0.18,
    );
    addPart(
      wingRoot,
      box,
      wingMetal,
      s * 0.48,
      0.14,
      0.04,
      0,
      0,
      s * 0.24,
      0.95,
      0.1,
      0.12,
    );

    // Destructible Wing Crystal
    const crystal = addPart(
      wingRoot,
      oct,
      divineCrystal,
      s * 0.56,
      0.24,
      0.1,
      0,
      0,
      s * 0.35,
      0.28,
      0.48,
      0.24,
    );
    weakPointMeshes[`${label.toLowerCase()}_wing_crystal`] = crystal;

    const wingMid = makeJoint(
      `${label}WingMid`,
      wingRoot,
      joints,
      s * 0.92,
      0.26,
      0.06,
    );
    addPart(
      wingMid,
      box,
      goldMat,
      s * 0.44,
      0.05,
      0,
      0,
      0,
      s * 0.12,
      0.92,
      0.08,
      0.09,
    );

    // Metallic feather blades
    for (let f = 0; f < 5; f++) {
      addPart(
        wingMid,
        cone,
        f % 2 === 0 ? ivoryMat : wingMetal,
        s * (0.1 + f * 0.2),
        -0.38,
        0.05,
        0.1,
        0,
        s * (0.28 + f * 0.08),
        0.11,
        0.85 - f * 0.08,
        0.03,
      );
    }
  }

  // Arms & Long Celestial Spear/Halberd
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const arm = makeJoint(`${label}Arm`, chest, joints, s * 0.34, 0.4, 0);
    addPart(arm, cyl, ivoryMat, 0, -0.2, 0, 0, 0, 0, 0.14, 0.4, 0.14);
    addPart(
      arm,
      box,
      goldMat,
      s * 0.04,
      0.02,
      0,
      0,
      0,
      -s * 0.25,
      0.22,
      0.14,
      0.22,
    );
    const forearm = makeJoint(`${label}Forearm`, arm, joints, 0, -0.4, 0);
    addPart(forearm, cyl, goldMat, 0, -0.18, 0, 0, 0, 0, 0.12, 0.36, 0.12);

    if (s > 0) {
      const spear = makeJoint("Spear", forearm, joints, 0, -0.35, -0.08);
      addPart(
        spear,
        cyl,
        goldMat,
        0,
        0,
        -0.45,
        Math.PI * 0.5,
        0,
        0,
        0.045,
        2.75,
        0.045,
      );
      addPart(
        spear,
        cone,
        ivoryMat,
        0,
        0,
        -2.02,
        -Math.PI * 0.5,
        0,
        0,
        0.13,
        0.58,
        0.04,
      );
      addPart(spear, oct, crimsonVein, 0, 0, -1.68, 0, 0, 0, 0.1, 0.1, 0.12);
    }
  }

  // Legs
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const leg = makeJoint(`${label}Leg`, pelvis, joints, s * 0.15, -0.1, 0);
    addPart(leg, cyl, ivoryMat, 0, -0.28, 0, 0, 0, 0, 0.16, 0.55, 0.16);
    const shin = makeJoint(`${label}Shin`, leg, joints, 0, -0.54, 0);
    addPart(shin, cyl, goldMat, 0, -0.26, 0, 0, 0, 0, 0.13, 0.52, 0.14);
  }

  return {
    root,
    joints,
    weakPointMeshes,
    disposableGeometries: geos,
    disposableMaterials: mats,
  };
}
