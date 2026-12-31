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
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(Error("Save storage busy"));
      req.onsuccess = () => {
        const db = (this.db = req.result);
        db.onversionchange = () => db.close();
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
  }
}
