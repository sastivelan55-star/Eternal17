import * as T from "three";
import { HeightMap } from "../terrain/HeightMap";

export class WorldLOD {
  readonly horizonRing: T.Mesh;

  constructor(scene: T.Scene, heightMap: HeightMap) {
    // Low-resolution distant terrain skirt covering R = 260..460 m so horizon peaks remain visible
    const geo = new T.RingGeometry(235, 470, 96, 8).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = heightMap.sampleHeight(x, z);
      pos.setY(i, h - 1.5);
      c.setHex(z < -180 ? 0x2c2226 : h > 22 ? 0x4d5258 : 0x3b4938);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.computeVertexNormals();
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));

    this.horizonRing = new T.Mesh(
      geo,
      new T.MeshLambertMaterial({ vertexColors: true }),
    );
    this.horizonRing.name = "AetheriaDistantHorizon";
    scene.add(this.horizonRing);
  }

  dispose(): void {
    this.horizonRing.removeFromParent();
    this.horizonRing.geometry.dispose();
    (this.horizonRing.material as T.Material).dispose();
  }
}
