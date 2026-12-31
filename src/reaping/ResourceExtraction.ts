export interface ExtractionNode {
  id: string;
  regionId: string;
  kind: "forest" | "crystal" | "mine" | "river" | "monument" | "village" | "divine";
  position: { x: number; y: number; z: number };
  depleted: number; // 0..1
}

export class ResourceExtraction {
  readonly nodes: ExtractionNode[] = [
    { id: "ext_village", regionId: "dawnfall_village", kind: "village", position: { x: 0, y: 4.5, z: 72 }, depleted: 0 },
    { id: "ext_forest", regionId: "whispering_forest", kind: "forest", position: { x: -118, y: 8, z: 12 }, depleted: 0 },
    { id: "ext_river", regionId: "dawnfall_village", kind: "river", position: { x: -24, y: 3, z: 54 }, depleted: 0 },
    { id: "ext_caverns", regionId: "crystal_caverns", kind: "crystal", position: { x: -188, y: 18.5, z: -152 }, depleted: 0 },
    { id: "ext_mountains", regionId: "shattered_mountains", kind: "mine", position: { x: -140, y: 26, z: -156 }, depleted: 0 },
    { id: "ext_temple", regionId: "sunken_temple", kind: "monument", position: { x: 138, y: 2, z: 36 }, depleted: 0 },
    { id: "ext_ashen", regionId: "ashen_battlefield", kind: "divine", position: { x: 12, y: 8.5, z: -132 }, depleted: 0 },
  ];

  active = false;
  elapsed = 0;
  readonly duration = 12.0;

  start(): void {
    this.active = true;
    this.elapsed = 0;
    for (const n of this.nodes) n.depleted = 0;
  }

  update(dt: number): number {
    if (!this.active) return 0;
    this.elapsed = Math.min(this.duration, this.elapsed + dt);
    const progress = this.elapsed / this.duration;
    for (const n of this.nodes) n.depleted = progress;
    if (progress >= 1) this.active = false;
    return progress;
  }

  restore(): void {
    this.active = false;
    this.elapsed = 0;
    for (const n of this.nodes) n.depleted = 0;
  }
}
