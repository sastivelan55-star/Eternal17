import * as T from "three";
import { AETHERIA_RIVER } from "../core/WorldRegistry";
import type { WorldEventBus } from "../core/WorldEvents";
import type { HeightMap } from "../terrain/HeightMap";
import type { Vec3 } from "../types";
import { createWaterMaterial, type WaterShaderController } from "./WaterShader";

export interface WaterZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  surfaceY: number;
}

export class WaterWorldSystem {
  readonly group = new T.Group();
  private riverMat: WaterShaderController;
  private poolMat: WaterShaderController;
  private waterfallMat: WaterShaderController;
  private waterZones: WaterZone[] = [];
  private splashParticles: T.Points;
  private splashPositions: Float32Array;
  private splashTimer = 0;
  private time = 0;

  constructor(
    scene: T.Scene,
    private readonly heightMap: HeightMap,
    private readonly events?: WorldEventBus,
  ) {
    this.group.name = "AetheriaWater";
    this.riverMat = createWaterMaterial(0x4b8795, 0x1b3d4a, 0.8);
    this.poolMat = createWaterMaterial(0x528d96, 0x163544, 0.76);
    this.waterfallMat = createWaterMaterial(0x95c7d6, 0x3b6f82, 0.74);

    this.buildRiverRibbon();
    this.buildLakesAndPools();
    this.buildWaterfalls();

    // Water splash / mist particles
    this.splashPositions = new Float32Array(90 * 3);
    const sGeo = new T.BufferGeometry();
    sGeo.setAttribute(
      "position",
      new T.BufferAttribute(this.splashPositions, 3),
    );
    this.splashParticles = new T.Points(
      sGeo,
      new T.PointsMaterial({
        color: 0xd9eef5,
        size: 0.22,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.splashParticles.visible = false;
    this.group.add(this.splashParticles);

    scene.add(this.group);
  }

  private buildRiverRibbon(): void {
    const pts = AETHERIA_RIVER.points;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const halfW = AETHERIA_RIVER.width * 0.65;

    let totalLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const prev = pts[Math.max(0, i - 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;

      if (i > 0)
        totalLen += Math.hypot(curr.x - pts[i - 1].x, curr.z - pts[i - 1].z);
      const groundY = this.heightMap.sampleHeight(curr.x, curr.z);
      const waterY = groundY + 1.15;

      positions.push(curr.x - nx * halfW, waterY, curr.z - nz * halfW);
      positions.push(curr.x + nx * halfW, waterY, curr.z + nz * halfW);
      uvs.push(0, totalLen * 0.1, 1, totalLen * 0.1);

      if (i > 0) {
        const b = (i - 1) * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      this.waterZones.push({
        id: `river_${i}`,
        x: curr.x,
        z: curr.z,
        radius: halfW + 2,
        surfaceY: waterY,
      });
    }

    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();

    const mesh = new T.Mesh(geo, this.riverMat.material);
    mesh.name = "SilverRiver";
    this.group.add(mesh);
  }

  private buildLakesAndPools(): void {
    const pools: { id: string; x: number; y: number; z: number; r: number }[] =
      [
        { id: "sunken_temple_basin", x: 138, y: 1.38, z: 36, r: 34 },
        {
          id: "mirror_sanctuary_pool",
          x: 42,
          y: this.heightMap.sampleHeight(42, -242) + 0.12,
          z: -242,
          r: 10.5,
        },
        { id: "crystal_cavern_lake", x: -228, y: -14.1, z: -158, r: 18 },
        {
          id: "forest_spring",
          x: -152,
          y: this.heightMap.sampleHeight(-152, -26) + 0.25,
          z: -26,
          r: 11,
        },
      ];

    for (const p of pools) {
      const geo = new T.CircleGeometry(p.r, 36).rotateX(-Math.PI / 2);
      const mesh = new T.Mesh(geo, this.poolMat.material);
      mesh.position.set(p.x, p.y, p.z);
      mesh.name = p.id;
      this.group.add(mesh);
      this.waterZones.push({
        id: p.id,
        x: p.x,
        z: p.z,
        radius: p.r,
        surfaceY: p.y,
      });
    }
  }

  private buildWaterfalls(): void {
    const falls: {
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      ry: number;
    }[] = [
      {
        x: -154,
        y: this.heightMap.sampleHeight(-154, -30) + 5.5,
        z: -30,
        w: 4.2,
        h: 11,
        ry: 0.4,
      },
      { x: 158, y: 7.5, z: 24, w: 5.5, h: 12, ry: -0.9 },
      { x: 240, y: 21, z: -248, w: 6.0, h: 18, ry: -0.6 },
    ];
    for (const f of falls) {
      const geo = new T.PlaneGeometry(f.w, f.h, 4, 8);
      const mesh = new T.Mesh(geo, this.waterfallMat.material);
      mesh.position.set(f.x, f.y, f.z);
      mesh.rotation.y = f.ry;
      this.group.add(mesh);
    }
  }

  sampleWaterAt(pos: Vec3): {
    inWater: boolean;
    depth: number;
    surfaceY: number;
  } {
    for (const z of this.waterZones) {
      const d = Math.hypot(pos.x - z.x, pos.z - z.z);
      if (d <= z.radius && Math.abs(pos.y - z.surfaceY) < 2.2) {
        const depth = Math.max(0, z.surfaceY - pos.y);
        if (depth > 0.04) return { inWater: true, depth, surfaceY: z.surfaceY };
      }
    }
    return { inWater: false, depth: 0, surfaceY: pos.y };
  }

  update(
    dt: number,
    playerPos: Vec3,
    playerMoving: boolean,
    windScale: number,
    corruption: number,
  ): void {
    this.time += dt;
    this.riverMat.update(this.time, windScale, corruption);
    this.poolMat.update(this.time * 0.85, windScale, corruption);
    this.waterfallMat.update(this.time * 2.2, windScale, corruption);

    const wCheck = this.sampleWaterAt(playerPos);
    if (wCheck.inWater && playerMoving) {
      this.splashTimer = 0.25;
      this.events?.emit("WaterEntered", {
        position: { ...playerPos },
        depth: wCheck.depth,
      });
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * Math.PI * 2;
        const r = 0.35 + ((i * 7) % 10) * 0.07;
        this.splashPositions[i * 3] = playerPos.x + Math.cos(a) * r;
        this.splashPositions[i * 3 + 1] =
          wCheck.surfaceY + 0.08 + (i % 5) * 0.07;
        this.splashPositions[i * 3 + 2] = playerPos.z + Math.sin(a) * r;
      }
      this.splashParticles.geometry.attributes.position.needsUpdate = true;
    }

    if (this.splashTimer > 0) {
      this.splashTimer = Math.max(0, this.splashTimer - dt);
      this.splashParticles.visible = true;
    } else {
      this.splashParticles.visible = false;
    }
  }

  dispose(): void {
    this.riverMat.dispose();
    this.poolMat.dispose();
    this.waterfallMat.dispose();
    this.group.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        if (o instanceof T.Points && o.material instanceof T.Material)
          o.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
