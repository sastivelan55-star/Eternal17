<<<<<<< HEAD
=======
import type { CycleStateId } from "../cycle-system/CycleConfig";
import type { CycleSummary } from "../cycle-system/CycleHistory";
import type { PlayerTendencySnapshot } from "../enemy-system/types";
import type { EchoRecord } from "../memory-system/EchoPlayback";
import type { MemorySnapshot } from "../memory-system/MemoryManager";
import type { StoryProgressionState } from "../story-system/StoryTypes";

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export interface SaveV1 {
  version: 1;
  id: string;
  playerName: string;
  chapter: string;
  cycle: number;
  remaining: number;
  position: [number, number, number];
  health: number;
  stamina: number;
  weapons: string[];
  inventory: string[];
  abilities: string[];
  seals: string[];
  locations: string[];
  memories: string[];
  decisions: Record<string, string>;
  playtime: number;
  lastSaved: number;
}
<<<<<<< HEAD
=======

export interface SaveV2 extends Omit<SaveV1, "version"> {
  version: 2;
  weaponProgressJson?: string;
  waypoints?: { id: string; label: string; position: { x: number; z: number } }[];
  reflectionTendencies?: PlayerTendencySnapshot | null;
}

export interface SaveV3 extends Omit<SaveV2, "version"> {
  version: 3;
  cycleState?: CycleStateId;
  memoriesSnapshot?: MemorySnapshot;
  discoveredScars?: string[];
  cycleSummaries?: CycleSummary[];
  echoRecords?: EchoRecord[];
  lyraTrust?: number;
  braceletKept?: boolean;
  storyState?: StoryProgressionState;
}

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export function validate(data: unknown): data is SaveV1 {
  if (!data || typeof data !== "object") return false;
  const s = data as SaveV1;
  return (
    s.version === 1 &&
    [s.id, s.playerName, s.chapter].every(
      (x) => typeof x === "string" && x.length > 0,
    ) &&
    Number.isInteger(s.cycle) &&
    s.cycle >= 1 &&
    s.remaining <= 1020 &&
    [s.remaining, s.health, s.stamina, s.playtime, s.lastSaved].every(
      (x) => Number.isFinite(x) && x >= 0,
    ) &&
    Array.isArray(s.position) &&
    s.position.length === 3 &&
    s.position.every(Number.isFinite) &&
    [
      s.weapons,
      s.inventory,
      s.abilities,
      s.seals,
      s.locations,
      s.memories,
    ].every((a) => Array.isArray(a) && a.every((x) => typeof x === "string")) &&
    !!s.decisions &&
    typeof s.decisions === "object" &&
    !Array.isArray(s.decisions) &&
    Object.values(s.decisions).every((x) => typeof x === "string")
  );
}
<<<<<<< HEAD
// Reject unknown versions until an explicit migration exists.
export function migrate(data: unknown) {
  return validate(data) ? data : null;
}
export class SaveStore {
  private db?: IDBDatabase;
  async hasSave() {
    return new Promise<boolean>((resolve, reject) => {
      const req = indexedDB.open("eternal17", 1);
      req.onupgradeneeded = () =>
        req.result.createObjectStore("slots", { keyPath: "id" });
=======

export function validateV2(data: unknown): data is SaveV2 {
  if (!data || typeof data !== "object") return false;
  const s = data as SaveV2;
  return (
    s.version === 2 &&
    Array.isArray(s.waypoints) &&
    validate({ ...s, version: 1 })
  );
}

export function validateV3(data: unknown): data is SaveV3 {
  if (!data || typeof data !== "object") return false;
  const s = data as SaveV3;
  return (
    s.version === 3 &&
    Array.isArray(s.waypoints) &&
    validate({ ...s, version: 1 })
  );
}

// Preserve v1 & v2 compatibility and migrate forward explicitly while rejecting unknown versions.
export function migrate(data: unknown): SaveV3 | null {
  if (validateV3(data)) return data;
  if (validateV2(data)) {
    return {
      ...data,
      version: 3,
      cycleState: "PEACEFUL",
      memoriesSnapshot: { unlocked: [], echoUnlocked: data.cycle > 1 },
      discoveredScars: [],
      cycleSummaries: [],
      echoRecords: [],
    };
  }
  if (validate(data)) {
    return {
      ...data,
      version: 3,
      waypoints: [],
      reflectionTendencies: null,
      cycleState: "PEACEFUL",
      memoriesSnapshot: { unlocked: [], echoUnlocked: data.cycle > 1 },
      discoveredScars: [],
      cycleSummaries: [],
      echoRecords: [],
    };
  }
  return null;
}

export class SaveStore {
  private db?: IDBDatabase;

  private async openDb(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    return new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("eternal17", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("slots")) {
          req.result.createObjectStore("slots", { keyPath: "id" });
        }
      };
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(Error("Save storage busy"));
      req.onsuccess = () => {
        const db = (this.db = req.result);
        db.onversionchange = () => db.close();
<<<<<<< HEAD
        try {
          const cursor = db
            .transaction("slots")
            .objectStore("slots")
            .openCursor();
          cursor.onerror = () => reject(cursor.error);
          cursor.onsuccess = () => {
            const c = cursor.result;
            if (!c) resolve(false);
            else if (migrate(c.value)) resolve(true);
            else c.continue();
          };
        } catch (e) {
          reject(e);
        }
      };
    });
  }
  dispose() {
    this.db?.close();
=======
        resolve(db);
      };
    });
  }

  async hasSave(): Promise<boolean> {
    const db = await this.openDb();
    return new Promise<boolean>((resolve, reject) => {
      try {
        const cursor = db
          .transaction("slots")
          .objectStore("slots")
          .openCursor();
        cursor.onerror = () => reject(cursor.error);
        cursor.onsuccess = () => {
          const c = cursor.result;
          if (!c) resolve(false);
          else if (migrate(c.value)) resolve(true);
          else c.continue();
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  async loadSlot(id = "autosave"): Promise<SaveV3 | null> {
    const db = await this.openDb();
    return new Promise<SaveV3 | null>((resolve, reject) => {
      try {
        const req = db.transaction("slots").objectStore("slots").get(id);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => resolve(migrate(req.result));
      } catch (e) {
        reject(e);
      }
    });
  }

  async saveSlot(save: SaveV2 | SaveV3): Promise<void> {
    if (!validateV2(save) && !validateV3(save)) throw Error("Invalid Save payload");
    const db = await this.openDb();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction("slots", "readwrite");
        tx.objectStore("slots").put(save);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  dispose() {
    this.db?.close();
    this.db = undefined;
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  }
}
