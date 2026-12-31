import type { NoiseEvent, Vec3Like } from "../types";

export interface MemoryUpdateResult {
  hasTarget: boolean;
  targetLost: boolean;
  lastKnownPosition: Vec3Like | null;
  searchWaypoints: Vec3Like[];
}

export class EnemyMemory {
  lastKnownPosition: Vec3Like | null = null;
  lastHeardPosition: Vec3Like | null = null;
  memoryRemaining = 0;
  readonly maxMemoryDuration: number;
  searchPoints: Vec3Like[] = [];
  searchIndex = 0;

  constructor(maxMemoryDuration: number) {
    this.maxMemoryDuration = maxMemoryDuration;
  }

  recordVisualContact(position: Vec3Like): void {
    this.lastKnownPosition = { ...position };
    this.memoryRemaining = this.maxMemoryDuration;
    this.searchPoints = [];
    this.searchIndex = 0;
  }

  recordNoise(noise: NoiseEvent): void {
    this.lastHeardPosition = { ...noise.position };
    if (!this.lastKnownPosition) {
      this.lastKnownPosition = { ...noise.position };
    }
    this.memoryRemaining = Math.max(
      this.memoryRemaining,
      this.maxMemoryDuration * 0.65,
    );
    this.generateSearchPattern(noise.position);
  }

  generateSearchPattern(center: Vec3Like, radius = 4.0): void {
    this.searchPoints = [
      { ...center },
      { x: center.x + radius, y: center.y, z: center.z },
      { x: center.x - radius * 0.7, y: center.y, z: center.z + radius * 0.7 },
      { x: center.x - radius * 0.7, y: center.y, z: center.z - radius * 0.7 },
    ];
    this.searchIndex = 0;
  }

  nextSearchPoint(): Vec3Like | null {
    if (this.searchPoints.length === 0) return null;
    if (this.searchIndex >= this.searchPoints.length) return null;
    const pt = this.searchPoints[this.searchIndex];
    this.searchIndex += 1;
    return pt;
  }

  update(dt: number, currentlyVisible: boolean): MemoryUpdateResult {
    if (currentlyVisible) {
      return {
        hasTarget: true,
        targetLost: false,
        lastKnownPosition: this.lastKnownPosition,
        searchWaypoints: this.searchPoints,
      };
    }

    if (this.memoryRemaining > 0) {
      this.memoryRemaining = Math.max(0, this.memoryRemaining - dt);
      if (this.memoryRemaining === 0) {
        this.lastKnownPosition = null;
        this.lastHeardPosition = null;
        this.searchPoints = [];
        this.searchIndex = 0;
        return {
          hasTarget: false,
          targetLost: true,
          lastKnownPosition: null,
          searchWaypoints: [],
        };
      }
      if (this.lastKnownPosition && this.searchPoints.length === 0) {
        this.generateSearchPattern(this.lastKnownPosition);
      }
      return {
        hasTarget: true,
        targetLost: false,
        lastKnownPosition: this.lastKnownPosition,
        searchWaypoints: this.searchPoints,
      };
    }

    return {
      hasTarget: false,
      targetLost: false,
      lastKnownPosition: null,
      searchWaypoints: [],
    };
  }

  reset(): void {
    this.lastKnownPosition = null;
    this.lastHeardPosition = null;
    this.memoryRemaining = 0;
    this.searchPoints = [];
    this.searchIndex = 0;
  }
}
