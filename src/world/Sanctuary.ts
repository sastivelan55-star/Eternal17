import * as T from "three";
import type { Builder } from "./Builder";
export function sanctuary(b: Builder) {
  const world = !!b.physics,
    x = world ? 0 : 1.72,
    z = world ? -4 : 1.6,
    cx = world ? 0 : 2.74,
    cy = world ? 3.3 : 2.43,
    cz = world ? -8 : -2.1;
  const white = 0xffffff;
  // Broken annulus built from independent voussoirs.
  const delta = (Math.PI * 2) / 17;
  const wedge = new T.ExtrudeGeometry(
    new T.Shape()
      .absarc(0, 0, 3, 0, delta - 0.014, false)
      .absarc(0, 0, 2.47, delta - 0.014, 0, true),
    {
      depth: 0.47,
      bevelThickness: 0.03,
      bevelSize: 0.015,
      bevelSegments: 1,
      curveSegments: 8,
    },
  );
  for (let i = 0; i < 17; i++) {
    const angle = i * delta + 0.05,
      a = angle + delta / 2;
    const off = i === 2 ? 0.24 : i === 3 ? 0.11 : 0;
    b.add(
      wedge,
      b.stone,
      i % 2 ? 0x7b756a : 0x928b79,
      cx + off * Math.cos(a),
      cy + off * Math.sin(a),
      cz,
      1,
      1,
      1,
      0,
      0,
      angle,
    );
    const mark = (
      r: number,
      w: number,
      h: number,
      tilt: number,
      mat: T.Material,
    ) =>
      b.add(
        b.brick,
        mat,
        white,
        cx + (r + off) * Math.cos(a),
        cy + (r + off) * Math.sin(a),
        cz + 0.525,
        w,
        h,
        0.024,
        0,
        0,
        a + tilt,
      );
    mark(2.73, 0.32, 0.034, 0, b.gold);
    mark(2.73, 0.18, 0.028, 0, b.light);
    mark(2.73, 0.075, 0.075, 0.785, b.light);
    for (const tilt of [-0.66, 0.66]) mark(2.73, 0.2, 0.019, tilt, b.gold);
    if (world)
      b.physics?.box(
        cx + 2.74 * Math.cos(a),
        cy + 2.74 * Math.sin(a),
        cz + 0.22,
        0.73,
        0.72,
        0.48,
      );
  }
  for (const radius of [2.32, 2.4, 2.51, 2.94, 3.07]) {
    b.add(
      new T.TorusGeometry(
        radius,
        radius === 2.4 ? 0.035 : 0.015,
        6,
        128,
        0.91 * Math.PI * 2,
      ),
      radius === 2.32 ? b.light : b.gold,
      white,
      cx,
      cy,
      cz + 0.51,
      1,
      1,
      1,
      0,
      0,
      1.26,
    );
  }
  for (let i = 0; i < 3; i++) {
    b.add(
      b.column,
      b.stone,
      0x978976,
      x,
      0.085 + i * 0.15,
      z,
      3.65 - i * 0.54,
      0.19,
      3.65 - i * 0.54,
      0,
      0.1,
    );
  }
  b.add(b.rock, b.stone, 0x767671, x, 0.52, z, 2.08, 1.18, 1.58, 0, 0.4, 0.15);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    b.add(
      b.rock,
      b.stone,
      i % 3 ? 0x71726c : 0x485232,
      x + 0.84 * Math.sin(a),
      0.46,
      z + 0.64 * Math.cos(a),
      0.45,
      0.46,
      0.51,
      0.4,
      a,
      0.5,
    );
  }
  b.physics?.box(x, 0.54, z, 1.95, 1.08, 1.55);
  for (let i = 0; i < 3; i++)
    b.physics?.cylinder(x, 0.085 + i * 0.15, z, 0.19, (3.65 - i * 0.54) / 2);
  // Sword, with a tapered central fuller and split swept quillons.
  const silver = new T.MeshStandardMaterial({
    color: 0xc1dce2,
    roughness: 0.25,
    metalness: 0.36,
  });
  const piece = (
    points: number[][],
    mat: T.Material,
    depth: number,
    front = 0,
  ) => {
    const shape = new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)));
    b.add(
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        bevelSegments: 1,
      }),
      mat,
      white,
      x,
      0,
      z + front,
    );
  };
  piece(
    [
      [-0.066, 0.9],
      [-0.135, 2.52],
      [-0.19, 2.65],
      [0, 2.84],
      [0.19, 2.65],
      [0.135, 2.52],
      [0.066, 0.9],
    ],
    silver,
    0.065,
  );
  piece(
    [
      [0, 1.07],
      [-0.084, 2.59],
      [0, 2.71],
      [0.084, 2.59],
    ],
    b.stone,
    0.01,
    0.074,
  );
  piece(
    [
      [0, 1.18],
      [-0.014, 2.47],
      [0, 2.61],
      [0.014, 2.47],
    ],
    b.blue,
    0.007,
    0.091,
  );
  for (const side of [-1, 1]) {
    piece(
      [
        [0, 2.64],
        [0.38, 2.79],
        [0.69, 2.74],
        [0.51, 2.9],
        [0.23, 2.89],
        [0.09, 3.07],
        [0, 2.95],
      ].map(([u, v]) => [u * side, v]),
      b.gold,
      0.13,
    );
    piece(
      [
        [0, 2.7],
        [0.29, 2.85],
        [0.48, 2.84],
        [0.19, 2.79],
      ].map(([u, v]) => [u * side, v]),
      b.light,
      0.012,
      0.14,
    );
  }
  b.add(b.column, b.stone, 0x382a27, x, 3.23, z, 0.105, 0.69, 0.105);
  for (let i = 0; i < 11; i++)
    b.add(
      b.column,
      b.gold,
      white,
      x,
      2.94 + 0.06 * i,
      z,
      i % 10 ? 0.119 : 0.187,
      i % 10 ? 0.012 : 0.065,
      0.119,
    );
  const gem = new T.OctahedronGeometry();
  for (const [y, w] of [
    [2.82, 0.16],
    [3.72, 0.095],
  ]) {
    b.add(gem, b.gold, white, x, y, z + 0.1, w, w * 1.7, w);
    b.add(
      gem,
      b.blue,
      white,
      x,
      y,
      z + 0.1 + w * 0.76,
      w * 0.55,
      w * 0.93,
      w * 0.35,
    );
  }
  const glow = (y: number, power: number) => {
    const l = new T.PointLight(0x44bfff, power, 4, 1.8);
    l.position.set(x, y, z + 0.36);
    b.scene.add(l);
  };
  glow(1.25, 1.55);
  glow(2.8, 0.44);
  return new T.Vector3(x, 2.82, z + 0.29);
}
