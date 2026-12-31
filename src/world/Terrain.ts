import * as T from "three";
import type { PhysicsWorld } from "../engine/PhysicsWorld";
export function seed(n: number) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function height(x: number, z: number) {
  const r = Math.hypot(x, z);
  return (
    Math.min(1, Math.max(0, (r - 9) / 14)) *
    (0.8 * Math.sin(x * 0.23 + z * 0.09) +
      1.2 * Math.sin(z * 0.16) +
      0.4 * Math.cos(x * 0.42 - z * 0.26) +
      0.12 * Math.sin(z * 1.25 + x * 0.88) +
      Math.max(0, r - 34) * 0.12) *
    Math.min(1, Math.abs(x) * 0.14)
  );
}
// Tileable value noise shared by the sky and stone surfaces.
export function stoneMap() {
  const size = 512,
    rand = seed(17),
    data = new Uint8Array(size * size * 4);
  const field = new Float32Array(size * size);
  for (let stride = 128; stride >= 1; stride /= 2) {
    const n = size / stride,
      lattice = Float32Array.from({ length: n * n }, () => rand() - 0.5);
    const sample = (x: number, y: number) => lattice[(x % n) + (y % n) * n];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = (x / stride) | 0,
          j = (y / stride) | 0,
          u = x / stride - i,
          v = y / stride - j;
        field[x + y * size] +=
          ((1 - v) * ((1 - u) * sample(i, j) + u * sample(i + 1, j)) +
            v * ((1 - u) * sample(i, j + 1) + u * sample(i + 1, j + 1))) *
          (0.55 + stride ** 0.25 * 0.23);
      }
  }
  field.forEach((v, i) => {
    const val = Math.min(255, Math.max(10, 152 + v * 69));
    data.set([val, val, val, 255], 4 * i);
  });
  const tex = new T.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
export function terrain(
  scene: T.Scene,
  map: T.Texture,
  physics?: PhysicsWorld,
) {
  const n = 150,
    geo = new T.PlaneGeometry(150, 150, n, n).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position,
    colors = [],
    data = new Float32Array(pos.count),
    rand = seed(7);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z);
    pos.setY(i, y);
    data[(i % (n + 1)) * (n + 1) + Math.floor(i / (n + 1))] = y;
    const dirt = Math.hypot(x, z) < 8 || Math.abs(x) < 2 + rand();
    const c = new T.Color(dirt ? 0x776552 : 0x586043).multiplyScalar(
      0.43 + rand() * 0.63 + 0.23 * Math.sin(x + z * 0.3),
    );
    colors.push(c.r, c.g, c.b);
    geo.attributes.uv.setXY(i, x / 4, z / 4);
  }
  geo.computeVertexNormals();
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const ground = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.11,
      vertexColors: true,
    }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  physics?.terrain(n, 150, data);
}
