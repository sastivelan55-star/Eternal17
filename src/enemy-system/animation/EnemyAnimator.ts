import * as T from "three";
import type { EnemyEntity } from "../core/EnemyEntity";
import type { CreatureRigInstance } from "../creatures/CreatureRigUtils";

export class EnemyAnimator {
  private time = 0;

  update(dt: number, entity: EnemyEntity, rig: CreatureRigInstance): void {
    this.time += dt * entity.bb.animationTimeScale;
    const t = this.time;
    const bb = entity.bb;
    const j = rig.joints;

    // Reset root rotation/position sync (interpolated world transform)
    rig.root.position.set(bb.position.x, bb.position.y, bb.position.z);
    rig.root.rotation.set(0, bb.yaw, bb.bank);
    rig.root.visible = !bb.vanished;

    // Sync destructible armour visibility
    if (rig.armourMeshes) {
      for (const [id, mesh] of Object.entries(rig.armourMeshes)) {
        mesh.visible = !bb.brokenArmour.has(id as never);
      }
    }

    // Sync destructible / exposed weak point pulse
    if (rig.weakPointMeshes) {
      const exposed = new Set(entity.weakness.getExposedWeakPoints(bb.state));
      for (const w of bb.exposedWeakPoints) exposed.add(w);
      for (const [id, mesh] of Object.entries(rig.weakPointMeshes)) {
        const destroyed = bb.destroyedWeakPoints.has(id as never);
        mesh.visible = !destroyed;
        if (!destroyed) {
          let base = mesh.userData.baseScale as T.Vector3 | undefined;
          if (!base) {
            base = mesh.scale.clone();
            mesh.userData.baseScale = base;
          }
          const pulse = exposed.has(id as never)
            ? 1.15 + Math.sin(t * 9) * 0.18
            : 1.0;
          mesh.scale.copy(base).multiplyScalar(pulse);
        }
      }
    }

    // Defeat collapse pose
    if (bb.state === "defeated") {
      const collapse = Math.min(1, bb.stateElapsed * 2.2);
      rig.root.rotation.x = collapse * 1.25;
      rig.root.position.y -= collapse * 0.35;
      return;
    }

    const attackPhase = bb.attackSubPhase;
    const speed = Math.hypot(bb.velocity.x, bb.velocity.z);
    const moving = speed > 0.35;
    const running = speed > entity.def.stats.walkSpeed * 1.12;

    switch (entity.def.id) {
      case "hollow_beast":
        this.animateHollowBeast(
          t,
          j,
          bb.animationClip,
          attackPhase,
          moving,
          running,
        );
        break;
      case "stone_guardian":
        this.animateStoneGuardian(t, j, bb.animationClip, attackPhase, moving);
        break;
      case "shadow_walker":
        this.animateShadowWalker(
          t,
          j,
          bb.animationClip,
          attackPhase,
          moving,
          running,
        );
        break;
      case "venom_queen":
        this.animateVenomQueen(t, entity, rig, bb.animationClip, attackPhase);
        break;
      case "fallen_seraph":
        this.animateFallenSeraph(
          t,
          entity,
          j,
          bb.animationClip,
          attackPhase,
          moving,
        );
        break;
      case "forgotten_reflection":
        this.animateReflection(
          t,
          j,
          bb.animationClip,
          attackPhase,
          moving,
          running,
        );
        break;
    }
  }

  private animateHollowBeast(
    t: number,
    j: Record<string, T.Object3D>,
    clip: string,
    attackPhase: string,
    moving: boolean,
    running: boolean,
  ): void {
    const freq = running ? 11.5 : 6.8;
    const amp = moving ? (running ? 0.65 : 0.38) : 0.04;
    if (j.Body) {
      j.Body.position.y =
        clip === "Stalk"
          ? 0.72
          : 0.88 +
            Math.sin(t * (moving ? freq * 2 : 2.2)) * (moving ? 0.05 : 0.02);
      j.Body.rotation.x =
        clip === "Howl"
          ? -0.35
          : clip === "Leap" && attackPhase === "prepare"
            ? 0.25
            : clip === "Leap" && attackPhase === "active"
              ? -0.22
              : clip === "Stagger"
                ? 0.2
                : 0;
    }
    if (j.Neck) {
      j.Neck.rotation.x =
        clip === "Howl"
          ? -0.68
          : clip === "Bite" && attackPhase === "active"
            ? 0.42
            : Math.sin(t * 2.2) * 0.06;
    }
    if (j.Jaw) {
      j.Jaw.rotation.x =
        clip === "Howl" || (clip === "Bite" && attackPhase !== "recovery")
          ? 0.48
          : 0.05 + Math.sin(t * 2.2) * 0.03;
    }
    if (j.Tail1) j.Tail1.rotation.y = Math.sin(t * 4.5) * 0.22;
    if (j.Tail2) j.Tail2.rotation.y = Math.sin(t * 4.5 - 0.6) * 0.26;

    // Genuine quadrupedal diagonal / bounding leg phasing
    const phases: [string, number][] = [
      ["FrontLeft", 0],
      ["BackRight", running ? Math.PI + 0.35 : 0.2],
      ["FrontRight", running ? 0.45 : Math.PI],
      ["BackLeft", running ? Math.PI + 0.75 : Math.PI + 0.2],
    ];
    for (const [prefix, phase] of phases) {
      const hip = j[`${prefix}Hip`];
      const knee = j[`${prefix}Knee`];
      if (hip) {
        if (
          clip === "DoubleClaw" &&
          prefix.startsWith("Front") &&
          attackPhase === "active"
        ) {
          hip.rotation.x = -0.95 + Math.sin(t * 18) * 0.45;
        } else {
          hip.rotation.x = Math.sin(t * freq + phase) * amp;
        }
      }
      if (knee) {
        knee.rotation.x = Math.max(0, Math.cos(t * freq + phase)) * amp * 0.8;
      }
    }
  }

  private animateStoneGuardian(
    t: number,
    j: Record<string, T.Object3D>,
    clip: string,
    attackPhase: string,
    moving: boolean,
  ): void {
    const stepFreq = 3.2;
    const stride = moving ? Math.sin(t * stepFreq) : 0;
    if (j.Pelvis) {
      j.Pelvis.position.y = 1.55 + Math.abs(stride) * 0.06;
      j.Pelvis.rotation.z = moving ? stride * 0.06 : 0;
    }
    if (j.Torso) {
      j.Torso.rotation.x =
        clip === "TitanSlam" && attackPhase === "active"
          ? 0.42
          : clip === "ShieldCharge"
            ? 0.28
            : clip === "Stagger"
              ? -0.22
              : Math.sin(t * 1.5) * 0.03;
      j.Torso.rotation.y =
        clip === "MountainSweep" && attackPhase === "active"
          ? Math.sin(t * 11) * 0.95
          : moving
            ? -stride * 0.1
            : 0;
    }
    if (j.RightShoulder) {
      j.RightShoulder.rotation.x =
        clip === "TitanSlam" || clip === "EarthFracture"
          ? attackPhase === "prepare" || attackPhase === "telegraph"
            ? -1.65
            : attackPhase === "active"
              ? 0.65
              : 0.15
          : moving
            ? -stride * 0.25
            : -0.15 + Math.sin(t * 1.5) * 0.04;
      j.RightShoulder.rotation.z = clip === "MountainSweep" ? 0.9 : 0.08;
    }
    if (j.LeftShoulder) {
      j.LeftShoulder.rotation.x =
        clip === "ShieldCharge" ? -0.85 : moving ? stride * 0.22 : -0.1;
      j.LeftShoulder.rotation.y = clip === "ShieldCharge" ? 0.5 : 0;
    }
    if (j.LeftLeg) j.LeftLeg.rotation.x = moving ? stride * 0.42 : 0;
    if (j.RightLeg) j.RightLeg.rotation.x = moving ? -stride * 0.42 : 0;
  }

  private animateShadowWalker(
    t: number,
    j: Record<string, T.Object3D>,
    clip: string,
    attackPhase: string,
    moving: boolean,
    running: boolean,
  ): void {
    const freq = running ? 9.5 : 5.5;
    const amp = moving ? (running ? 0.72 : 0.42) : 0.03;
    if (j.Hips) {
      j.Hips.position.y =
        clip === "Stalk"
          ? 0.85
          : 1.0 + Math.sin(t * freq * 2) * (moving ? 0.04 : 0.015);
    }
    if (j.Chest) {
      j.Chest.rotation.x = clip === "Stalk" ? 0.36 : running ? 0.25 : 0.08;
      j.Chest.rotation.y =
        (clip === "ShadowCut" || clip === "SilentExecution") &&
        attackPhase === "active"
          ? Math.sin(t * 18) * 0.75
          : Math.sin(t * freq) * 0.12;
    }
    if (j.Cloak)
      j.Cloak.rotation.x =
        0.12 + (running ? 0.45 : 0.08) + Math.sin(t * 4) * 0.06;
    if (j.RightArm) {
      j.RightArm.rotation.x =
        attackPhase === "active"
          ? -1.15
          : attackPhase === "prepare"
            ? 0.45
            : -0.35 - Math.sin(t * freq) * amp;
    }
    if (j.LeftArm) {
      j.LeftArm.rotation.x =
        attackPhase === "active" ? -0.95 : -0.35 + Math.sin(t * freq) * amp;
    }
    if (j.LeftLeg) j.LeftLeg.rotation.x = Math.sin(t * freq) * amp;
    if (j.RightLeg) j.RightLeg.rotation.x = -Math.sin(t * freq) * amp;
  }

  private animateVenomQueen(
    t: number,
    entity: EnemyEntity,
    rig: CreatureRigInstance,
    clip: string,
    attackPhase: string,
  ): void {
    const segs = entity.movement.segments;
    const objects = rig.segmentObjects;
    if (!objects || objects.length === 0) return;

    // Position each segment in local space relative to root (which sits at segment 0)
    const rootPos = entity.bb.position;
    const cos = Math.cos(-entity.bb.yaw);
    const sin = Math.sin(-entity.bb.yaw);

    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      if (i === 0) {
        obj.position.set(0, 1.35 + Math.sin(t * 2.4) * 0.08, 0);
        if (clip === "SerpentStrike" && attackPhase === "active")
          obj.position.z = -0.85;
        continue;
      }
      const seg = segs[i];
      if (!seg) continue;
      const dx = seg.position.x - rootPos.x;
      const dy = seg.position.y - rootPos.y;
      const dz = seg.position.z - rootPos.z;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const slither = Math.sin(t * 4.2 - i * 0.65) * 0.22;
      const tailSweep =
        clip === "TailSweep" && attackPhase === "active"
          ? Math.sin(t * 10) * (i * 0.28)
          : 0;
      obj.position.set(
        lx + slither + tailSweep,
        Math.max(0.28, dy + 0.55 - i * 0.025),
        lz,
      );
    }

    if (rig.joints.Jaw) {
      rig.joints.Jaw.rotation.x =
        clip === "VenomSpit" || clip === "SerpentStrike"
          ? 0.52
          : 0.08 + Math.sin(t * 2.2) * 0.04;
    }
  }

  private animateFallenSeraph(
    t: number,
    entity: EnemyEntity,
    j: Record<string, T.Object3D>,
    clip: string,
    attackPhase: string,
    moving: boolean,
  ): void {
    const flying = !entity.bb.flightDisabled && !entity.bb.grounded;
    const wingBeat = flying ? Math.sin(t * 6.5) : Math.sin(t * 1.8) * 0.15;

    if (j.LeftWingRoot) {
      j.LeftWingRoot.rotation.z = flying
        ? -0.3 + wingBeat * 0.55
        : -0.65 + wingBeat;
      j.LeftWingRoot.rotation.y =
        clip === "WingBlade" && attackPhase === "active" ? -0.95 : -0.18;
    }
    if (j.RightWingRoot) {
      j.RightWingRoot.rotation.z = flying
        ? 0.3 - wingBeat * 0.55
        : 0.65 - wingBeat;
      j.RightWingRoot.rotation.y =
        clip === "WingBlade" && attackPhase === "active" ? 0.95 : 0.18;
    }
    if (j.RightArm) {
      j.RightArm.rotation.x =
        clip === "CelestialDive" && attackPhase === "active"
          ? -1.45
          : clip === "BrokenLight"
            ? -0.9
            : -0.3 + Math.sin(t * 2.5) * 0.08;
    }
    if (j.LeftLeg)
      j.LeftLeg.rotation.x = flying
        ? 0.28
        : moving
          ? Math.sin(t * 5.2) * 0.45
          : 0;
    if (j.RightLeg)
      j.RightLeg.rotation.x = flying
        ? 0.42
        : moving
          ? -Math.sin(t * 5.2) * 0.45
          : 0;
  }

  private animateReflection(
    t: number,
    j: Record<string, T.Object3D>,
    clip: string,
    attackPhase: string,
    moving: boolean,
    running: boolean,
  ): void {
    const freq = running ? 8.8 : 5.2;
    const amp = moving ? (running ? 0.68 : 0.38) : 0.02;
    if (j.Chest) {
      j.Chest.rotation.x = running ? 0.18 : 0.04;
      j.Chest.rotation.y =
        attackPhase === "active"
          ? Math.sin(t * 15) * 0.75
          : clip === "Defend"
            ? -0.35
            : 0;
    }
    if (j.Mantle) {
      j.Mantle.rotation.x =
        0.08 + (running ? 0.4 : 0.04) + Math.sin(t * 3.5) * 0.05;
    }
    if (j.RightArm) {
      j.RightArm.rotation.x =
        clip === "Defend"
          ? -0.95
          : attackPhase === "prepare"
            ? -1.35
            : attackPhase === "active"
              ? 0.45
              : -0.25 - Math.sin(t * freq) * amp;
    }
    if (j.LeftArm) j.LeftArm.rotation.x = -0.2 + Math.sin(t * freq) * amp;
    if (j.LeftLeg) j.LeftLeg.rotation.x = Math.sin(t * freq) * amp;
    if (j.RightLeg) j.RightLeg.rotation.x = -Math.sin(t * freq) * amp;
  }
}
