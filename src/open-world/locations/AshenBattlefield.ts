import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildAshenBattlefield(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
): void {
  const cx = 12;
  const cz = -132;
  const gy = (x: number, z: number) => b.heightMap.sampleHeight(x, z);

  // Shattered siege walls & defensive bastions
  const walls: [number, number, number, number][] = [
    [cx - 18, cz + 16, 9.0, 0.35],
    [cx + 20, cz + 12, 8.5, -0.4],
    [cx - 14, cz - 18, 10.0, -0.25],
    [cx + 16, cz - 22, 7.5, 0.5],
  ];
  for (const [wx, wz, len, ry] of walls) {
    const wy = gy(wx, wz);
    b.addBox(wx, wy + 1.5, wz, len, 3.2, 1.4, b.palette.darkStone, ry, 0, 0, true);
  }

  // Corrupted red crystal growths in impact craters
  b.addCrystalCluster(cx - 8, gy(cx - 8, cz + 8), cz + 8, 1.35, b.palette.crimsonCrystal);
  b.addCrystalCluster(cx + 14, gy(cx + 14, cz - 12), cz - 12, 1.55, b.palette.crimsonCrystal);

  // Environmental storytelling: Ancient damaged sword embedded in stone
  const sx = cx + 2;
  const sz = cz - 4;
  const sy = gy(sx, sz);
  b.addBox(sx, sy + 0.5, sz, 2.2, 1.1, 2.0, b.palette.darkStone, 0, 0, 0, true);
  b.addBox(sx, sy + 1.85, sz, 0.16, 2.1, 0.06, b.palette.iron, 0, 0, 0.12);
  b.addBox(sx, sy + 2.55, sz, 0.72, 0.12, 0.14, b.palette.gold, 0, 0, 0.12);

  interactions.push({
    id: "ashen_embedded_blade",
    kind: "weapon_shrine",
    locationId: "ashen_battlefield",
    label: "Fallen Sentinel's Blade",
    prompt: "[E] Inspect Embedded Sword",
    position: { x: sx, y: sy + 1.2, z: sz },
    radius: 3.0,
    state: "idle",
    storyText: "A knight's greatsword fused into blackened stone during Malith's first assault on Aetheria.",
  });
}
