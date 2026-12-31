import * as T from "three";
import { height, seed } from "./Terrain";
import type { Builder } from "./Builder";
// Crossed cards retain fine twig silhouettes without one mesh per branch.
export function pine(seedValue: number) {
  const r = seed(seedValue);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.lineCap = "round";
  function line(
    x: number,
    y: number,
    u: number,
    v: number,
    w: number,
    c: number,
  ) {
    ctx.strokeStyle = "rgb(" + c + "," + c + "," + c + ")";
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  for (let i = 0; i < 170; i++) {
    const y = 820 - i * 4.77,
      dir = i % 2 ? 1 : -1;
    const width = (0.1 + r() * 0.18) * y * dir;
    const slope = 0.15 + r() * 0.46;
    const light = 64 + r() * 95;
    line(
      256,
      y,
      256 + width,
      y + slope * Math.abs(width),
      1 + y * 0.005,
      light,
    );
    for (let j = 0; j < 27; j++) {
      const t = r(),
        x = 256 + width * t,
        v = y + t * slope * Math.abs(width);
      const length = (0.012 + r() * 0.058) * y;
      const endX = x + length * dir,
        endY = v + length * (r() * 1.9 - 0.53);
      line(x, v, endX, endY, 0.7 + y * 0.003, light);
      for (let k = 0; k < 9; k++) {
        const u = k / 9,
          p = T.MathUtils.lerp(x, endX, u),
          q = T.MathUtils.lerp(v, endY, u);
        line(
          p,
          q,
          p + dir * (3 + r() * 12),
          q + 12 - r() * 24,
          1 + r() * 2,
          light + r() * 60,
        );
      }
    }
  }
  const tex = new T.CanvasTexture(canvas);
  return new T.MeshBasicMaterial({
    map: tex,
    alphaTest: 0.43,
    side: T.DoubleSide,
  });
}
export function undergrowth(b: Builder) {
  const r = seed(288);
  const spray = new T.BufferGeometry(),
    v: number[] = [];
  for (let j = 0; j < 13; j++) {
    const a = r() * 6.28,
      x = Math.sin(a),
      z = Math.cos(a),
      h = 0.25 + r() * 0.76;
    v.push(
      0,
      0,
      0,
      0.4 * x + 0.085 * z,
      h * 0.79,
      0.4 * z - 0.085 * x,
      0.7 * x,
      h,
      0.7 * z,
      0,
      0,
      0,
      0.7 * x,
      h,
      0.7 * z,
      0.4 * x - 0.085 * z,
      h * 0.79,
      0.4 * z + 0.085 * x,
    );
  }
  spray.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  spray.computeVertexNormals();
  const flower = new T.OctahedronGeometry();
  for (let i = 0; i < 1680; i++) {
    const z = r() * 50 - 24,
      x = (1.73 + r() ** 1.8 * 11) * (r() < 0.5 ? 1 : -1);
    if (
      (b.physics && Math.hypot(x, z) < 7.8) ||
      (!b.physics && Math.hypot(x - 1.72, z - 1.6) < 1.55)
    )
      continue;
    const y = height(x, z),
      h = 0.16 + r() ** 2 * 0.64;
    b.add(
      spray,
      b.leaf,
      r() < 0.5 ? 0x566636 : 0x344624,
      x,
      y - 0.05,
      z,
      h,
      h,
      h,
      0,
      r() * 5,
    );
    if (i % 4 === 0)
      for (let k = 0; k < 4; k++)
        b.add(
          flower,
          b.leaf,
          i % 8 ? 0xc28d34 : 0xb89c83,
          x + (r() - 0.5) * h * 0.8,
          y + h * (0.65 + r() * 0.32),
          z + r() * h * 0.4,
          0.037,
          0.052,
          0.037,
        );
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 65; i++) {
      const x = (b.physics ? 8.8 : 7.3) * side + (r() - 0.5) * 2,
        z = -1 - r() * 7;
      const count = 4 + Math.floor(14 * r() ** 3);
      for (let j = 0; j < count; j++) {
        b.add(
          spray,
          b.leaf,
          0x394627,
          x + Math.sin(j * 0.46) * 0.15,
          8.24 - j * 0.18,
          z,
          0.34,
          0.35,
          0.34,
          0,
          r() * 5,
          3,
        );
      }
    }
}
