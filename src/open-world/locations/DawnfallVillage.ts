import * as T from "three";
import type { InteractionAnchor } from "../types";
import type { LocationBuilder } from "./LocationHelpers";

export function buildDawnfallVillage(
  b: LocationBuilder,
  interactions: InteractionAnchor[],
): { doorMesh: T.Mesh; chimneyPositions: T.Vector3[] } {
  const cx = 0;
  const cz = 72;
  const gy = (x: number, z: number) => b.heightMap.sampleHeight(x, z);
  const chimneyPositions: T.Vector3[] = [];

  // 1. Jack's House (with enterable interior, bed, table, candle, books, weapon storage & Aureon emblem)
  const jx = cx - 14;
  const jz = cz + 12;
  const jy = gy(jx, jz);
  // Floor & stone base
  b.addBox(jx, jy + 0.25, jz, 8.2, 0.5, 7.2, b.palette.stone, 0, 0, 0, true);
  // Back, Left, Right walls (leaving front doorway open for entry!)
  b.addBox(jx, jy + 2.2, jz - 3.3, 8.0, 3.6, 0.4, b.palette.plaster, 0, 0, 0, true);
  b.addBox(jx - 3.8, jy + 2.2, jz, 0.4, 3.6, 6.8, b.palette.plaster, 0, 0, 0, true);
  b.addBox(jx + 3.8, jy + 2.2, jz, 0.4, 3.6, 6.8, b.palette.plaster, 0, 0, 0, true);
  // Front facade flanking doorway
  b.addBox(jx - 2.3, jy + 2.2, jz + 3.3, 3.2, 3.6, 0.4, b.palette.plaster, 0, 0, 0, true);
  b.addBox(jx + 2.3, jy + 2.2, jz + 3.3, 3.2, 3.6, 0.4, b.palette.plaster, 0, 0, 0, true);
  b.addBox(jx, jy + 3.4, jz + 3.3, 1.8, 1.2, 0.42, b.palette.plaster);
  // Roof
  const jRoof = new T.Mesh(b.coneGeo, b.palette.roofTile);
  jRoof.position.set(jx, jy + 5.2, jz);
  jRoof.rotation.y = Math.PI * 0.25;
  jRoof.scale.set(9.4, 2.8, 9.4);
  jRoof.castShadow = true;
  b.root.add(jRoof);
  chimneyPositions.push(new T.Vector3(jx + 2.4, jy + 5.8, jz - 1.5));

  // Interactive Door
  const doorMesh = b.addBox(jx, jy + 1.65, jz + 3.35, 1.35, 2.3, 0.14, b.palette.wood);
  interactions.push({
    id: "dawnfall_jack_door",
    kind: "door",
    locationId: "dawnfall_village",
    label: "Jack's House Door",
    prompt: "[E] Open / Close Jack's Door",
    position: { x: jx, y: jy + 1.2, z: jz + 3.5 },
    radius: 2.6,
    state: "idle",
  });

  // Interior furniture: Wooden bed, table, candle, books, weapon rack, divine symbol
  b.addBox(jx - 2.4, jy + 0.75, jz - 1.9, 1.5, 0.5, 2.3, b.palette.wood);
  b.addBox(jx + 1.6, jy + 0.9, jz - 1.6, 1.5, 0.12, 1.1, b.palette.wood); // table top
  b.addBox(jx + 1.6, jy + 1.1, jz - 1.6, 0.1, 0.25, 0.1, b.palette.ivory); // candle
  b.addBox(jx + 1.9, jy + 1.02, jz - 1.4, 0.32, 0.1, 0.24, b.palette.banner); // old books
  b.addBox(jx + 3.35, jy + 1.6, jz + 0.8, 0.25, 1.8, 1.4, b.palette.wood); // weapon rack
  b.addBox(jx, jy + 2.6, jz - 3.05, 0.9, 0.9, 0.08, b.palette.gold, 0, 0, Math.PI * 0.25); // Aureon symbol

  // 2-9. Village buildings: Blacksmith, Merchant, Elder, Tavern, Shrine of Aureon, Storage, Watchtower, Cottages
  b.addCottage(cx + 16, cz + 10, 7.2, 3.4, 6.0, -0.35, true); // Blacksmith
  b.addBox(cx + 11.8, gy(cx + 11.8, cz + 9) + 0.6, cz + 9, 1.1, 0.9, 0.7, b.palette.iron); // Anvil
  b.addCottage(cx + 17, cz - 8, 6.8, 3.2, 5.8, 0.25, false); // Merchant shop
  b.addCottage(cx - 17, cz - 9, 7.4, 3.5, 6.2, 0.4, true); // Village Elder's house
  b.addCottage(cx + 4, cz - 18, 9.2, 3.8, 7.0, 0.08, true); // Small Tavern
  b.addCottage(cx - 24, cz + 2, 5.4, 2.8, 5.0, 0.6, false); // Storage building
  b.addCottage(cx + 26, cz + 18, 5.8, 3.0, 5.2, -0.5, true); // Residential cottage
  b.addCottage(cx - 22, cz - 22, 5.6, 3.0, 5.0, 0.3, true); // Residential cottage

  // Watchtower overlooking northern road
  const tx = cx + 22;
  const tz = cz - 24;
  const ty = gy(tx, tz);
  b.addBox(tx, ty + 4.5, tz, 4.2, 9.0, 4.2, b.palette.stone, 0, 0, 0, true);
  b.addBox(tx, ty + 9.2, tz, 5.0, 0.5, 5.0, b.palette.wood);
  chimneyPositions.push(new T.Vector3(cx + 16, gy(cx + 16, cz + 10) + 5.6, cz + 10));
  chimneyPositions.push(new T.Vector3(cx + 4, gy(cx + 4, cz - 18) + 6.0, cz - 18));

  // Central Plaza: Sacred Statue of Aureon & Village Well
  const sy = gy(cx, cz);
  b.addPillar(cx, sy, cz, 2.6, 0.6, b.palette.stone, true);
  b.addBox(cx, sy + 2.0, cz, 1.3, 2.6, 1.3, b.palette.ivory, 0, 0, 0, true);
  b.addBox(cx, sy + 3.6, cz, 0.85, 0.85, 0.85, b.palette.gold, 0, 0, Math.PI * 0.25);
  b.addSeventeenRing(cx, sy + 0.5, cz, 5.2, b.palette.gold);

  // Village Well
  const wx = cx - 6;
  const wz = cz + 2;
  const wy = gy(wx, wz);
  b.addPillar(wx, wy, wz, 1.0, 0.9, b.palette.stone, true);
  b.addBox(wx, wy + 2.2, wz, 1.8, 0.25, 1.6, b.palette.roofTile);

  // Wooden Bridge across Dawnfall Stream on the west road
  const bx = -24;
  const bz = 54;
  const by = gy(bx, bz) + 1.5;
  b.addBox(bx, by, bz, 9.5, 0.38, 4.4, b.palette.wood, -0.45, 0, 0, true);
  b.addBox(bx, by + 0.65, bz - 1.9, 9.5, 0.22, 0.18, b.palette.wood, -0.45);
  b.addBox(bx, by + 0.65, bz + 1.9, 9.5, 0.22, 0.18, b.palette.wood, -0.45);

  // Marketplace stalls & wooden fences & flower gardens
  for (let i = 0; i < 3; i++) {
    const mx = cx + 8 + i * 3.4;
    const mz = cz - 3;
    const my = gy(mx, mz);
    b.addBox(mx, my + 0.55, mz, 2.2, 0.9, 1.4, b.palette.wood);
    b.addBox(mx, my + 2.2, mz, 2.4, 0.15, 1.8, i % 2 ? b.palette.banner : b.palette.gold);
  }

  // Environmental storytelling: Broken clock displaying 17 & NPC interaction anchors
  interactions.push(
    {
      id: "dawnfall_aureon_shrine",
      kind: "statue",
      locationId: "dawnfall_village",
      label: "Statue of Aureon",
      prompt: "[E] Inspect Statue of Aureon",
      position: { x: cx, y: sy + 1.2, z: cz },
      radius: 3.4,
      state: "idle",
      storyText: "Seventeen chiselled notches encircle the base—one gap left empty where Aureon fell.",
    },
    {
      id: "dawnfall_broken_clock",
      kind: "inscription",
      locationId: "dawnfall_village",
      label: "Shattered Sundial & Diary",
      prompt: "[E] Read Village Diary",
      position: { x: cx + 11, y: gy(cx + 11, cz + 1) + 0.8, z: cz + 1 },
      radius: 2.5,
      state: "idle",
      storyText: "An unfinished letter reads: 'Every morning feels identical, yet the clock strikes seventeen.'",
    },
    {
      id: "npc_anchor_lyra",
      kind: "npc_marker",
      locationId: "dawnfall_village",
      label: "Lyra (Village Anchor)",
      prompt: "[E] Speak with Lyra (Phase 8)",
      position: { x: cx - 5, y: wy + 1.0, z: wz + 3 },
      radius: 2.4,
      state: "idle",
      storyText: "Lyra gazes toward the northern mountains, unaware of the coming Reaping.",
    },
    {
      id: "npc_anchor_blacksmith",
      kind: "npc_marker",
      locationId: "dawnfall_village",
      label: "Blacksmith Anchor",
      prompt: "[E] Inspect Forge (Phase 8)",
      position: { x: cx + 12, y: gy(cx + 12, cz + 9) + 1.0, z: cz + 9 },
      radius: 2.4,
      state: "idle",
    },
  );

  return { doorMesh, chimneyPositions };
}
