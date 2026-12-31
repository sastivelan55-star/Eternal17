import * as T from "three";

export interface EchoRecord {
  id: string;
  cycle: number;
  label: string;
  position: { x: number; y: number; z: number };
  yaw: number;
  kind: "villager_flee" | "monster_strike" | "monument_clue";
}

const MAX_ECHO_RECORDS = 24;

export class EchoPlayback {
  readonly group = new T.Group();
  private records: EchoRecord[] = [];
  private ghostMeshes: T.Mesh[] = [];
  private ghostGeo = new T.CapsuleGeometry(0.28, 1.15, 4, 8);
  private ghostMat = new T.MeshBasicMaterial({
    color: 0x67d2eb,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  activeTimer = 0;
  cooldownTimer = 0;
  readonly duration = 5.0;
  readonly cooldown = 15.0;

  constructor(scene: T.Scene) {
    this.group.name = "EchoMemoryGhosts";
    this.group.visible = false;
    scene.add(this.group);
  }

  recordEvent(entry: EchoRecord): void {
    if (this.records.length >= MAX_ECHO_RECORDS) {
      this.records.shift();
    }
    this.records.push(entry);
  }

  getRecords(): readonly EchoRecord[] {
    return this.records;
  }

  get recordCount(): number {
    return this.records.length;
  }

  restoreRecords(records: readonly EchoRecord[]): void {
    this.records = records.slice(-MAX_ECHO_RECORDS);
  }

  canActivate(unlocked: boolean): boolean {
    return unlocked && this.activeTimer <= 0 && this.cooldownTimer <= 0;
  }

  activate(
    playerPos: { x: number; y: number; z: number },
    unlocked: boolean,
  ): { activated: boolean; nearbyClue: string | null } {
    if (!this.canActivate(unlocked)) {
      return { activated: false, nearbyClue: null };
    }
    this.activeTimer = this.duration;
    this.cooldownTimer = this.cooldown;
    this.rebuildVisuals(playerPos);
    this.group.visible = true;

    const nearest = this.records.find(
      (r) => Math.hypot(r.position.x - playerPos.x, r.position.z - playerPos.z) < 42,
    );
    return {
      activated: true,
      nearbyClue: nearest ? nearest.label : "Echoes of a previous cycle shimmer faintly.",
    };
  }

  private rebuildVisuals(playerPos: { x: number; y: number; z: number }): void {
    for (const m of this.ghostMeshes) m.removeFromParent();
    this.ghostMeshes = [];

    const nearby = this.records
      .filter((r) => Math.hypot(r.position.x - playerPos.x, r.position.z - playerPos.z) < 60)
      .slice(0, 6);

    for (const rec of nearby) {
      const mesh = new T.Mesh(this.ghostGeo, this.ghostMat);
      mesh.position.set(rec.position.x, rec.position.y + 0.9, rec.position.z);
      mesh.rotation.y = rec.yaw;
      this.group.add(mesh);
      this.ghostMeshes.push(mesh);
    }
  }

  update(dt: number): void {
    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    }
    if (this.activeTimer > 0) {
      this.activeTimer = Math.max(0, this.activeTimer - dt);
      const pulse = 0.28 + Math.sin(this.activeTimer * 4.5) * 0.14;
      this.ghostMat.opacity = pulse;
      if (this.activeTimer === 0) {
        this.group.visible = false;
      }
    }
  }

  dispose(): void {
    for (const m of this.ghostMeshes) m.removeFromParent();
    this.ghostMeshes = [];
    this.ghostGeo.dispose();
    this.ghostMat.dispose();
    this.group.removeFromParent();
  }
}
