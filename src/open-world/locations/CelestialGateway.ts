import * as T from "three";
import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildCelestialGateway(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
  floatingStones: { mesh: T.Object3D; baseY: number; phase: number }[],
): void {
  const cx = 222;
  const cz = -232;
  const y = b.heightMap.sampleHeight(cx, cz);

  // Main Ivory & Gold Celestial Terrace (Fallen Seraph Arena)
  b.addPillar(cx, y - 0.5, cz, 24, 1.0, b.palette.ivory, true);
  b.addSeventeenRing(cx, y + 0.15, cz, 22, b.palette.gold);

  // Giant Celestial Archway Columns
  for (const s of [-1, 1]) {
    b.addPillar(cx + s * 8.5, y, cz - 14, 1.35, 13.0, b.palette.ivory, true);
    b.addBox(cx + s * 8.5, y + 13.4, cz - 14, 3.2, 0.9, 3.2, b.palette.gold);
  }
  b.addBox(cx, y + 14.0, cz - 14, 21.5, 1.4, 2.8, b.palette.ivory);
  b.addBox(cx, y + 8.5, cz - 14, 5.2, 6.2, 0.3, b.palette.blueCrystal); // Sealed Elysara Portal

  // Five Seal Sockets: Light, Memory, Time, Sacrifice, Truth
  const seals = ["Light", "Memory", "Time", "Sacrifice", "Truth"];
  seals.forEach((seal, i) => {
    const a = -0.8 + i * 0.4;
    const sx = cx + Math.sin(a) * 13;
    const sz = cz - 4 + Math.cos(a) * -4;
    b.addPillar(sx, y, sz, 0.65, 1.7, b.palette.ivory, true);
    b.addBox(sx, y + 1.9, sz, 0.55, 0.55, 0.55, b.palette.gold, 0, 0, Math.PI * 0.25);
    interactions.push({
      id: `celestial_seal_${seal.toLowerCase()}`,
      kind: "seal_socket",
      locationId: "celestial_gateway",
      label: `Seal of ${seal}`,
      prompt: `[E] Inspect Seal of ${seal}`,
      position: { x: sx, y: y + 1.2, z: sz },
      radius: 2.4,
      state: "idle",
      storyText: `An unlit socket inscribed '${seal}'. Five seals must awaken before Elyon's realm opens.`,
    });
  });

  // Floating celestial satellite islands
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.8;
    const ix = cx + Math.cos(a) * 32;
    const iz = cz + Math.sin(a) * 32;
    const iy = y + 2.5 + i * 1.4;
    const island = b.addBox(ix, iy, iz, 7.5, 2.2, 7.5, b.palette.ivory);
    floatingStones.push({ mesh: island, baseY: iy, phase: i * 1.5 });
  }
}
