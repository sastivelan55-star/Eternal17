import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function hall(scene: T.Scene) {
  let seed = 171;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  scene.background = new T.Color(0x13202b);
  scene.fog = new T.FogExp2(0x1f3645, 0.079);
  const stone = new T.MeshStandardMaterial({
      color: 0x4d5055,
      roughness: 0.93,
    }),
    black = new T.MeshStandardMaterial({ color: 0x222934, roughness: 0.65 }),
    gold = new T.MeshStandardMaterial({
      color: 0x986134,
      metalness: 0.56,
      roughness: 0.48,
    }),
    fire = new T.MeshBasicMaterial({ color: 0xffd182 }),
    line = new T.MeshBasicMaterial({
      color: 0xb89159,
      transparent: true,
      opacity: 0.57,
    });
  const geo = new Map<T.Material, T.BufferGeometry[]>();
  function build(
    m: T.Material,
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rz = 0,
    rx = 0,
  ) {
    const h = g.index ? g.toNonIndexed() : g;
    h.rotateX(rx).rotateZ(rz).translate(x, y, z);
    if (!geo.has(m)) geo.set(m, []);
    geo.get(m)!.push(h);
  }
  const box = (
    m: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    r = 0,
  ) => build(m, new T.BoxGeometry(w, h, d), x, y, z, r);
  const drum = (
    m: T.Material,
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    r2 = r,
  ) => build(m, new T.CylinderGeometry(r, r2, h, 36), x, y, z);
  const arc = (
    m: T.Material,
    r: number,
    thick: number,
    x: number,
    y: number,
    z: number,
    length = 2 * Math.PI,
    angle = 0,
  ) => build(m, new T.TorusGeometry(r, thick, 6, 84, length), x, y, z, angle);
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const ctx = tile.getContext("2d")!;
  ctx.fillStyle = "#aaa";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 32000; i++) {
    ctx.fillStyle = "rgba(255,255,255," + rnd() * 0.68 + ")";
    ctx.fillRect(256 * rnd(), 256 * rnd(), rnd() * 3, rnd() * 4);
  }
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = "rgba(45,38,29,.074)";
    ctx.fillRect(256 * rnd(), 256 * rnd(), rnd() * 150, rnd() * 87);
  }
  const tex = new T.CanvasTexture(tile);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 2);
  stone.map = black.map = tex;
  for (let x = -6; x <= 6; x++)
    for (let z = -7; z < 4; z++)
      box(
        rnd() > 0.45 ? stone : black,
        1.485,
        0.16,
        1.485,
        x * 1.5,
        -0.35 + rnd() * 0.017,
        z * 1.5,
      );
  for (let i = 0; i < 6; i++)
    drum(
      [black, stone, black, gold, black, stone][i],
      [1.72, 1.6, 1.46, 1.42, 1.39, 1.36][i],
      0.053,
      0,
      -0.294 + i * 0.053,
      0,
    );
  for (const r of [1.32, 1.23, 1.21, 0.98])
    build(
      gold,
      new T.TorusGeometry(r, 0.008, 5, 96),
      0,
      0.001,
      0,
      0,
      Math.PI / 2,
    );
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32;
    build(
      gold,
      new T.BoxGeometry(0.016, 0.008, i % 4 ? 0.061 : 0.14).rotateY(a),
      1.103 * Math.sin(a),
      0.002,
      1.103 * Math.cos(a),
    );
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = side * (2.14 + 0.095 * k),
        z = 0.45 - 2.55 * k;
      drum(black, 0.38, 6, x, 2.6, z, 0.46);
      for (let j = 0; j < 12; j++)
        drum(
          stone,
          0.054,
          4.55,
          x + Math.cos(j * 0.524) * 0.417,
          2.82,
          z + Math.sin(j * 0.524) * 0.417,
        );
      for (const [y, r, h] of [
        [0.01, 0.64, 0.46],
        [0.31, 0.55, 0.19],
        [0.47, 0.505, 0.11],
        [0.57, 0.52, 0.055],
        [1.14, 0.45, 0.05],
        [4.16, 0.46, 0.066],
      ])
        drum(h < 0.1 ? gold : stone, r, h, x, y, z);
      if (side === 1) arc(stone, Math.abs(x), 0.42, 0, 3.62, z, Math.PI);
    }
    for (let j = 0; j < 3; j++) {
      const x = side * (1.56 + j * 0.45),
        z = -1.7 - j * 2;
      drum(black, 0.15, 0.98, x, 0.24, z, 0.24);
      drum(gold, 0.245, 0.063, x, 0.7, z);
      drum(black, 0.32, 0.18, x, 0.81, z, 0.146);
      for (let i = 0; i < 8; i++)
        build(
          fire,
          new T.OctahedronGeometry(0.08).scale(0.66, 1 + rnd() * 2, 0.72),
          x + 0.24 * (rnd() - 0.5),
          1 + rnd() * 0.17,
          z + rnd() * 0.14,
          rnd() - 0.5,
        );
      const flame = new T.PointLight(0xff8b34, 5, 4);
      flame.position.set(x, 1.22, z + 0.23);
      scene.add(flame);
    }
    for (let j = 0; j < 13; j++) {
      const x = side * (1 + rnd() * 0.88),
        z = -0.9 - rnd() * 0.44,
        h = rnd() * 0.32;
      drum(stone, 0.045, h + 0.15, x, h / 2 - 0.16, z);
      build(
        fire,
        new T.SphereGeometry(0.019, 6, 5).scale(1, 2, 1),
        x,
        h - 0.054,
        z,
      );
    }
  }
  // A broken brass orrery, with seventeen index marks.
  for (const r of [1.72, 1.755, 1.98, 2.04])
    arc(
      r > 2 ? gold : line,
      r > 2 ? r : r,
      r > 2 ? 0.035 : 0.008,
      0,
      1.38,
      -2.93,
      5.9,
      1.76,
    );
  for (let i = 0; i < 136; i++) {
    const a = ((i + 0.5) * Math.PI) / 68,
      major = i % 8 === 0;
    box(
      major ? gold : line,
      major ? 0.045 : 0.008,
      major ? 0.27 : 0.044,
      0.025,
      1.884 * Math.sin(a),
      1.38 + 1.884 * Math.cos(a),
      -2.93,
      -a,
    );
    if (major)
      build(
        line,
        new T.OctahedronGeometry(0.066).scale(0.82, 1.63, 0.48),
        1.577 * Math.sin(a),
        1.38 + 1.577 * Math.cos(a),
        -2.93,
        -a,
      );
  }
  for (let i = -6; i <= 6; i++) {
    box(black, 0.69, 6, 0.36, i * 0.7, 2.8, -9);
    box(stone, 0.056, 6, 0.37, i * 0.7 + 0.27, 2.8, -9);
  }
  for (const [m, parts] of geo) {
    const mesh = new T.Mesh(mergeGeometries(parts), m);
    mesh.receiveShadow = true;
    scene.add(mesh);
    parts.forEach((g) => g.dispose());
  }
  const light = new T.DirectionalLight(0xffe4bd, 2.8);
  light.position.set(-4, 5, 3);
  const blue = new T.DirectionalLight(0x85caff, 3.1);
  blue.position.set(3, 2, -3);
  const key = new T.PointLight(0xffedc7, 5, 4);
  key.position.set(0.42, 1.8, 1.35);
  scene.add(light, blue, key, new T.HemisphereLight(0xb2d8ff, 0x735b47, 1.17));
  function glow(
    x: number,
    y: number,
    z: number,
    s: number,
    c: number,
    opacity: number,
  ) {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = 128;
    const g = sheet.getContext("2d")!,
      r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "white");
    r.addColorStop(0.21, "#ffffff85");
    r.addColorStop(1, "#ffffff00");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: new T.CanvasTexture(sheet),
        color: c,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.scale.setScalar(s);
    sprite.position.set(x, y, z);
    scene.add(sprite);
  }
  glow(0, 1.55, -3.67, 7, 0x4894ae, 0.73);
  for (const s of [-1, 1]) glow(s * 1.56, 1.06, -1.44, 1.55, 0xff8727, 0.86);
  const pos = new Float32Array(750);
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (rnd() - 0.5) * 8;
    pos[i + 1] = rnd() * 5 - 0.8;
    pos[i + 2] = -4 + rnd() * 5;
  }
  const motes = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(pos, 3),
    ),
    new T.PointsMaterial({
      color: 0xffda90,
      size: 0.011,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  scene.add(motes);
  return motes;
}
