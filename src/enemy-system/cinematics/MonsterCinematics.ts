import * as T from "three";
import type { EnemyId, Vec3Like } from "../types";

export interface MonsterCinematicScript {
  enemyId: EnemyId;
  title: string;
  subtitle: string;
  duration: number;
  buildCameraPose: (
    tNorm: number,
    anchor: Vec3Like,
    yaw: number,
  ) => { position: T.Vector3; lookAt: T.Vector3 };
}

export const MONSTER_CINEMATICS: Record<EnemyId, MonsterCinematicScript> = {
  hollow_beast: {
    enemyId: "hollow_beast",
    title: "THE HOLLOW BEAST",
    subtitle: "Corrupted Guardian of the Whispering Forest",
    duration: 4.8,
    buildCameraPose: (u, anchor, yaw) => {
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const sideX = Math.cos(yaw);
      const sideZ = -Math.sin(yaw);
      const pos = new T.Vector3(
        anchor.x + fwdX * (5.8 - u * 1.9) + sideX * (2.4 - u * 1.2),
        anchor.y + 0.65 + u * 0.85,
        anchor.z + fwdZ * (5.8 - u * 1.9) + sideZ * (2.4 - u * 1.2),
      );
      const lookAt = new T.Vector3(anchor.x, anchor.y + 0.9, anchor.z);
      return { position: pos, lookAt };
    },
  },
  stone_guardian: {
    enemyId: "stone_guardian",
    title: "THE STONE GUARDIAN",
    subtitle: "Awakened Colossus of the Shattered Gates",
    duration: 5.5,
    buildCameraPose: (u, anchor, yaw) => {
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const pos = new T.Vector3(
        anchor.x + fwdX * (8.5 - u * 1.5) + Math.sin(u * 1.2) * 1.8,
        anchor.y + 0.7 + u * 2.6,
        anchor.z + fwdZ * (8.5 - u * 1.5),
      );
      const lookAt = new T.Vector3(
        anchor.x,
        anchor.y + 1.2 + u * 1.4,
        anchor.z,
      );
      return { position: pos, lookAt };
    },
  },
  shadow_walker: {
    enemyId: "shadow_walker",
    title: "THE SHADOW WALKER",
    subtitle: "Executioner of the Forbidden Archive",
    duration: 5.0,
    buildCameraPose: (u, anchor, yaw) => {
      const angle = yaw + (u - 0.5) * 1.6;
      const dist = 5.4 - u * 1.2;
      const pos = new T.Vector3(
        anchor.x - Math.sin(angle) * dist,
        anchor.y + 1.5 + Math.sin(u * Math.PI) * 0.4,
        anchor.z - Math.cos(angle) * dist,
      );
      const lookAt = new T.Vector3(anchor.x, anchor.y + 1.35, anchor.z);
      return { position: pos, lookAt };
    },
  },
  venom_queen: {
    enemyId: "venom_queen",
    title: "THE VENOM QUEEN",
    subtitle: "Corrupted Matriarch of the Sunken Temple",
    duration: 5.8,
    buildCameraPose: (u, anchor, yaw) => {
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const sideX = Math.cos(yaw);
      const sideZ = -Math.sin(yaw);
      const pos = new T.Vector3(
        anchor.x + fwdX * 7.8 + sideX * Math.cos(u * Math.PI) * 3.0,
        anchor.y + 0.6 + u * 2.1,
        anchor.z + fwdZ * 7.8 + sideZ * Math.cos(u * Math.PI) * 3.0,
      );
      const lookAt = new T.Vector3(
        anchor.x,
        anchor.y + 0.8 + u * 0.9,
        anchor.z,
      );
      return { position: pos, lookAt };
    },
  },
  fallen_seraph: {
    enemyId: "fallen_seraph",
    title: "THE FALLEN SERAPH",
    subtitle: "Broken Wing of Sealed Elysara",
    duration: 6.2,
    buildCameraPose: (u, anchor, yaw) => {
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const pos = new T.Vector3(
        anchor.x + fwdX * (7.2 - u * 1.2),
        anchor.y + 4.4 - u * 2.6,
        anchor.z + fwdZ * (7.2 - u * 1.2),
      );
      const lookAt = new T.Vector3(
        anchor.x,
        anchor.y + 3.2 - u * 1.6,
        anchor.z,
      );
      return { position: pos, lookAt };
    },
  },
  forgotten_reflection: {
    enemyId: "forgotten_reflection",
    title: "THE FORGOTTEN REFLECTION",
    subtitle: "The Vessel Who Surrendered to Despair",
    duration: 6.5,
    buildCameraPose: (u, anchor, yaw) => {
      const angle = yaw + Math.PI * (0.22 - u * 0.36);
      const dist = 4.6 - u * 0.8;
      const pos = new T.Vector3(
        anchor.x - Math.sin(angle) * dist,
        anchor.y + 1.25 + u * 0.25,
        anchor.z - Math.cos(angle) * dist,
      );
      const lookAt = new T.Vector3(anchor.x, anchor.y + 1.25, anchor.z);
      return { position: pos, lookAt };
    },
  },
};

export class MonsterCinematicPlayer {
  active = false;
  elapsed = 0;
  currentScript: MonsterCinematicScript | null = null;
  anchor: Vec3Like = { x: 0, y: 0, z: 0 };
  yaw = 0;
  private onComplete?: () => void;

  start(
    enemyId: EnemyId,
    anchor: Vec3Like,
    yaw: number,
    onComplete?: () => void,
  ): MonsterCinematicScript {
    const script = MONSTER_CINEMATICS[enemyId];
    this.active = true;
    this.elapsed = 0;
    this.currentScript = script;
    this.anchor = { ...anchor };
    this.yaw = yaw;
    this.onComplete = onComplete;
    return script;
  }

  skip(): void {
    if (!this.active) return;
    this.finish();
  }

  update(dt: number, camera: T.PerspectiveCamera): boolean {
    if (!this.active || !this.currentScript) return false;
    this.elapsed += dt;
    const u = Math.min(1, this.elapsed / this.currentScript.duration);
    const pose = this.currentScript.buildCameraPose(u, this.anchor, this.yaw);
    camera.position.copy(pose.position);
    camera.lookAt(pose.lookAt);
    if (u >= 1) {
      this.finish();
    }
    return true;
  }

  private finish(): void {
    this.active = false;
    const cb = this.onComplete;
    this.onComplete = undefined;
    this.currentScript = null;
    cb?.();
  }
}
