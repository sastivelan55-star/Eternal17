import * as T from "three";
import {
  ART_COLORS,
  type CreatureRigInstance,
  addPart,
  makeJoint,
  makePBRMaterial,
  trackGeo,
} from "./CreatureRigUtils";

export function createVenomQueenRig(): CreatureRigInstance {
  const root = new T.Group();
  root.name = "VenomQueen";
  const joints: Record<string, T.Object3D> = {};
  const weakPointMeshes: Record<string, T.Object3D> = {};
  const segmentObjects: T.Object3D[] = [];
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const scaleMat = makePBRMaterial(mats, {
    color: 0x1c3428,
    roughness: 0.45,
    metalness: 0.25,
  });
  const bellyMat = makePBRMaterial(mats, {
    color: 0x3b232a,
    roughness: 0.65,
  });
  const goldMat = makePBRMaterial(mats, {
    color: ART_COLORS.ancientGold,
    roughness: 0.32,
    metalness: 0.68,
  });
  const venomGlow = makePBRMaterial(mats, {
    color: 0x55d86b,
    emissive: 0x2fa844,
    emissiveIntensity: 1.65,
    roughness: 0.28,
  });
  const crimsonGlow = makePBRMaterial(mats, {
    color: ART_COLORS.corruptionRed,
    emissive: ART_COLORS.corruptionRed,
    emissiveIntensity: 1.75,
  });

  const sphere = trackGeo(geos, new T.SphereGeometry(1, 14, 10));
  const box = trackGeo(geos, new T.BoxGeometry(1, 1, 1));
  const cone = trackGeo(geos, new T.ConeGeometry(0.5, 1, 8));
  const oct = trackGeo(geos, new T.OctahedronGeometry(0.5, 0));

  // Segment 0: Broad Serpent Head + Neck Collar + Glowing Neck Crystals
  const headBase = makeJoint("Segment_0", root, joints, 0, 1.35, 0);
  segmentObjects.push(headBase);

  const neck = makeJoint("Neck", headBase, joints, 0, 0.2, -0.1);
  addPart(neck, sphere, scaleMat, 0, 0, 0, 0, 0, 0, 0.54, 0.52, 0.68);
  addPart(neck, box, goldMat, 0, 0.14, 0.14, 0.22, 0, 0, 1.05, 0.14, 0.42);

  // Glowing neck crystal weak points
  const neckCrystalGroup = new T.Group();
  neckCrystalGroup.name = "WeakPoint_neck_crystals";
  for (const s of [-1, 1]) {
    addPart(
      neckCrystalGroup,
      oct,
      venomGlow,
      s * 0.44,
      0.16,
      0.02,
      0.3,
      0,
      -s * 0.55,
      0.24,
      0.5,
      0.24,
    );
  }
  addPart(
    neckCrystalGroup,
    oct,
    venomGlow,
    0,
    0.42,
    0.06,
    -0.25,
    0,
    0,
    0.28,
    0.55,
    0.28,
  );
  neck.add(neckCrystalGroup);
  weakPointMeshes.neck_crystals = neckCrystalGroup;

  const head = makeJoint("Head", neck, joints, 0, 0.18, -0.42);
  addPart(head, box, scaleMat, 0, 0.08, -0.28, 0.06, 0, 0, 0.88, 0.34, 0.92);
  // Horned serpent crown & gold crest
  addPart(head, box, goldMat, 0, 0.24, -0.16, -0.15, 0, 0, 0.94, 0.1, 0.45);
  for (const s of [-1, 1]) {
    addPart(
      head,
      cone,
      goldMat,
      s * 0.34,
      0.32,
      0.05,
      -0.45,
      0,
      -s * 0.22,
      0.16,
      0.55,
      0.16,
    );
    addPart(
      head,
      sphere,
      crimsonGlow,
      s * 0.28,
      0.12,
      -0.46,
      0,
      0,
      0,
      0.09,
      0.06,
      0.08,
    );
    addPart(
      head,
      cone,
      venomGlow,
      s * 0.2,
      -0.1,
      -0.66,
      Math.PI,
      0,
      0,
      0.055,
      0.24,
      0.055,
    );
  }

  const jaw = makeJoint("Jaw", head, joints, 0, -0.06, -0.18);
  addPart(jaw, box, bellyMat, 0, -0.04, -0.26, 0, 0, 0, 0.62, 0.15, 0.72);

  // Segments 1..10: Tapered articulated serpentine body
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    const radius = 0.56 * (1 - t * 0.72);
    const seg = makeJoint(
      `Segment_${i}`,
      root,
      joints,
      0,
      Math.max(0.28, radius),
      i * 0.72,
    );
    segmentObjects.push(seg);
    addPart(
      seg,
      sphere,
      i % 2 === 0 ? scaleMat : bellyMat,
      0,
      0,
      0,
      0,
      0,
      0,
      radius,
      radius * 0.85,
      0.56,
    );
    if (i <= 7) {
      addPart(
        seg,
        cone,
        i % 2 === 0 ? goldMat : crimsonGlow,
        0,
        radius * 0.85,
        0,
        -0.3,
        0,
        0,
        0.12,
        0.28 * (1 - t * 0.5),
        0.16,
      );
    }
    if (i === 10) {
      // Venomous stinger tail tip
      addPart(
        seg,
        cone,
        venomGlow,
        0,
        0.04,
        0.42,
        Math.PI * 0.5,
        0,
        0,
        0.18,
        0.72,
        0.18,
      );
    }
  }

  return {
    root,
    joints,
    weakPointMeshes,
    segmentObjects,
    disposableGeometries: geos,
    disposableMaterials: mats,
  };
}
