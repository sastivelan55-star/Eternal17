import type { EnemyBlackboard } from "../core/EnemyBlackboard";
import type { EnemyDefinition, Vec3Like } from "../types";
import type { EnemyNavigation } from "../navigation/EnemyNavigation";

export interface SerpentineSegment {
  position: Vec3Like;
  yaw: number;
}

export class EnemyMovement {
  readonly segments: SerpentineSegment[] = [];
  private phaseTime = 0;

  constructor(
    private readonly def: EnemyDefinition,
    private readonly nav: EnemyNavigation,
  ) {
    if (def.locomotion === "serpentine") {
      const count = 11;
      for (let i = 0; i < count; i++) {
        this.segments.push({
          position: { x: 0, y: 0, z: i * 0.72 },
          yaw: 0,
        });
      }
    }
  }

  resetSegments(origin: Vec3Like, yaw: number): void {
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    for (let i = 0; i < this.segments.length; i++) {
      const d = i * 0.72;
      const sx = origin.x + backX * d;
      const sz = origin.z + backZ * d;
      this.segments[i] = {
        position: { x: sx, y: this.nav.sampleGroundHeight(sx, sz), z: sz },
        yaw,
      };
    }
  }

  step(
    dt: number,
    bb: EnemyBlackboard,
    desiredTarget: Vec3Like | null,
    desiredSpeed: number,
    faceTarget: Vec3Like | null,
    neighbors: readonly { position: Vec3Like; radius: number }[],
    arenaRadius = 68,
  ): void {
    this.phaseTime += dt;
    bb.previousPosition = { ...bb.position };

    if (bb.state === "defeated") {
      bb.velocity = { x: 0, y: 0, z: 0 };
      return;
    }

    // Path recalculation & stuck detection
    bb.pathRecalcTimer = Math.max(0, bb.pathRecalcTimer - dt);
    if (desiredTarget && desiredSpeed > 0.05) {
      if (bb.pathRecalcTimer <= 0 || bb.path.length === 0) {
        bb.path = this.nav.findPath(
          bb.position,
          desiredTarget,
          this.def.dimensions.radius,
        );
        bb.pathIndex = 0;
        bb.pathRecalcTimer = 0.45;
      }
    } else {
      bb.path = [];
      bb.pathIndex = 0;
    }

    let moveGoal: Vec3Like | null = desiredTarget;
    if (bb.path.length > 0 && bb.pathIndex < bb.path.length) {
      const wp = bb.path[bb.pathIndex];
      const wpDist = Math.hypot(wp.x - bb.position.x, wp.z - bb.position.z);
      if (
        wpDist < Math.max(0.75, this.def.dimensions.radius * 0.9) &&
        bb.pathIndex < bb.path.length - 1
      ) {
        bb.pathIndex++;
      }
      moveGoal = bb.path[bb.pathIndex];
    }

    let dirX = 0;
    let dirZ = 0;
    if (moveGoal && desiredSpeed > 0.05) {
      const dx = moveGoal.x - bb.position.x;
      const dz = moveGoal.z - bb.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.12) {
        const steered = this.nav.computeAvoidanceSteering(
          bb.position,
          dx / dist,
          dz / dist,
          this.def.dimensions.radius,
          neighbors,
        );
        dirX = steered.x;
        dirZ = steered.z;
      }
    } else if (neighbors.length > 0) {
      const sep = this.nav.computeAvoidanceSteering(
        bb.position,
        0,
        0,
        this.def.dimensions.radius,
        neighbors,
      );
      dirX = sep.x * 0.35;
      dirZ = sep.z * 0.35;
    }

    // Serpentine lateral slither modulation
    const speed = desiredSpeed;
    if (this.def.locomotion === "serpentine" && speed > 0.1) {
      const perpX = -dirZ;
      const perpZ = dirX;
      const slither = Math.sin(this.phaseTime * 4.2) * 0.28;
      dirX += perpX * slither;
      dirZ += perpZ * slither;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;
    }

    const vx = dirX * speed;
    const vz = dirZ * speed;
    const nextX = Math.max(
      -arenaRadius,
      Math.min(arenaRadius, bb.position.x + vx * dt),
    );
    const nextZ = Math.max(
      -arenaRadius,
      Math.min(arenaRadius, bb.position.z + vz * dt),
    );

    const resolved = this.nav.resolveObstacleCollisions(
      { x: nextX, y: bb.position.y, z: nextZ },
      this.def.dimensions.radius,
    );

    const groundY = this.nav.sampleGroundHeight(resolved.x, resolved.z);

    // Slope restriction check (non-aerial)
    if (this.def.locomotion !== "aerial" && !bb.burrowed) {
      const heightDiff = groundY - bb.position.y;
      const horizStep = Math.hypot(
        resolved.x - bb.position.x,
        resolved.z - bb.position.z,
      );
      if (horizStep > 0.01 && heightDiff / horizStep > 1.15) {
        // Steep cliff: keep previous horizontal position
        resolved.x = bb.position.x;
        resolved.z = bb.position.z;
      }
    }

    // Aerial elevation & banking
    let finalY = groundY;
    if (this.def.locomotion === "aerial" && !bb.flightDisabled) {
      const isGroundedRecover =
        bb.state === "recover" || bb.state === "stagger";
      const targetAlt = isGroundedRecover
        ? 0.05
        : bb.state === "prepare_attack" &&
            bb.activeAttack?.id === "celestial_dive"
          ? 4.6
          : bb.state === "chase" ||
              bb.state === "circle" ||
              bb.state === "retreat"
            ? 2.4 + Math.sin(this.phaseTime * 2.1) * 0.28
            : 1.5 + Math.sin(this.phaseTime * 1.8) * 0.2;
      const altLerp = Math.min(1, dt * (isGroundedRecover ? 5.2 : 2.6));
      bb.altitude = bb.altitude + (targetAlt - bb.altitude) * altLerp;
      finalY = groundY + bb.altitude;
      bb.grounded = bb.altitude < 0.25;
    } else if (bb.burrowed) {
      finalY = groundY - 1.35;
      bb.grounded = false;
    } else {
      bb.altitude = 0;
      bb.grounded = true;
    }

    bb.position = { x: resolved.x, y: finalY, z: resolved.z };
    bb.velocity = {
      x: (bb.position.x - bb.previousPosition.x) / Math.max(1e-4, dt),
      y: (bb.position.y - bb.previousPosition.y) / Math.max(1e-4, dt),
      z: (bb.position.z - bb.previousPosition.z) / Math.max(1e-4, dt),
    };

    // Turn smoothly towards faceTarget or movement direction (avoid uncontrolled spinning)
    let targetYaw = bb.yaw;
    if (faceTarget) {
      const fx = faceTarget.x - bb.position.x;
      const fz = faceTarget.z - bb.position.z;
      if (fx * fx + fz * fz > 0.01) {
        targetYaw = Math.atan2(-fx, -fz);
      }
    } else if (Math.hypot(vx, vz) > 0.2) {
      targetYaw = Math.atan2(-vx, -vz);
    }

    const diff = Math.atan2(
      Math.sin(targetYaw - bb.yaw),
      Math.cos(targetYaw - bb.yaw),
    );
    const maxTurn = this.def.stats.turnRate * dt;
    const appliedTurn = Math.max(-maxTurn, Math.min(maxTurn, diff));
    bb.yaw += appliedTurn;

    if (this.def.locomotion === "aerial" && !bb.flightDisabled) {
      const desiredBank = Math.max(-0.45, Math.min(0.45, -appliedTurn * 4.5));
      bb.bank += (desiredBank - bb.bank) * Math.min(1, dt * 6);
    } else {
      bb.bank *= Math.max(0, 1 - dt * 8);
    }

    // Stuck detection & recovery
    if (desiredSpeed > 0.4 && moveGoal) {
      const moved = Math.hypot(
        bb.position.x - bb.lastProgressPosition.x,
        bb.position.z - bb.lastProgressPosition.z,
      );
      if (moved < 0.08 * dt * 6) {
        bb.stuckTimer += dt;
        if (bb.stuckTimer > 1.2) {
          // Sidestep around obstacle and force fresh path
          bb.circleDirection = bb.circleDirection === 1 ? -1 : 1;
          bb.pathRecalcTimer = 0;
          bb.stuckTimer = 0;
          bb.lastProgressPosition = { ...bb.position };
        }
      } else {
        bb.stuckTimer = 0;
        bb.lastProgressPosition = { ...bb.position };
      }
    } else {
      bb.stuckTimer = 0;
      bb.lastProgressPosition = { ...bb.position };
    }

    // Serpentine body chain following
    if (this.segments.length > 0) {
      this.segments[0].position = { ...bb.position };
      this.segments[0].yaw = bb.yaw;
      const segSpacing = 0.72;
      for (let i = 1; i < this.segments.length; i++) {
        const prev = this.segments[i - 1].position;
        const curr = this.segments[i].position;
        const dx = curr.x - prev.x;
        const dz = curr.z - prev.z;
        const dist = Math.hypot(dx, dz) || 1e-4;
        const nx = prev.x + (dx / dist) * segSpacing;
        const nz = prev.z + (dz / dist) * segSpacing;
        const ny = bb.burrowed
          ? this.nav.sampleGroundHeight(nx, nz) - 1.35
          : this.nav.sampleGroundHeight(nx, nz);
        this.segments[i].position = { x: nx, y: ny, z: nz };
        this.segments[i].yaw = Math.atan2(-(prev.x - nx), -(prev.z - nz));
      }
    }
  }
}
