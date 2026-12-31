import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildShatteredMountains(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
): void {
  const cx = -140;
  const cz = -156;
  const gy = (x: number, z: number) => b.heightMap.sampleHeight(x, z);
  const arenaY = gy(cx, cz);

  // Stone Guardian Arena circular flagstones & ruined defensive gate pillars
  b.addPillar(cx, arenaY - 0.3, cz, 22, 0.6, b.palette.stone, false);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = cx + Math.cos(a) * 23;
    const pz = cz + Math.sin(a) * 23;
    b.addPillar(px, gy(px, pz), pz, 1.35, 6.2 + (i % 2) * 2.4, b.palette.darkStone, true);
  }

  // Ruined Defensive Gate on southern mountain approach
  const gx = -132;
  const gz = -114;
  const gHeight = gy(gx, gz);
  b.addPillar(gx - 4.5, gHeight, gz, 1.6, 8.5, b.palette.darkStone, true);
  b.addPillar(gx + 4.5, gHeight, gz, 1.6, 8.5, b.palette.darkStone, true);
  b.addBox(gx, gHeight + 8.8, gz, 12.2, 1.8, 3.0, b.palette.stone);

  // Giant carved guardian statue at the high viewpoint (-105, -135)
  const vx = -105;
  const vz = -135;
  const vy = gy(vx, vz);
  b.addBox(vx, vy + 3.2, vz, 2.8, 6.4, 2.4, b.palette.darkStone, 0.6, 0, 0, true);
  b.addBox(vx, vy + 6.8, vz, 1.4, 1.4, 1.4, b.palette.gold, 0.6);

  // Broken Stone Bridge Shortcut across mountain chasm
  b.addBox(-154, arenaY + 0.5, -142, 11.0, 0.7, 4.0, b.palette.stone, 0.35, 0, 0, true);

  // Mining settlement ruins & Ancient Forge
  const mx = -168;
  const mz = -154;
  const my = gy(mx, mz);
  b.addCottage(mx, mz - 6, 5.5, 2.6, 4.8, 0.2, false);
  b.addBox(mx + 4, my + 0.9, mz + 4, 2.8, 1.8, 2.4, b.palette.darkStone, 0, 0, 0, true);
  b.addCrystalCluster(mx + 4, my + 1.8, mz + 4, 0.6, b.palette.crimsonCrystal);

  interactions.push(
    {
      id: "mountain_ancient_forge",
      kind: "forge",
      locationId: "shattered_mountains",
      label: "Shattered Mountain Forge",
      prompt: "[E] Inspect Earthbreaker Forge",
      position: { x: mx + 4, y: my + 1.2, z: mz + 4 },
      radius: 3.0,
      state: "idle",
      storyText: "A massive hammer indentation rests beside cooling embers—Earthbreaker was tempered here.",
    },
    {
      id: "mountain_viewpoint",
      kind: "statue",
      locationId: "shattered_mountains",
      label: "High Sentinel Overlook",
      prompt: "[E] Survey Aetheria",
      position: { x: vx, y: vy + 1.0, z: vz },
      radius: 3.2,
      state: "idle",
      storyText: "From here, Dawnfall Village, the Sunken Temple, and Malith's distant spire align.",
    },
  );
}
