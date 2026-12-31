export interface CivilianSnapshot {
  id: string;
  name: string;
  locationId: string;
  position: { x: number; y: number; z: number };
  threatened: boolean;
  safe: boolean;
  rewardMemoryId?: string;
}

export interface Phase8NpcAdapter {
  getAvailableCivilians(): readonly CivilianSnapshot[];
  requestEvacuation(regionId: string): void;
  requestRescue(civilianId: string): boolean;
  markCivilianSafe(civilianId: string): void;
  getCivilianThreats(): readonly CivilianSnapshot[];
  restoreCivilianState(): void;
  clearTemporaryMemories(): void;
}

/**
 * Lightweight simulation adapter used until Phase 8 NPC Intelligence
 * is integrated in Phase 8.1.
 */
export class SimulatedVillageCivilians implements Phase8NpcAdapter {
  private civilians: CivilianSnapshot[] = [];

  constructor() {
    this.restoreCivilianState();
  }

  getAvailableCivilians(): readonly CivilianSnapshot[] {
    return this.civilians;
  }

  requestEvacuation(regionId: string): void {
    for (const c of this.civilians) {
      if (c.locationId === regionId && !c.safe) c.threatened = true;
    }
  }

  requestRescue(civilianId: string): boolean {
    const c = this.civilians.find((x) => x.id === civilianId);
    if (!c || c.safe) return false;
    c.threatened = true;
    return true;
  }

  markCivilianSafe(civilianId: string): void {
    const c = this.civilians.find((x) => x.id === civilianId);
    if (!c) return;
    c.threatened = false;
    c.safe = true;
  }

  getCivilianThreats(): readonly CivilianSnapshot[] {
    return this.civilians.filter((c) => c.threatened && !c.safe);
  }

  restoreCivilianState(): void {
    this.civilians = [
      {
        id: "npc_lyra",
        name: "Lyra",
        locationId: "dawnfall_village",
        position: { x: -8, y: 4.0, z: 74 },
        threatened: false,
        safe: false,
        rewardMemoryId: "rescued_lyra",
      },
      {
        id: "npc_blacksmith",
        name: "Blacksmith",
        locationId: "dawnfall_village",
        position: { x: 14, y: 4.0, z: 72 },
        threatened: false,
        safe: false,
        rewardMemoryId: "rescued_blacksmith",
      },
      {
        id: "npc_merchant",
        name: "Merchant",
        locationId: "dawnfall_village",
        position: { x: 4, y: 4.0, z: 66 },
        threatened: false,
        safe: false,
      },
      {
        id: "npc_elder",
        name: "Village Elder",
        locationId: "dawnfall_village",
        position: { x: -4, y: 4.0, z: 64 },
        threatened: false,
        safe: false,
      },
    ];
  }

  clearTemporaryMemories(): void {
    // Ordinary inhabitants lose all previous cycle memories on rebirth.
    this.restoreCivilianState();
  }
}
