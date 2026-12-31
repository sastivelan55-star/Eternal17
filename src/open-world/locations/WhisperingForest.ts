import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildWhisperingForest(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
): void {
  const cx = -118;
  const cz = 12;
  const gy = (x: number, z: number) => b.heightMap.sampleHeight(x, z);

  // Ancient divine monument in the central clearing
  const my = gy(cx, cz);
  b.addPillar(cx, my, cz, 2.2, 0.5, b.palette.stone, true);
  b.addBox(cx, my + 2.3, cz, 1.4, 3.6, 0.8, b.palette.stone, 0.3, 0, 0, true);
  b.addSeventeenRing(cx, my + 0.4, cz, 6.5, b.palette.stone);

  // Hunter's abandoned camp (with abandoned table/log bench)
  const hx = cx + 18;
  const hz = cz + 14;
  const hy = gy(hx, hz);
  b.addBox(hx, hy + 0.55, hz, 2.2, 0.9, 1.4, b.palette.wood);
  b.addBox(hx + 2.0, hy + 0.35, hz + 0.8, 1.8, 0.5, 0.6, b.palette.wood);

  // Hidden waterfall shrine & Twin Fangs reward pedestal
  const fx = -152;
  const fz = -24;
  const fy = gy(fx, fz);
  b.addPillar(fx, fy, fz, 1.6, 0.6, b.palette.stone, true);
  b.addCrystalCluster(fx, fy + 0.6, fz, 0.85, b.palette.blueCrystal);

  interactions.push(
    {
      id: "forest_twin_fangs_shrine",
      kind: "weapon_shrine",
      locationId: "whispering_forest",
      label: "Twin Fangs Altar",
      prompt: "[E] Inspect Twin Fangs Shrine",
      position: { x: fx, y: fy + 1.0, z: fz },
      radius: 3.0,
      state: "idle",
      storyText: "Two twin-curved grooves rest in weathered stone beneath the hidden waterfall.",
    },
    {
      id: "forest_hunter_note",
      kind: "inscription",
      locationId: "whispering_forest",
      label: "Abandoned Hunter's Journal",
      prompt: "[E] Read Hunter's Note",
      position: { x: hx, y: hy + 1.0, z: hz },
      radius: 2.5,
      state: "idle",
      storyText: "The forest wolves began growing crimson bone ridges before the bell tolled zero.",
    },
  );
}
