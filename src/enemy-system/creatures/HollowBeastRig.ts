import * as T from "three";
import {
  ART_COLORS,
  type CreatureRigInstance,
  addPart,
  makeJoint,
  makePBRMaterial,
  trackGeo,
} from "./CreatureRigUtils";

export function createHollowBeastRig(): CreatureRigInstance {
  const root = new T.Group();
  root.name = "HollowBeast";
  const joints: Record<string, T.Object3D> = {};
  const weakPointMeshes: Record<string, T.Object3D> = {};
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const furMat = makePBRMaterial(mats, {
    color: ART_COLORS.darkFur,
    roughness: 0.9,
    metalness: 0.06,
  });
  const boneMat = makePBRMaterial(mats, {
    color: ART_COLORS.bonePlate,
    roughness: 0.72,
    metalness: 0.12,
  });
  const crimsonGlow = makePBRMaterial(mats, {
    color: ART_COLORS.corruptionRed,
    emissive: ART_COLORS.corruptionRed,
    emissiveIntensity: 1.5,
    roughness: 0.35,
  });
  const clawMat = makePBRMaterial(mats, {
    color: 0x2a2426,
    metalness: 0.45,
    roughness: 0.42,
  });

  const body = makeJoint("Body", root, joints, 0, 0.88, 0);
  const spine = makeJoint("Spine", body, joints, 0, 0, 0.08);
  const chest = makeJoint("Chest", spine, joints, 0, 0.04, -0.45);
  const neck = makeJoint("Neck", chest, joints, 0, 0.14, -0.32);
  const head = makeJoint("Head", neck, joints, 0, 0.12, -0.26);
  const jaw = makeJoint("Jaw", head, joints, 0, -0.05, -0.14);

  const sphere = trackGeo(geos, new T.SphereGeometry(1, 14, 10));
  const box = trackGeo(geos, new T.BoxGeometry(1, 1, 1));
  const cone = trackGeo(geos, new T.ConeGeometry(0.5, 1, 8));
  const cyl = trackGeo(geos, new T.CylinderGeometry(0.5, 0.38, 1, 10));

  // Lean lupine chest & hindquarters
  addPart(chest, sphere, furMat, 0, 0, -0.04, 0, 0, 0, 0.34, 0.36, 0.46);
  addPart(
    spine,
    cyl,
    furMat,
    0,
    -0.02,
    0.18,
    Math.PI * 0.5,
    0,
    0,
    0.52,
    0.68,
    0.48,
  );
  addPart(body, sphere, furMat, 0, -0.02, 0.44, 0, 0, 0, 0.25, 0.27, 0.36);

  // Corrupted bone spine ridge & glowing cracks
  for (let i = 0; i < 5; i++) {
    addPart(
      spine,
      cone,
      boneMat,
      0,
      0.27 - i * 0.02,
      -0.32 + i * 0.2,
      -0.35,
      0,
      0,
      0.11,
      0.22 - i * 0.015,
      0.14,
    );
    addPart(
      spine,
      box,
      crimsonGlow,
      0,
      0.18,
      -0.25 + i * 0.18,
      0,
      0,
      0,
      0.045,
      0.045,
      0.11,
    );
  }

  // Bone collar + glowing flank weak point marker
  addPart(chest, box, boneMat, 0, 0.12, -0.22, 0.25, 0, 0, 0.58, 0.14, 0.3);
  const rearFlank = addPart(
    body,
    sphere,
    crimsonGlow,
    0,
    0.12,
    0.52,
    0,
    0,
    0,
    0.15,
    0.12,
    0.16,
  );
  weakPointMeshes.rear_flank = rearFlank;

  // Lupine head, snout, torn ears, crimson eyes
  addPart(neck, cyl, furMat, 0, 0.04, -0.1, 0.95, 0, 0, 0.32, 0.38, 0.32);
  addPart(head, box, furMat, 0, 0.03, -0.12, 0.12, 0, 0, 0.28, 0.24, 0.34);
  addPart(head, box, boneMat, 0, 0.08, -0.24, 0.08, 0, 0, 0.2, 0.11, 0.3);
  addPart(jaw, box, furMat, 0, -0.02, -0.15, 0, 0, 0, 0.16, 0.08, 0.26);
  for (const s of [-1, 1]) {
    addPart(
      head,
      cone,
      furMat,
      s * 0.12,
      0.2,
      0.03,
      -0.15,
      0,
      -s * 0.28,
      0.1,
      0.22,
      0.1,
    );
    addPart(
      head,
      sphere,
      crimsonGlow,
      s * 0.09,
      0.06,
      -0.22,
      0,
      0,
      0,
      0.032,
      0.024,
      0.03,
    );
    // Fangs
    addPart(
      head,
      cone,
      boneMat,
      s * 0.06,
      -0.02,
      -0.35,
      Math.PI,
      0,
      0,
      0.022,
      0.07,
      0.022,
    );
  }

  // Articulated 3-segment tail
  const tail1 = makeJoint("Tail1", body, joints, 0, 0.08, 0.66);
  addPart(tail1, cyl, furMat, 0, -0.05, 0.22, 1.32, 0, 0, 0.14, 0.45, 0.14);
  const tail2 = makeJoint("Tail2", tail1, joints, 0, -0.1, 0.42);
  addPart(tail2, cyl, furMat, 0, -0.05, 0.2, 1.38, 0, 0, 0.11, 0.42, 0.11);
  const tail3 = makeJoint("Tail3", tail2, joints, 0, -0.08, 0.38);
  addPart(tail3, cone, furMat, 0, 0, 0.16, Math.PI * 0.5, 0, 0, 0.1, 0.34, 0.1);

  // 4 Articulated Quadruped Legs
  const makeLeg = (
    name: string,
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    front: boolean,
  ) => {
    const hip = makeJoint(`${name}Hip`, parent, joints, x, y, z);
    addPart(
      hip,
      cyl,
      furMat,
      0,
      -0.21,
      0,
      front ? 0.12 : -0.18,
      0,
      0,
      0.17,
      0.44,
      0.19,
    );
    const knee = makeJoint(
      `${name}Knee`,
      hip,
      joints,
      0,
      -0.4,
      front ? 0.03 : -0.06,
    );
    addPart(
      knee,
      cyl,
      furMat,
      0,
      -0.19,
      0,
      front ? -0.1 : 0.25,
      0,
      0,
      0.12,
      0.4,
      0.13,
    );
    const paw = makeJoint(
      `${name}Paw`,
      knee,
      joints,
      0,
      -0.37,
      front ? -0.02 : 0.07,
    );
    addPart(paw, box, furMat, 0, -0.04, -0.05, 0, 0, 0, 0.13, 0.09, 0.2);
    for (let c = -1; c <= 1; c++) {
      addPart(
        paw,
        cone,
        clawMat,
        c * 0.038,
        -0.05,
        -0.17,
        -Math.PI * 0.46,
        0,
        0,
        0.025,
        0.11,
        0.025,
      );
    }
  };

  makeLeg("FrontLeft", chest, -0.24, -0.08, -0.16, true);
  makeLeg("FrontRight", chest, 0.24, -0.08, -0.16, true);
  makeLeg("BackLeft", body, -0.22, -0.08, 0.42, false);
  makeLeg("BackRight", body, 0.22, -0.08, 0.42, false);

  return {
    root,
    joints,
    weakPointMeshes,
    disposableGeometries: geos,
    disposableMaterials: mats,
  };
}
