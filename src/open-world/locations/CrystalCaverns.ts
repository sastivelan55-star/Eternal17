import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildCrystalCaverns(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
): void {
  // Underground multi-chamber complex centered at (-222, -152), y = -14 m
  // Separate authored floor slabs & vaulted ceilings prevent heightfield collision conflicts
  const floorY = -14.0;
  const cx = -222;
  const cz = -152;

  // Entrance Ramp descending smoothly from (-188, -152, y=18.5) down toward cavern entrance
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const sx = -188 - t * 24;
    const sy = 18.0 - t * 32.0;
    b.addBox(sx, sy - 0.5, cz, 3.6, 1.0, 5.5, b.palette.darkStone, 0, 0, -0.82, true);
  }

  // 6 Connected Chambers: Entrance, Mining, Underground Lake, Crystal Hall, Ancient Forge, Secret Exit
  const chambers: [number, number, number, number][] = [
    [-208, cz, 16, 14], // Entrance chamber
    [cx, cz + 14, 18, 16], // Abandoned mining chamber
    [cx - 8, cz - 8, 22, 18], // Underground lake chamber
    [cx - 26, cz, 16, 16], // Crystal collection chamber
    [cx - 18, cz + 20, 14, 14], // Ancient forge chamber
    [cx + 12, cz - 18, 14, 12], // Secret exit tunnel
  ];

  for (const [x, z, w, d] of chambers) {
    // Solid cavern floor slab
    b.addBox(x, floorY - 0.5, z, w, 1.0, d, b.palette.darkStone, 0, 0, 0, true);
    // High vaulted ceiling (7.5 m clearance so third-person camera never clips)
    b.addBox(x, floorY + 8.0, z, w + 2, 1.4, d + 2, b.palette.obsidian);
    // Timber support arches
    b.addPillar(x - w * 0.42, floorY, z - d * 0.42, 0.35, 7.5, b.palette.wood, true);
    b.addPillar(x + w * 0.42, floorY, z + d * 0.42, 0.35, 7.5, b.palette.wood, true);
    // Luminous blue crystal clusters
    b.addCrystalCluster(x + w * 0.3, floorY, z - d * 0.3, 1.25, b.palette.blueCrystal);
  }

  // Broken mining rails & minecart in Mining chamber
  for (let r = -6; r <= 6; r += 2) {
    b.addBox(cx + r, floorY + 0.08, cz + 14, 1.8, 0.12, 1.2, b.palette.iron);
  }
  b.addBox(cx + 2, floorY + 0.65, cz + 14, 1.6, 0.9, 1.1, b.palette.wood, 0.2);

  // Ancient Cavern Forge & Divine Symbol
  const fx = cx - 18;
  const fz = cz + 20;
  b.addBox(fx, floorY + 0.9, fz, 2.8, 1.8, 2.4, b.palette.stone, 0, 0, 0, true);
  b.addCrystalCluster(fx, floorY + 1.8, fz, 0.7, b.palette.blueCrystal);

  interactions.push(
    {
      id: "cavern_crystal_forge",
      kind: "forge",
      locationId: "crystal_caverns",
      label: "Subterranean Resonance Forge",
      prompt: "[E] Inspect Weapon Upgrade Forge",
      position: { x: fx, y: floorY + 1.2, z: fz },
      radius: 3.0,
      state: "idle",
      storyText: "Blue divine crystals hum in resonance—a future forge for awakening dormant blades.",
    },
    {
      id: "cavern_divine_glyph",
      kind: "inscription",
      locationId: "crystal_caverns",
      label: "Ancient Miner's Glyph",
      prompt: "[E] Read Cavern Glyph",
      position: { x: cx - 26, y: floorY + 1.2, z: cz },
      radius: 3.0,
      state: "idle",
      storyText: "Before Malith's first Reaping, Aetheria's smiths drew light directly from these veins.",
    },
  );
}
