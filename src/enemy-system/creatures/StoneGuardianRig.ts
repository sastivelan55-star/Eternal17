import * as T from "three";
import {
  ART_COLORS,
  type CreatureRigInstance,
  addPart,
  makeJoint,
  makePBRMaterial,
  trackGeo,
} from "./CreatureRigUtils";

export function createStoneGuardianRig(): CreatureRigInstance {
  const root = new T.Group();
  root.name = "StoneGuardian";
  const joints: Record<string, T.Object3D> = {};
  const armourMeshes: Record<string, T.Object3D> = {};
  const weakPointMeshes: Record<string, T.Object3D> = {};
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const stoneMat = makePBRMaterial(mats, {
    color: ART_COLORS.weatheredStone,
    roughness: 0.92,
    metalness: 0.08,
  });
  const armourMat = makePBRMaterial(mats, {
    color: 0x4d4c48,
    roughness: 0.85,
    metalness: 0.22,
  });
  const goldMat = makePBRMaterial(mats, {
    color: ART_COLORS.ancientGold,
    roughness: 0.36,
    metalness: 0.62,
  });
  const coreMat = makePBRMaterial(mats, {
    color: ART_COLORS.corruptionRed,
    emissive: ART_COLORS.corruptionRed,
    emissiveIntensity: 2.0,
    roughness: 0.25,
  });

  const box = trackGeo(geos, new T.BoxGeometry(1, 1, 1));
  const cyl = trackGeo(geos, new T.CylinderGeometry(0.5, 0.45, 1, 10));
  const oct = trackGeo(geos, new T.OctahedronGeometry(0.5, 0));

  // ~3.8m tall monolithic giant
  const pelvis = makeJoint("Pelvis", root, joints, 0, 1.55, 0);
  addPart(pelvis, box, stoneMat, 0, 0, 0, 0, 0, 0, 1.28, 0.48, 0.82);

  const torso = makeJoint("Torso", pelvis, joints, 0, 0.45, 0);
  addPart(torso, box, stoneMat, 0, 0.68, 0, 0, 0, 0, 1.65, 1.22, 1.02);
  // Gold ancient inlays on torso
  addPart(torso, box, goldMat, 0, 0.92, -0.53, 0, 0, 0, 0.85, 0.08, 0.04);

  // Glowing corrupted divine core (hidden behind chest plate until broken!)
  const core = addPart(
    torso,
    oct,
    coreMat,
    0,
    0.66,
    -0.45,
    0,
    0,
    0,
    0.56,
    0.7,
    0.45,
  );
  weakPointMeshes.divine_core = core;

  // Destructible chest armour plate
  const chestArmour = new T.Group();
  chestArmour.name = "Armour_chest";
  addPart(
    chestArmour,
    box,
    armourMat,
    0,
    0.68,
    -0.56,
    0,
    0,
    0,
    1.38,
    1.02,
    0.2,
  );
  addPart(
    chestArmour,
    box,
    goldMat,
    0,
    0.68,
    -0.68,
    0,
    0,
    Math.PI * 0.25,
    0.36,
    0.36,
    0.06,
  );
  torso.add(chestArmour);
  armourMeshes.chest = chestArmour;

  // Head
  const head = makeJoint("Head", torso, joints, 0, 1.48, -0.08);
  addPart(head, box, stoneMat, 0, 0.16, 0, 0, 0, 0, 0.54, 0.52, 0.54);
  addPart(head, box, goldMat, 0, 0.32, -0.22, 0, 0, 0, 0.58, 0.12, 0.16);
  for (const s of [-1, 1]) {
    addPart(
      head,
      oct,
      coreMat,
      s * 0.13,
      0.18,
      -0.28,
      0,
      0,
      0,
      0.09,
      0.06,
      0.05,
    );
  }

  // Shoulders & Arms + Destructible Pauldrons + Heavy Stone Warhammer
  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const shoulder = makeJoint(
      `${label}Shoulder`,
      torso,
      joints,
      s * 1.06,
      1.12,
      0,
    );
    addPart(shoulder, cyl, stoneMat, 0, -0.42, 0, 0, 0, 0, 0.44, 0.85, 0.44);

    const pauldron = new T.Group();
    pauldron.name = `Armour_${label.toLowerCase()}_shoulder`;
    addPart(
      pauldron,
      box,
      armourMat,
      s * 0.12,
      0.14,
      0,
      0,
      0,
      -s * 0.2,
      0.72,
      0.62,
      0.76,
    );
    addPart(
      pauldron,
      box,
      goldMat,
      s * 0.22,
      0.44,
      0,
      0,
      0,
      -s * 0.2,
      0.56,
      0.08,
      0.66,
    );
    shoulder.add(pauldron);
    armourMeshes[`${label.toLowerCase()}_shoulder`] = pauldron;

    const forearm = makeJoint(`${label}Forearm`, shoulder, joints, 0, -0.84, 0);
    addPart(forearm, box, stoneMat, 0, -0.44, -0.06, 0, 0, 0, 0.48, 0.86, 0.5);

    if (s > 0) {
      // Heavy Stone Warhammer
      const hammer = makeJoint("Weapon", forearm, joints, 0, -0.82, -0.2);
      addPart(
        hammer,
        cyl,
        stoneMat,
        0,
        -0.1,
        -0.85,
        Math.PI * 0.5,
        0,
        0,
        0.16,
        2.5,
        0.16,
      );
      addPart(
        hammer,
        box,
        armourMat,
        0,
        -0.1,
        -1.95,
        0,
        0,
        0,
        0.74,
        0.82,
        0.92,
      );
      addPart(hammer, box, goldMat, 0, -0.1, -1.95, 0, 0, 0, 0.78, 0.12, 0.96);
      addPart(hammer, oct, coreMat, 0, -0.1, -2.42, 0, 0, 0, 0.28, 0.28, 0.12);
    } else {
      // Left monolithic shield forearm slab
      addPart(
        forearm,
        box,
        armourMat,
        -0.28,
        -0.4,
        -0.18,
        0,
        0.25,
        0,
        0.22,
        1.15,
        0.78,
      );
      addPart(
        forearm,
        box,
        goldMat,
        -0.38,
        -0.4,
        -0.18,
        0,
        0.25,
        0,
        0.05,
        0.8,
        0.18,
      );
    }
  }

  // Heavy Legs + Destructible Greave Armour
  const legsArmourGroup = new T.Group();
  legsArmourGroup.name = "Armour_legs";
  pelvis.add(legsArmourGroup);
  armourMeshes.legs = legsArmourGroup;

  for (const s of [-1, 1]) {
    const label = s < 0 ? "Left" : "Right";
    const thigh = makeJoint(`${label}Leg`, pelvis, joints, s * 0.48, -0.18, 0);
    addPart(thigh, cyl, stoneMat, 0, -0.45, 0, 0, 0, 0, 0.5, 0.82, 0.52);
    const shin = makeJoint(`${label}Shin`, thigh, joints, 0, -0.82, 0);
    addPart(shin, box, stoneMat, 0, -0.38, 0, 0, 0, 0, 0.52, 0.72, 0.58);
    addPart(shin, box, stoneMat, 0, -0.72, -0.12, 0, 0, 0, 0.58, 0.24, 0.78);

    // Greave armour attached logically
    addPart(
      legsArmourGroup,
      box,
      armourMat,
      s * 0.48,
      -0.62,
      -0.22,
      0,
      0,
      0,
      0.58,
      0.84,
      0.22,
    );
    addPart(
      legsArmourGroup,
      box,
      goldMat,
      s * 0.48,
      -0.42,
      -0.34,
      0,
      0,
      0,
      0.44,
      0.09,
      0.05,
    );
  }

  return {
    root,
    joints,
    armourMeshes,
    weakPointMeshes,
    disposableGeometries: geos,
    disposableMaterials: mats,
  };
}
