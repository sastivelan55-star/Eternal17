# ETERNAL 17 — Phase 8 NPC Integration Contract (`src/reaping/NpcIntegrationAdapter.ts`)

Phase 7 does not modify Phase 8 NPC files. Instead, `RescueManager` and `CycleManager` communicate with NPCs exclusively through:

1. **`Phase8NpcAdapter` Interface**:
   - `getAvailableCivilians(): readonly CivilianSnapshot[]`
   - `requestEvacuation(regionId: string): void`
   - `requestRescue(civilianId: string): boolean`
   - `markCivilianSafe(civilianId: string): void`
   - `getCivilianThreats(): readonly CivilianSnapshot[]`
   - `restoreCivilianState(): void`
   - `clearTemporaryMemories(): void`
2. **`CycleEventBus` NPC Events**:
   - `NPCDangerState` (`"disturbed"` at `12:00`, `"dying"` at `02:00`, `"reaping"` at `00:00`)
   - `NPCSeekShelter` (`01:00` warning)
   - `NPCFlee`
   - `VillageEmergency`
3. **Fallback**: `SimulatedVillageCivilians` supplies Dawnfall Village residents (`Lyra`, `Blacksmith`, `Merchant`, `Village Elder`) until Phase 8.1 integration replaces it with live Phase 8 NPC controllers.
