import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WeaponDefinition } from "../types/index";
type Point = [number, number];
export function forge(d: WeaponDefinition) {
  const root = new T.Group();
  root.name = d.id;
  const twin = d.id === "twin_fangs",
    hammer = d.id === "earthbreaker",
    spear = d.id === "celestial_spear",
    divine = d.id === "divine_blade";
  const metal = (
    color: number,
    roughness = 0.38,
    metalness = 0.64,
    emissive = 0,
  ) => new T.MeshStandardMaterial({ color, roughness, metalness, emissive });
  const gold = metal(0xe2ae5f),
    bronze = metal(0x805636, 0.52),
    steel = metal(divine ? 0xfff6da : 0x94aab9, 0.31),
    edge = metal(0xe5f6ff, 0.24, 0.53),
    iron = metal(0x344554, 0.56),
    hide = metal(0x452823, 0.85, 0.05),
    wrap = metal(0x815140, 0.8, 0.1),
    jewel = metal(d.effects.color, 0.22, 0.15, d.effects.color),
    stone = metal(0x555352, 0.86, 0.1);
  for (const slot of d.sockets) {
    const side = slot.hand === "left" ? -1 : 1,
      pieces = new Map<T.Material, T.BufferGeometry[]>();
    function part(
      m: T.Material,
      g: T.BufferGeometry,
      x = 0,
      y = 0,
      z = 0,
      rz = 0,
      rx = 0,
    ) {
      const geo = g.index ? g.toNonIndexed() : g;
      geo.deleteAttribute("uv");
      geo.rotateX(rx).rotateZ(rz).translate(x, y, z);
      if (!pieces.has(m)) pieces.set(m, []);
      pieces.get(m)!.push(geo);
    }
    function plate(m: T.Material, p: Point[], depth: number, z = 0, b = 0.002) {
      const shape = new T.Shape(p.map(([x, y]) => new T.Vector2(x, y)));
      part(
        m,
        new T.ExtrudeGeometry(shape, {
          depth,
          bevelSize: b,
          bevelThickness: b,
          bevelSegments: 1,
        }),
        0,
        0,
        z - depth / 2,
      );
    }
    function rod(
      m: T.Material,
      r: number,
      start: number,
      end: number,
      top = r,
    ) {
      part(
        m,
        new T.CylinderGeometry(top, r, end - start, 12),
        0,
        (start + end) / 2,
      );
    }
    function cord(m: T.Material, a: Point, b: Point, r: number, z: number) {
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      part(
        m,
        new T.CylinderGeometry(r, r, Math.hypot(dx, dy), 6),
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        z,
        -Math.atan2(dx, dy),
      );
    }
    function line(m: T.Material, p: Point[], r: number, z: number) {
      for (let i = 1; i < p.length; i++) cord(m, p[i - 1], p[i], r, z);
    }
    function gem(
      m: T.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
    ) {
      part(m, new T.OctahedronGeometry(1).scale(w, h, w * 0.7), x, y, z);
    }
    function band(y: number, r = 0.027) {
      rod(bronze, r, y - 0.012, y + 0.012);
      rod(gold, r + 0.002, y - 0.005, y + 0.005);
    }
    function grip(a: number, b: number, r: number) {
      rod(hide, r, a, b);
      for (let i = a + 0.01; i < b - 0.006; i += 0.017)
        part(
          wrap,
          new T.TorusGeometry(r, 0.0026, 4, 12),
          0,
          i,
          0,
          0.27,
          Math.PI / 2,
        );
      band(a, r + 0.004);
      band(b, r + 0.004);
    }
    function blade(rows: [number, number, number][], dark = false) {
      for (const s of [-1, 1]) {
        const p = (n: number): Point[] =>
          rows.map(([y, x, w]) => [x + n * s * w, y]);
        const strip = (m: T.Material, a: number, b: number, z: number) =>
          plate(m, [...p(a), ...p(b).reverse()], z, 0, 0.00035);
        strip(edge, 0.77, 1, 0.007);
        strip(dark ? iron : s === 1 ? steel : edge, 0.18, 0.78, 0.012);
        strip(dark ? steel : iron, 0, 0.19, 0.016);
      }
      for (const z of [-0.009, 0.009])
        line(
          gold,
          rows.slice(0, -1).map(([y, x]) => [x, y]),
          0.0017,
          z,
        );
    }
    if (hammer || spear) {
      const a = spear ? -0.62 : -0.19,
        b = spear ? 1.12 : 0.93,
        r = spear ? 0.019 : 0.028;
      rod(spear ? iron : hide, r, a, b);
      grip(-0.11, 0.16, r + 0.003);
      grip(0.32, 0.52, r + 0.002);
      for (let i = a + 0.035; i < b; i += 0.154) band(i, r + 0.004);
      for (let i = 0; i < 6; i++) {
        const t = (i * Math.PI) / 3;
        part(
          gold,
          new T.CylinderGeometry(0.002, 0.002, b - 0.55, 5),
          Math.cos(t) * r,
          (b + 0.55) / 2,
          Math.sin(t) * r,
        );
      }
      rod(gold, r * 0.1, a - 0.07, a, r * 1.28);
    } else {
      const a = twin ? -0.095 : divine ? -0.166 : -0.135;
      grip(a, 0.1, twin ? 0.017 : 0.022);
      gem(gold, 0, a - 0.008, 0, 0.034, 0.04);
      gem(jewel, 0, a - 0.012, 0.019, 0.016, 0.021);
    }
    if (hammer) {
      const block = (w: number, h: number, c: number): Point[] => [
        [-w + c, 0.94 - h],
        [w - c, 0.94 - h],
        [w, 0.94 - h + c],
        [w, 0.94 + h - c],
        [w - c, 0.94 + h],
        [-w + c, 0.94 + h],
        [-w, 0.94 + h - c],
        [-w, 0.94 - h + c],
      ];
      plate(iron, block(0.32, 0.168, 0.042), 0.225, 0, 0.013);
      plate(bronze, block(0.28, 0.135, 0.035), 0.242, 0, 0.009);
      plate(stone, block(0.256, 0.116, 0.022), 0.262, 0, 0.004);
      for (const s of [-1, 1]) {
        const cap: Point[] = [
          [0.25, 0.795],
          [0.35, 0.75],
          [0.399, 0.79],
          [0.399, 1.09],
          [0.35, 1.13],
          [0.25, 1.085],
        ];
        plate(
          iron,
          cap.map(([x, y]) => [x * s, y]),
          0.286,
          0,
          0.012,
        );
        for (const x of [0.257, 0.286, 0.373])
          plate(
            x === 0.373 ? steel : gold,
            [
              [s * x, 0.782],
              [s * (x + 0.014), 0.79],
              [s * (x + 0.014), 1.091],
              [s * x, 1.098],
            ],
            0.308,
          );
        for (const z of [-1, 1]) {
          line(
            jewel,
            [
              [0, 0.95],
              [s * 0.1, 0.897],
              [s * 0.14, 0.933],
              [s * 0.18, 0.878],
              [s * 0.247, 0.858],
            ],
            0.004,
            z * 0.137,
          );
          line(
            gold,
            [
              [s * 0.07, 0.97],
              [s * 0.157, 1.036],
              [s * 0.218, 0.97],
              [s * 0.166, 0.923],
            ],
            0.007,
            z * 0.137,
          );
          for (const x of [0.14, 0.21])
            gem(bronze, s * x, 0.85, z * 0.136, 0.016, 0.016);
        }
      }
      rod(bronze, 0.062, 0.67, 0.812, 0.085);
      for (let j = 0; j < 4; j++) band(0.666 + j * 0.034, 0.071);
      for (const z of [-0.14, 0.14]) {
        gem(gold, 0, 0.94, z, 0.11, 0.18);
        gem(iron, 0, 0.94, z * 1.23, 0.083, 0.134);
        gem(jewel, 0, 0.94, z * 1.52, 0.042, 0.079);
      }
    } else if (twin) {
      blade(
        [
          [0.09, 0, 0.029],
          [0.18, 0.002 * side, 0.041],
          [0.27, 0.006 * side, 0.037],
          [0.36, 0.025 * side, 0.033],
          [0.43, 0.064 * side, 0.023],
          [0.48, 0.106 * side, 0.0006],
        ],
        true,
      );
      for (const z of [-0.012, 0.012]) {
        for (let j = 0; j < 5; j++) {
          const y = 0.142 + j * 0.036,
            x = side * j * j * 0.0007;
          line(
            jewel,
            [
              [x, y],
              [x + side * 0.019, y + 0.028],
              [x, y + 0.017],
            ],
            0.00165,
            z,
          );
        }
      }
      for (const s of [-1, 1])
        plate(
          gold,
          [
            [0, 0.062],
            [0.076 * s, 0.107],
            [0.094 * s, 0.161],
            [0.054 * s, 0.13],
            [0, 0.106],
          ],
          0.026,
        );
      gem(jewel, 0, 0.106, 0.02, 0.019, 0.028);
    } else {
      const y = spear ? 1.105 : 0.102,
        tip = slot.tip[1],
        w = spear ? 0.067 : divine ? 0.078 : 0.052;
      blade([
        [y, 0, w * 0.55],
        [y + 0.09, 0, w],
        [y + 0.15, 0, w * 0.77],
        [tip - 0.16, 0, w * 0.71],
        [tip - 0.11, 0.002, w * 0.62],
        [tip - 0.097, 0, w * 0.69],
        [tip, 0, 0.0005],
      ]);
      const scale = spear ? 0.57 : divine ? 1.17 : 1;
      for (const s of [-1, 1]) {
        const wing = (p: Point[], m: T.Material, h: number) =>
          plate(
            m,
            p.map(([x, v]) => [x * s * scale, y + v * scale]),
            h,
          );
        wing(
          [
            [0, -0.047],
            [0.092, -0.011],
            [0.171, -0.005],
            [0.217, 0.067],
            [0.165, 0.035],
            [0.094, 0.029],
            [0.047, 0.065],
            [0, 0.041],
          ],
          gold,
          0.043,
        );
        wing(
          [
            [0, -0.034],
            [0.094, 0.002],
            [0.16, 0.007],
            [0.195, 0.042],
            [0.152, 0.019],
            [0.079, 0.017],
            [0, 0.026],
          ],
          iron,
          0.048,
        );
        wing(
          [
            [0.02, 0.014],
            [0.107, 0.077],
            [0.14, 0.15],
            [0.088, 0.107],
            [0.031, 0.054],
          ],
          bronze,
          0.029,
        );
        for (const z of [-0.019, 0.019])
          line(
            gold,
            [
              [s * 0.021, y + 0.03],
              [s * 0.09 * scale, y + 0.09 * scale],
              [s * 0.137 * scale, y + 0.146 * scale],
            ],
            0.003,
            z,
          );
        if (divine)
          for (let j = 0; j < 3; j++)
            gem(
              jewel,
              s * (0.103 - 0.009 * j),
              0.343 + 0.14 * j,
              0,
              0.016,
              0.058,
            );
      }
      for (const z of [-1, 1]) {
        gem(gold, 0, y + 0.022, z * 0.029, 0.053, 0.102);
        gem(iron, 0, y + 0.022, z * 0.048, 0.041, 0.077);
        gem(jewel, 0, y + 0.022, z * 0.067, 0.022, 0.05);
        for (let j = 0; j < (spear ? 3 : 8); j++) {
          const c = y + 0.149 + j * 0.046;
          line(
            j % 3 === 0 ? jewel : gold,
            [
              [-0.016, c + 0.026],
              [0, c],
              [0.016, c + 0.026],
              [0, c + 0.017],
              [-0.016, c + 0.026],
            ],
            0.0019,
            z * 0.011,
          );
        }
      }
      if (spear) {
        rod(gold, 0.028, 0.935, 1.115, 0.035);
        for (let j = 0; j < 3; j++) band(0.946 + 0.032 * j, 0.037);
        const fabric = metal(0x792e36, 0.89, 0.04);
        plate(
          fabric,
          [
            [0, 1.037],
            [-0.088, 0.99],
            [-0.116, 0.86],
            [-0.215, 0.728],
            [-0.172, 0.74],
            [-0.182, 0.696],
            [-0.072, 0.835],
            [-0.04, 0.951],
            [0, 0.975],
          ],
          0.007,
        );
        line(
          gold,
          [
            [-0.02, 1.013],
            [-0.073, 0.98],
            [-0.098, 0.853],
            [-0.187, 0.748],
          ],
          0.003,
          0.008,
        );
      }
    }
    const gripNode = new T.Group();
    gripNode.name = slot.hand;
    gripNode.userData = { ...slot };
    for (const [m, geos] of pieces) {
      const merged = mergeGeometries(geos);
      const mesh = new T.Mesh(merged, m);
      mesh.castShadow = true;
      gripNode.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    root.add(gripNode);
  }
  return root;
}
