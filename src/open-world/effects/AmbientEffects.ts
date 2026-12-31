import * as T from "three";
import { SeededRng } from "../core/WorldSeed";

export class AmbientEffects {
  readonly group = new T.Group();
  private fireflies: T.Points;
  private dustAndLeaves: T.Points;
  private corruptionSparks: T.Points;
  private fireflyBase: Float32Array;
  private dustBase: Float32Array;
  private corruptBase: Float32Array;
  private time = 0;
  private readonly count = 160;

  constructor(scene: T.Scene) {
    this.group.name = "AetheriaAmbientEffects";
    const rng = new SeededRng(617);

    const makeLayer = (color: number, size: number, spreadY: number) => {
      const base = new Float32Array(this.count * 3);
      for (let i = 0; i < this.count; i++) {
        base[i * 3] = (rng.next() - 0.5) * 42;
        base[i * 3 + 1] = 0.6 + rng.next() * spreadY;
        base[i * 3 + 2] = (rng.next() - 0.5) * 42;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(base), 3));
      const pts = new T.Points(
        geo,
        new T.PointsMaterial({
          color,
          size,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      pts.frustumCulled = false;
      this.group.add(pts);
      return { pts, base };
    };

    const ff = makeLayer(0xc8e878, 0.16, 4.5);
    this.fireflies = ff.pts;
    this.fireflyBase = ff.base;

    const dl = makeLayer(0xffdfa2, 0.12, 8.0);
    this.dustAndLeaves = dl.pts;
    this.dustBase = dl.base;

    const cs = makeLayer(0xa52b32, 0.2, 10.0);
    this.corruptionSparks = cs.pts;
    this.corruptBase = cs.base;
    this.corruptionSparks.visible = false;

    scene.add(this.group);
  }

  update(
    dt: number,
    playerPos: T.Vector3,
    windX: number,
    windZ: number,
    corruption: number,
    particleScale: number,
    wildlifeFactor: number,
  ): void {
    this.time += dt;
    const drawLimit = Math.floor(this.count * Math.min(1, particleScale));

    // Fireflies centered near Jack, fading out under high corruption
    this.fireflies.visible = wildlifeFactor > 0.1;
    this.fireflies.geometry.setDrawRange(0, Math.floor(drawLimit * wildlifeFactor));
    this.fireflies.position.set(playerPos.x, playerPos.y, playerPos.z);
    const ffAttr = this.fireflies.geometry.attributes.position as T.BufferAttribute;
    for (let i = 0; i < drawLimit; i++) {
      ffAttr.setXYZ(
        i,
        this.fireflyBase[i * 3] + Math.sin(this.time * 1.4 + i) * 0.7,
        this.fireflyBase[i * 3 + 1] + Math.cos(this.time * 1.8 + i * 0.5) * 0.35,
        this.fireflyBase[i * 3 + 2] + Math.cos(this.time * 1.2 + i) * 0.7,
      );
    }
    ffAttr.needsUpdate = true;

    // Floating dust & drifting leaves
    this.dustAndLeaves.geometry.setDrawRange(0, drawLimit);
    this.dustAndLeaves.position.set(playerPos.x, playerPos.y, playerPos.z);
    const dlAttr = this.dustAndLeaves.geometry.attributes.position as T.BufferAttribute;
    for (let i = 0; i < drawLimit; i++) {
      const drift = (this.time * 0.7 + i * 0.13) % 10;
      dlAttr.setXYZ(
        i,
        this.dustBase[i * 3] + Math.sin(this.time + i) * 0.6 + windX * drift * 0.35,
        Math.max(0.2, this.dustBase[i * 3 + 1] - drift * 0.45),
        this.dustBase[i * 3 + 2] + windZ * drift * 0.35,
      );
    }
    dlAttr.needsUpdate = true;

    // Crimson ash / corruption sparks (Stages 2..7)
    this.corruptionSparks.visible = corruption > 0.1;
    if (this.corruptionSparks.visible) {
      this.corruptionSparks.geometry.setDrawRange(0, Math.floor(drawLimit * corruption));
      this.corruptionSparks.position.set(playerPos.x, playerPos.y, playerPos.z);
      const csAttr = this.corruptionSparks.geometry.attributes.position as T.BufferAttribute;
      for (let i = 0; i < drawLimit; i++) {
        const rise = (this.time * 1.5 + i * 0.2) % 9;
        csAttr.setXYZ(
          i,
          this.corruptBase[i * 3] + Math.sin(this.time * 2 + i) * 0.5,
          0.3 + rise,
          this.corruptBase[i * 3 + 2] + Math.cos(this.time * 1.7 + i) * 0.5,
        );
      }
      csAttr.needsUpdate = true;
    }
  }

  dispose(): void {
    [this.fireflies, this.dustAndLeaves, this.corruptionSparks].forEach((p) => {
      p.geometry.dispose();
      (p.material as T.Material).dispose();
    });
    this.group.removeFromParent();
  }
}
