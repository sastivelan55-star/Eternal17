import * as T from "three";
type Point = [number, number, number];
type Ring = [number, number, number, number?, number?];
type Deform = (p: T.Vector3, u: number, row: number) => void;
// Author in bind-space metres. The neutral character looks down -Z.
export function createJack() {
  const root = new T.Group();
  root.name = "Jack";
  const bones: T.Bone[] = [],
    origins: Record<string, T.Vector3> = {};
  function bone(name: string, parent: string, x: number, y: number, z = 0) {
    const b = new T.Bone();
    b.name = name;
    origins[name] = new T.Vector3(x, y, z);
    b.position.copy(origins[name]);
    if (parent) b.position.sub(origins[parent]);
    (bones.find((b) => b.name === parent) ?? root).add(b);
    bones.push(b);
  }
  bone("Root", "", 0, 0);
  bone("Hips", "Root", 0, 0.94);
  bone("Spine", "Hips", 0, 1.08);
  bone("Chest", "Spine", 0, 1.26);
  bone("Neck", "Chest", 0, 1.49);
  bone("Head", "Neck", 0, 1.57, -0.013);
  bone("Mantle", "Chest", 0, 1.435, 0.126);
  for (const s of [-1, 1]) {
    const l = s > 0 ? "Right" : "Left";
    bone(l + "Shoulder", "Chest", s * 0.132, 1.43);
    bone(l + "UpperArm", l + "Shoulder", s * 0.213, 1.407);
    bone(l + "Forearm", l + "UpperArm", s * 0.275, 1.117, 0.018);
    bone(l + "Hand", l + "Forearm", s * 0.293, 0.869, -0.039);
    bone(l + "UpperLeg", "Hips", s * 0.101, 0.94);
    bone(l + "LowerLeg", l + "UpperLeg", s * 0.105, 0.512, -0.02);
    bone(l + "Foot", l + "LowerLeg", s * 0.105, 0.099, 0.006);
    bone(l + "Toes", l + "Foot", s * 0.105, 0.047, -0.117);
  }
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(bones);
  const batches = Array.from({ length: 3 }, () => ({
    p: [] as number[],
    c: [] as number[],
    idx: [] as number[],
    joint: [] as number[],
    weight: [] as number[],
  }));
  const steel = 0x667480,
    gold = 0xc5974a,
    cloth = 0x273444,
    navy = 0x254570,
    leather = 0x58362b,
    trim = 0x986341,
    black = 0x231e21,
    skin = 0xb77652;
  let seed = 17;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function loft(
    name: string,
    color: number,
    rows: Ring[],
    n = 16,
    shape?: Deform,
    blend?: [string, number, number],
  ) {
    const mat =
      color === gold || color === steel
        ? 1
        : color === leather || color === trim || color === black
          ? 2
          : 0;
    const batch = batches[mat],
      start = batch.p.length / 3,
      joint = bones.findIndex((b) => b.name === name);
    if (joint < 0) throw Error(name);
    const other = blend ? bones.findIndex((b) => b.name === blend[0]) : 0;
    const p = new T.Vector3();
    rows.forEach(([y, rx, rz, x = 0, z = 0], r) => {
      for (let i = 0; i < n; i++) {
        const u = (i / n) * 2 * Math.PI;
        p.set(x + rx * Math.sin(u), y, z + rz * Math.cos(u));
        shape?.(p, u, r);
        batch.p.push(...p.toArray());
        const shade = new T.Color(color).multiplyScalar(
          0.78 + 0.31 * rand() + 0.085 * Math.cos(u * 7),
        );
        batch.c.push(shade.r, shade.g, shade.b);
        const f = blend ? T.MathUtils.smoothstep(y, blend[1], blend[2]) : 0;
        batch.joint.push(joint, other, 0, 0);
        batch.weight.push(1 - f, f, 0, 0);
        const a = start + r * n + i,
          b = start + r * n + ((i + 1) % n);
        if (r < rows.length - 1) batch.idx.push(a, b, a + n, b, b + n, a + n);
        if (i > 0 && i < n - 1) {
          if (r === 0) batch.idx.push(start, b, a);
          else if (r === rows.length - 1) batch.idx.push(start + r * n, a, b);
        }
      }
    });
  }
  function oval(
    b: string,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    n = 12,
  ) {
    loft(
      b,
      c,
      Array.from({ length: 7 }, (_, i) => {
        const t = (i - 3) * 0.507;
        return [y + h * Math.sin(t), w * Math.cos(t), d * Math.cos(t), x, z];
      }),
      n,
    );
  }
  function cord(b: string, c: number, points: Point[], w: number) {
    for (let i = 1; i < points.length; i++) {
      const a = new T.Vector3(...points[i - 1]),
        v = new T.Vector3(...points[i]).sub(a);
      const q = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        v.clone().normalize(),
      );
      loft(
        b,
        c,
        [
          [0, w, w],
          [v.length(), w, w],
        ],
        6,
        (p) => p.applyQuaternion(q).add(a),
      );
    }
  }
  loft("Hips", cloth, [
    [0.82, 0.166, 0.102],
    [0.88, 0.19, 0.12],
    [1, 0.163, 0.113],
    [1.08, 0.144, 0.107],
  ]);
  loft(
    "Spine",
    leather,
    [
      [0.995, 0.164, 0.119],
      [1.085, 0.147, 0.112],
      [1.17, 0.155, 0.116],
      [1.32, 0.208, 0.14],
      [1.395, 0.228, 0.129],
      [1.45, 0.205, 0.097],
      [1.49, 0.092, 0.085],
    ],
    24,
    undefined,
    ["Chest", 1.15, 1.34],
  );
  for (let i = 0; i < 4; i++) {
    const y = 1.073 + i * 0.059,
      w = 0.158 + i * 0.014;
    loft(
      i < 2 ? "Spine" : "Chest",
      i === 3 ? steel : 0x49322b,
      [
        [y, w, 0.122 + i * 0.008],
        [y + 0.047, w + 0.005, 0.12 + i * 0.008],
        [y + 0.06, w, 0.121 + i * 0.008],
      ],
      20,
      (p, u) => (p.y -= 0.028 * Math.abs(Math.cos(u)) ** 6),
    );
  }
  loft("Hips", black, [
    [0.97, 0.182, 0.133],
    [1.047, 0.174, 0.13],
  ]);
  for (const y of [0.976, 1.044])
    loft("Hips", trim, [
      [y, 0.182, 0.135],
      [y + 0.007, 0.182, 0.135],
    ]);
  oval("Hips", gold, 0, 1.012, -0.138, 0.051, 0.04, 0.009, 8);
  oval("Hips", black, 0, 1.012, -0.147, 0.029, 0.024, 0.007, 8);
  loft("Neck", skin, [
    [1.434, 0.075, 0.075],
    [1.602, 0.058, 0.06, 0, -0.02],
  ]);
  // Face, swept fringe and tapered, overlapping locks.
  loft(
    "Head",
    skin,
    [
      [1.547, 0.037, 0.045, 0, -0.06],
      [1.572, 0.069, 0.079, 0, -0.034],
      [1.615, 0.087, 0.093, 0, -0.02],
      [1.647, 0.089, 0.099, 0, -0.012],
      [1.69, 0.092, 0.102, 0, -0.01],
      [1.74, 0.081, 0.086],
      [1.778, 0.043, 0.054],
    ],
    24,
  );
  loft(
    "Head",
    skin,
    [
      [1.604, 0.016, 0.013, 0, -0.119],
      [1.616, 0.018, 0.019, 0, -0.122],
      [1.67, 0.009, 0.01, 0, -0.102],
    ],
    10,
  );
  cord(
    "Head",
    0x68362c,
    [
      [-0.025, 1.588, -0.111],
      [0, 1.585, -0.113],
      [0.025, 1.588, -0.111],
    ],
    0.0024,
  );
  cord(
    "Head",
    0x894937,
    [
      [0.066, 1.644, -0.083],
      [0.052, 1.61, -0.096],
    ],
    0.0023,
  );
  for (const s of [-1, 1]) {
    oval("Head", skin, s * 0.087, 1.623, -0.004, 0.015, 0.033, 0.018);
    oval("Head", 0x311f1b, s * 0.037, 1.64, -0.103, 0.017, 0.006, 0.006);
    oval("Head", 0x180f0f, s * 0.037, 1.64, -0.109, 0.005, 0.006, 0.003);
    cord(
      "Head",
      0x281d18,
      [
        [s * 0.016, 1.652, -0.112],
        [s * 0.05, 1.66, -0.1],
        [s * 0.067, 1.655, -0.082],
      ],
      0.005,
    );
  }
  oval("Head", 0x201b1b, 0, 1.713, 0.002, 0.109, 0.09, 0.125, 24);
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4,
      x = Math.sin(a),
      z = Math.cos(a),
      len = 0.055 + 0.064 * rand() + 0.086 * Math.max(0, z + 0.4);
    const y = 1.758 + rand() * 0.043;
    loft(
      "Head",
      [0x201b1b, 0x291f1c, 0x392820, 0x251d1b][i % 4],
      [
        [y - len, 0.002, 0.002, 0.119 * x - 0.029, 0.126 * z + 0.008],
        [y - len * 0.55, 0.018, 0.022, 0.1 * x - 0.009, 0.111 * z],
        [y - 0.044, 0.03, 0.038, 0.076 * x + 0.011, 0.08 * z],
        [y, 0.008, 0.011, 0.038 * x + 0.016, 0.035 * z],
      ],
      7,
    );
  }
  for (const s of [-1, 1]) {
    const l = s > 0 ? "Right" : "Left",
      leg = l + "UpperLeg",
      calf = l + "LowerLeg",
      boot = l + "Foot",
      arm = l + "UpperArm",
      fore = l + "Forearm",
      hand = l + "Hand",
      x = 0.105 * s;
    loft(
      calf,
      cloth,
      [
        [0.264, 0.053, 0.055, x],
        [0.424, 0.071, 0.072, x],
        [0.49, 0.069, 0.076, x, -0.019],
        [0.555, 0.074, 0.08, x, -0.019],
        [0.71, 0.089, 0.098, x],
        [0.86, 0.098, 0.115, x],
        [0.95, 0.087, 0.084, x],
      ],
      16,
      undefined,
      [leg, 0.466, 0.553],
    );
    loft(calf, leather, [
      [0.065, 0.058, 0.077, x],
      [0.159, 0.055, 0.062, x],
      [0.241, 0.063, 0.069, x],
      [0.37, 0.079, 0.086, x],
      [0.44, 0.07, 0.073, x],
    ]);
    for (const y of [0.166, 0.314, 0.414]) {
      const w = y < 0.2 ? 0.061 : 0.08;
      loft(calf, black, [
        [y, w, w + 0.008, x],
        [y + 0.026, w, w + 0.008, x],
      ]);
      oval(calf, gold, x + s * w, y + 0.012, 0, 0.008, 0.013, 0.018, 8);
    }
    oval(calf, steel, x, 0.476, -0.087, 0.068, 0.071, 0.029);
    loft(boot, black, [
      [0, 0.068, 0.143, x, -0.059],
      [0.033, 0.073, 0.15, x, -0.062],
      [0.068, 0.073, 0.148, x, -0.06],
      [0.102, 0.067, 0.096, x, -0.021],
      [0.14, 0.06, 0.072, x],
    ]);
    loft(boot, trim, [
      [0.023, 0.074, 0.152, x, -0.062],
      [0.031, 0.074, 0.152, x, -0.062],
    ]);
    oval(boot, steel, x, 0.059, -0.148, 0.068, 0.03, 0.067);
    loft(arm, cloth, [
      [1.075, 0.057, 0.057, 0.273 * s, 0.014],
      [1.18, 0.063, 0.069, 0.262 * s],
      [1.31, 0.079, 0.082, 0.239 * s],
      [1.409, 0.083, 0.088, 0.213 * s],
      [1.455, 0.062, 0.066, 0.208 * s],
    ]);
    loft(arm, leather, [
      [1.189, 0.069, 0.075, 0.26 * s],
      [1.298, 0.085, 0.084, 0.243 * s],
    ]);
    for (const y of [1.196, 1.286])
      loft(arm, trim, [
        [y, 0.081, 0.085, 0.25 * s],
        [y + 0.012, 0.081, 0.085, 0.25 * s],
      ]);
    loft(fore, 0x8b7965, [
      [0.847, 0.041, 0.044, 0.294 * s, -0.043],
      [0.99, 0.059, 0.063, 0.285 * s, -0.009],
      [1.074, 0.066, 0.069, 0.275 * s, 0.01],
      [1.15, 0.055, 0.059, 0.273 * s, 0.018],
    ]);
    for (let i = 0; i < 7; i++) {
      const y = 0.908 + i * 0.026,
        w = 0.053 + i * 0.003;
      loft(
        fore,
        i % 2 ? 0x716250 : 0xa48d71,
        [
          [y, w, w + 0.005, s * (0.29 - 0.002 * i), -0.03 + i * 0.007],
          [
            y + 0.023,
            w + 0.001,
            w + 0.006,
            s * (0.29 - 0.002 * i),
            -0.03 + i * 0.007,
          ],
        ],
        12,
        (p, u) => (p.y += 0.013 * Math.sin(u)),
      );
    }
    loft(fore, leather, [
      [0.841, 0.05, 0.057, 0.294 * s, -0.043],
      [0.917, 0.061, 0.063, 0.29 * s, -0.022],
    ]);
    oval(hand, black, 0.294 * s, 0.805, -0.051, 0.041, 0.084, 0.052);
    for (let i = 0; i < 4; i++)
      oval(
        hand,
        leather,
        0.284 * s,
        0.757,
        -0.084 + 0.021 * i,
        0.022,
        0.034,
        0.013,
        8,
      );
    oval(hand, leather, 0.267 * s, 0.8, -0.094, 0.019, 0.042, 0.017);
    oval("Hips", leather, s * 0.18, 0.965, 0.045, 0.056, 0.081, 0.081);
    oval("Hips", trim, s * 0.196, 0.99, 0.045, 0.049, 0.051, 0.078);
    oval("Hips", gold, s * 0.242, 0.975, 0.045, 0.006, 0.011, 0.011);
  }
  cord(
    "RightForearm",
    gold,
    [
      [0.349, 0.962, 0],
      [0.359, 1.012, -0.024],
      [0.349, 1.06, 0.006],
      [0.353, 1.01, 0.029],
      [0.349, 0.962, 0],
    ],
    0.004,
  );
  oval("RightForearm", 0x649997, 0.359, 1.013, 0, 0.006, 0.016, 0.009);
  for (let i = 0; i < 3; i++) {
    const y = 1.286 + i * 0.057,
      x = -0.262 + i * 0.024,
      w = 0.093 + i * 0.009;
    loft("LeftUpperArm", steel, [
      [y, w, 0.112, x],
      [y + 0.047, w - 0.009, 0.104, x],
      [y + 0.089, w - 0.043, 0.076, x],
    ]);
    loft("LeftUpperArm", gold, [
      [y, w + 0.004, 0.115, x],
      [y + 0.008, w + 0.004, 0.115, x],
    ]);
  }
  for (let i = 0; i < 3; i++)
    loft(
      "Chest",
      i === 1 ? 0x172b49 : navy,
      [
        [1.365 + i * 0.037, 0.225 - i * 0.032, 0.141],
        [1.431 + i * 0.038, 0.21 - i * 0.036, 0.131],
      ],
      26,
      (p, u) => {
        p.y -= 0.034 * Math.cos(u + 0.42);
        p.x -= 0.022;
      },
    );
  // Pleated half cape, gold selvedge, broken sun insignia.
  function panel(u: number, v: number): Point {
    return [
      (u - 0.5) * (0.45 + v * 0.21) - 0.062 * v,
      1.451 -
        v *
          (0.688 +
            0.171 * (1 - u) +
            0.026 * Math.sin(u * 31) +
            0.017 * Math.cos(u * 59)),
      0.152 +
        v * 0.156 +
        0.016 * Math.sin(u * 33 + v) * (0.4 + v) +
        0.009 * Math.cos(u * 7),
    ];
  }
  const fabric = batches[0],
    first = fabric.p.length / 3;
  for (let row = 0; row <= 24; row++)
    for (let col = 0; col <= 64; col++) {
      const u = col / 64,
        v = row / 24;
      fabric.p.push(...panel(u, v));
      const tint = new T.Color(
        col === 0 || col === 64 ? trim : 0x213d60,
      ).multiplyScalar(0.75 + 0.24 * rand() + 0.16 * Math.sin(33 * u + v));
      fabric.c.push(tint.r, tint.g, tint.b);
      fabric.joint.push(
        bones.findIndex((b) => b.name === "Mantle"),
        0,
        0,
        0,
      );
      fabric.weight.push(1, 0, 0, 0);
      const k = first + row * 65 + col;
      if (row < 24 && col < 64)
        fabric.idx.push(k, k + 65, k + 1, k + 1, k + 65, k + 66);
    }
  for (let j = 0; j < 40; j++) {
    const u = j / 40;
    const a = panel(u, 0.943),
      b = panel(u + 0.025, 0.943);
    a[2] += 0.007;
    b[2] += 0.007;
    cord("Mantle", 0xae884a, [a, b], 0.003);
  }
  for (let i = 0; i < 29; i++) {
    const a = i * 0.19,
      b = a + 0.19;
    cord(
      "Mantle",
      0x977544,
      [
        [
          0.103 * Math.sin(a) - 0.04,
          1.067 + 0.103 * Math.cos(a),
          0.275 - 0.024 * Math.cos(a),
        ],
        [
          0.103 * Math.sin(b) - 0.04,
          1.067 + 0.103 * Math.cos(b),
          0.275 - 0.024 * Math.cos(b),
        ],
      ],
      0.004,
    );
  }
  cord(
    "Mantle",
    gold,
    [
      [-0.04, 1.205, 0.244],
      [0.004, 1.062, 0.28],
      [-0.04, 0.899, 0.31],
      [-0.084, 1.062, 0.28],
      [-0.04, 1.205, 0.244],
    ],
    0.004,
  );
  for (const [i, b] of batches.entries()) {
    const g = new T.BufferGeometry();
    g.setIndex(b.idx);
    g.setAttribute("position", new T.Float32BufferAttribute(b.p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(b.c, 3));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(b.joint, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(b.weight, 4));
    g.computeVertexNormals();
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: i === 1 ? 0.57 : 0,
      roughness: [0.87, 0.4, 0.66][i],
      side: T.DoubleSide,
    });
    material.name = ["Woven", "Antique", "Hide"][i];
    const mesh = new T.SkinnedMesh(g, material);
    mesh.name = material.name;
    root.add(mesh);
    mesh.bind(skeleton);
  }
  return root;
}
