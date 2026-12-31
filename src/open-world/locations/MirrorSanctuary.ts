import * as T from "three";
import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildMirrorSanctuary(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
  floatingStones: { mesh: T.Object3D; baseY: number; phase: number }[],
): { mirrorSurface: T.Mesh } {
  const cx = 42;
  const cz = -242;
  const y = b.heightMap.sampleHeight(cx, cz);

  // Large unobstructed circular stone court
  b.addPillar(cx, y - 0.35, cz, 25, 0.7, b.palette.darkStone, true);
  b.addSeventeenRing(cx, y + 0.1, cz, 21, b.palette.gold);

  // Central Fractured Reflective Mirror Monument on north edge of platform
  const mx = cx;
  const mz = cz - 14;
  b.addBox(mx, y + 1.2, mz, 6.2, 2.4, 2.2, b.palette.darkStone, 0, 0, 0, true);
  b.addPillar(mx - 2.6, y + 2.4, mz, 0.55, 5.8, b.palette.stone, true);
  b.addPillar(mx + 2.6, y + 2.4, mz, 0.55, 5.8, b.palette.stone, true);
  b.addBox(mx, y + 8.3, mz, 6.4, 0.9, 1.4, b.palette.gold);
  const mirrorSurface = b.addBox(mx, y + 5.2, mz, 4.1, 5.2, 0.22, b.palette.mirror);

  // Broken divine statues & floating stone fragments
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const fx = cx + Math.cos(a) * 18;
    const fz = cz + Math.sin(a) * 18;
    const fy = y + 3.2 + (i % 3) * 1.4;
    const stone = b.addBox(fx, fy, fz, 1.3, 1.8, 1.1, b.palette.darkStone, i, 0.2, 0.15);
    floatingStones.push({ mesh: stone, baseY: fy, phase: i * 1.1 });
  }

  interactions.push({
    id: "mirror_sanctuary_monument",
    kind: "statue",
    locationId: "mirror_sanctuary",
    label: "Fractured Mirror of Memory",
    prompt: "[E] Gaze into the Fractured Mirror",
    position: { x: mx, y: y + 1.2, z: mz + 2.2 },
    radius: 3.4,
    state: "idle",
    storyText: "For a heartbeat, your reflection moves independently—clad in cracked obsidian and crimson.",
  });

  return { mirrorSurface };
}
