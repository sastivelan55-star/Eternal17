import type { NavigationAdapter } from "../adapters/contracts";
import type { ObstacleVolume, Vec3Like, WaypointNode } from "../types";

export class SpatialHashGrid<T extends { position: Vec3Like }> {
  private cells = new Map<string, T[]>();

  constructor(private readonly cellSize = 6) {}

  private key(x: number, z: number): string {
    return `${Math.floor(x / this.cellSize)},${Math.floor(z / this.cellSize)}`;
  }

  clear(): void {
    this.cells.clear();
  }

  insert(item: T): void {
    const k = this.key(item.position.x, item.position.z);
    let list = this.cells.get(k);
    if (!list) {
      list = [];
      this.cells.set(k, list);
    }
    list.push(item);
  }

  queryRadius(center: Vec3Like, radius: number): T[] {
    const span = Math.ceil(radius / this.cellSize);
    const cx = Math.floor(center.x / this.cellSize);
    const cz = Math.floor(center.z / this.cellSize);
    const rSq = radius * radius;
    const out: T[] = [];
    for (let ix = cx - span; ix <= cx + span; ix++) {
      for (let iz = cz - span; iz <= cz + span; iz++) {
        const list = this.cells.get(`${ix},${iz}`);
        if (!list) continue;
        for (const item of list) {
          const dx = item.position.x - center.x;
          const dz = item.position.z - center.z;
          if (dx * dx + dz * dz <= rSq) out.push(item);
        }
      }
    }
    return out;
  }
}

export class EnemyNavigation {
  private waypointMap = new Map<string, WaypointNode>();
  private staticObstacles: readonly ObstacleVolume[] = [];
  private waypoints: readonly WaypointNode[] = [];

  constructor(private readonly adapter: NavigationAdapter) {
    this.refreshEnvironment();
  }

  refreshEnvironment(): void {
    this.staticObstacles = this.adapter.getObstacles();
    this.waypoints = this.adapter.getWaypoints();
    this.waypointMap.clear();
    for (const wp of this.waypoints) {
      this.waypointMap.set(wp.id, wp);
    }
  }

  sampleGroundHeight(x: number, z: number): number {
    return this.adapter.sampleTerrainHeight(x, z);
  }

  isWalkable(x: number, z: number, radius: number, maxSlopeDeg = 46): boolean {
    if (!this.adapter.isPositionWalkable(x, z, radius, maxSlopeDeg))
      return false;
    return !this.collidesWithObstacle(x, z, radius);
  }

  collidesWithObstacle(x: number, z: number, radius: number): boolean {
    for (const obs of this.staticObstacles) {
      if (!obs.blocksMovement) continue;
      if (obs.kind === "cylinder") {
        const r = (obs.radius ?? 0.5) + radius;
        const dx = x - obs.position.x;
        const dz = z - obs.position.z;
        if (dx * dx + dz * dz < r * r) return true;
      } else {
        const ext = obs.halfExtents ?? { x: 0.5, y: 1, z: 0.5 };
        const closestX = Math.max(
          obs.position.x - ext.x,
          Math.min(x, obs.position.x + ext.x),
        );
        const closestZ = Math.max(
          obs.position.z - ext.z,
          Math.min(z, obs.position.z + ext.z),
        );
        const dx = x - closestX;
        const dz = z - closestZ;
        if (dx * dx + dz * dz < radius * radius) return true;
      }
    }
    return false;
  }

  resolveObstacleCollisions(pos: Vec3Like, radius: number): Vec3Like {
    let x = pos.x;
    let z = pos.z;
    for (const obs of this.staticObstacles) {
      if (!obs.blocksMovement) continue;
      if (obs.kind === "cylinder") {
        const minDist = (obs.radius ?? 0.5) + radius;
        const dx = x - obs.position.x;
        const dz = z - obs.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minDist) {
          const nx = dist > 1e-4 ? dx / dist : 1;
          const nz = dist > 1e-4 ? dz / dist : 0;
          x = obs.position.x + nx * minDist;
          z = obs.position.z + nz * minDist;
        }
      } else {
        const ext = obs.halfExtents ?? { x: 0.5, y: 1, z: 0.5 };
        const minX = obs.position.x - ext.x;
        const maxX = obs.position.x + ext.x;
        const minZ = obs.position.z - ext.z;
        const maxZ = obs.position.z + ext.z;
        const cx = Math.max(minX, Math.min(x, maxX));
        const cz = Math.max(minZ, Math.min(z, maxZ));
        const dx = x - cx;
        const dz = z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            // Inside AABB: push along shallowest axis
            const px = Math.min(Math.abs(x - minX), Math.abs(maxX - x));
            const pz = Math.min(Math.abs(z - minZ), Math.abs(maxZ - z));
            if (px < pz) {
              x =
                Math.abs(x - minX) < Math.abs(maxX - x)
                  ? minX - radius
                  : maxX + radius;
            } else {
              z =
                Math.abs(z - minZ) < Math.abs(maxZ - z)
                  ? minZ - radius
                  : maxZ + radius;
            }
          }
        }
      }
    }
    return { x, y: pos.y, z };
  }

  hasDirectClearance(from: Vec3Like, to: Vec3Like, radius: number): boolean {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return true;
    const steps = Math.max(2, Math.ceil(dist / Math.max(0.45, radius)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = from.x + dx * t;
      const sz = from.z + dz * t;
      if (this.collidesWithObstacle(sx, sz, radius * 0.9)) return false;
    }
    return true;
  }

  findPath(start: Vec3Like, goal: Vec3Like, radius: number): Vec3Like[] {
    if (this.hasDirectClearance(start, goal, radius)) {
      return [{ ...goal, y: this.sampleGroundHeight(goal.x, goal.z) }];
    }
    if (this.waypoints.length === 0) {
      return [{ ...goal, y: this.sampleGroundHeight(goal.x, goal.z) }];
    }

    const startNode = this.findNearestReachableWaypoint(start, radius);
    const goalNode = this.findNearestReachableWaypoint(goal, radius);
    if (!startNode || !goalNode) {
      return [{ ...goal, y: this.sampleGroundHeight(goal.x, goal.z) }];
    }
    if (startNode.id === goalNode.id) {
      return [
        { ...startNode.position },
        { ...goal, y: this.sampleGroundHeight(goal.x, goal.z) },
      ];
    }

    // A* search on the lightweight waypoint graph
    const open = new Set<string>([startNode.id]);
    const cameFrom = new Map<string, string>();
    const gScore = new Map<string, number>([[startNode.id, 0]]);
    const fScore = new Map<string, number>([
      [
        startNode.id,
        Math.hypot(
          goalNode.position.x - startNode.position.x,
          goalNode.position.z - startNode.position.z,
        ),
      ],
    ]);

    while (open.size > 0) {
      let currentId = "";
      let bestF = Infinity;
      for (const id of open) {
        const f = fScore.get(id) ?? Infinity;
        if (f < bestF) {
          bestF = f;
          currentId = id;
        }
      }
      if (currentId === goalNode.id) {
        const pts: Vec3Like[] = [];
        let cur: string | undefined = currentId;
        while (cur) {
          const n = this.waypointMap.get(cur);
          if (n) pts.unshift({ ...n.position });
          cur = cameFrom.get(cur);
        }
        pts.push({ ...goal, y: this.sampleGroundHeight(goal.x, goal.z) });
        return pts;
      }

      open.delete(currentId);
      const current = this.waypointMap.get(currentId);
      if (!current) continue;

      for (const neighborId of current.neighbors) {
        const neighbor = this.waypointMap.get(neighborId);
        if (!neighbor) continue;
        const stepCost = Math.hypot(
          neighbor.position.x - current.position.x,
          neighbor.position.z - current.position.z,
        );
        const tentativeG = (gScore.get(currentId) ?? Infinity) + stepCost;
        if (tentativeG < (gScore.get(neighborId) ?? Infinity)) {
          cameFrom.set(neighborId, currentId);
          gScore.set(neighborId, tentativeG);
          fScore.set(
            neighborId,
            tentativeG +
              Math.hypot(
                goalNode.position.x - neighbor.position.x,
                goalNode.position.z - neighbor.position.z,
              ),
          );
          open.add(neighborId);
        }
      }
    }

    return [{ ...goal, y: this.sampleGroundHeight(goal.x, goal.z) }];
  }

  private findNearestReachableWaypoint(
    pos: Vec3Like,
    radius: number,
  ): WaypointNode | null {
    let best: WaypointNode | null = null;
    let bestScore = Infinity;
    for (const wp of this.waypoints) {
      const dist = Math.hypot(wp.position.x - pos.x, wp.position.z - pos.z);
      const clearPenalty = this.hasDirectClearance(pos, wp.position, radius)
        ? 0
        : 18;
      const score = dist + clearPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = wp;
      }
    }
    return best;
  }

  computeAvoidanceSteering(
    position: Vec3Like,
    desiredDirX: number,
    desiredDirZ: number,
    radius: number,
    neighbors: readonly { position: Vec3Like; radius: number }[],
  ): { x: number; z: number } {
    let steerX = desiredDirX;
    let steerZ = desiredDirZ;

    // Obstacle repulsion ahead
    const lookAhead = radius + 1.4;
    const probeX = position.x + desiredDirX * lookAhead;
    const probeZ = position.z + desiredDirZ * lookAhead;
    for (const obs of this.staticObstacles) {
      if (!obs.blocksMovement) continue;
      const obsRadius =
        obs.kind === "cylinder"
          ? (obs.radius ?? 0.6)
          : Math.max(obs.halfExtents?.x ?? 0.6, obs.halfExtents?.z ?? 0.6);
      const dx = probeX - obs.position.x;
      const dz = probeZ - obs.position.z;
      const dist = Math.hypot(dx, dz);
      const avoidDist = obsRadius + radius + 0.7;
      if (dist < avoidDist && dist > 1e-4) {
        const push = ((avoidDist - dist) / avoidDist) * 1.45;
        steerX += (dx / dist) * push;
        steerZ += (dz / dist) * push;
      }
    }

    // Separation from nearby enemies
    for (const other of neighbors) {
      const dx = position.x - other.position.x;
      const dz = position.z - other.position.z;
      const dist = Math.hypot(dx, dz);
      const minSep = radius + other.radius + 0.55;
      if (dist < minSep && dist > 1e-4) {
        const push = ((minSep - dist) / minSep) * 1.85;
        steerX += (dx / dist) * push;
        steerZ += (dz / dist) * push;
      }
    }

    const len = Math.hypot(steerX, steerZ);
    if (len < 1e-5) return { x: 0, z: 0 };
    return { x: steerX / len, z: steerZ / len };
  }

  findValidTeleportPosition(
    anchor: Vec3Like,
    preferredDistance: number,
    entityRadius: number,
    anglesRad: readonly number[],
  ): Vec3Like | null {
    for (const angle of anglesRad) {
      const tx = anchor.x + Math.sin(angle) * preferredDistance;
      const tz = anchor.z + Math.cos(angle) * preferredDistance;
      if (this.isWalkable(tx, tz, entityRadius + 0.25)) {
        const ty = this.sampleGroundHeight(tx, tz);
        return { x: tx, y: ty, z: tz };
      }
    }
    return null;
  }
}
