import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createJack } from "../../src/player/JackRig.ts";
import { clips } from "../../src/animation/Clips.ts";
const dir = "public/assets/characters/jack";
const target = path.resolve(dir, "jack.glb");
function locate() {
  const candidates = [process.env.BLENDER_PATH];
  for (const prefix of [
    process.env.ProgramFiles,
    process.env["ProgramFiles(x86)"],
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs"),
  ].filter(Boolean)) {
    const base = path.join(prefix, "Blender Foundation");
    if (fs.existsSync(base))
      for (const d of fs.readdirSync(base).sort().reverse())
        candidates.push(path.join(base, d, "blender.exe"));
  }
  for (const bin of (process.env.PATH ?? "").split(path.delimiter))
    candidates.push(
      path.join(bin, process.platform === "win32" ? "blender.exe" : "blender"),
    );
  return candidates.find(
    (p) => p && fs.existsSync(p) && fs.statSync(p).isFile(),
  );
}
const model = createJack(),
  actions = clips(),
  required = [];
model.traverse((n) => {
  if (n.isBone) required.push(n.name);
});
async function validate(buffer) {
  const gltf = await new GLTFLoader().parseAsync(buffer, "");
  const names = gltf.animations.map((a) => a.name);
  for (const b of required)
    if (!gltf.scene.getObjectByName(b)?.isBone)
      throw Error("Missing bone " + b);
  for (const a of actions)
    if (!names.includes(a.name)) throw Error("Missing clip " + a.name);
  const box = new T.Box3().setFromObject(gltf.scene, true);
  if (Math.abs(box.min.y) > 0.015 || Math.abs(box.max.y - 1.8) > 0.04)
    throw Error("Unexpected scale or orientation");
  let triangles = 0;
  gltf.scene.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const g = m.geometry,
      w = g.attributes.skinWeight;
    for (let i = 0; i < w.count; i++)
      if (Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) > 0.005)
        throw Error("Unnormalized weights");
    triangles += (g.index?.count ?? g.attributes.position.count) / 3;
  });
  if (!triangles) throw Error("Empty mesh");
  console.log({
    height: box.max.y - box.min.y,
    bones: required.length,
    triangles,
    names,
  });
}
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const source = await new GLTFExporter().parseAsync(model, {
  binary: true,
  animations: actions,
  trs: true,
});
await validate(source);
const blender = locate();
let output = source;
if (blender && !process.argv.includes("--direct")) {
  const run = (args) => {
    const proc = spawnSync(blender, args, { stdio: "inherit" });
    if (proc.error || proc.status !== 0)
      throw proc.error ?? Error("Blender exited with " + proc.status);
  };
  run(["--background", "--factory-startup", "--version"]);
  fs.mkdirSync(".cache", { recursive: true });
  const input = path.resolve(".cache/jack-source.glb"),
    result = path.resolve(".cache/jack-refined.glb");
  fs.writeFileSync(input, new Uint8Array(source));
  run([
    "--background",
    "--factory-startup",
    "--python-exit-code",
    "1",
    "--python",
    path.resolve("tools/blender/create_jack.py"),
    "--",
    input,
    result,
  ]);
  output = Uint8Array.from(fs.readFileSync(result)).buffer;
  await validate(output);
} else
  console.log("Using direct Three.js export. Blender unavailable or bypassed.");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(target, new Uint8Array(output));
console.log("Validated", target, output.byteLength, "bytes");
