import "./authoring.mjs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Group } from "three";
const { bake } = await import("../../src/weapon-system/animations/pose.ts");
const { mapSockets } =
  await import("../../src/weapon-system/adapters/sockets.ts");
const { definitions } =
  await import("../../src/weapon-system/config/registry.ts");
const { linked, routes } =
  await import("../../src/weapon-system/switching/shift.ts");
const loader = new GLTFLoader();
const buffer = Uint8Array.from(
  readFileSync("public/assets/characters/jack/jack.glb"),
).buffer;
for (const d of definitions().slice(0, 4)) {
  const { scene } = await loader.parseAsync(buffer, "");
  const root = new Group();
  root.add(scene.getObjectByName("Root"));
  const mounts = mapSockets(root);
  const previous = Object.keys(routes).find((k) => routes[k][0] === d.id);
  const moves = [
    ...Object.keys(d.animations),
    ...d.combo,
    d.heavy,
    linked(previous, d),
    d.ability.attack,
  ].filter(Boolean);
  const animations = moves.map((m) => bake(root, d.id, m));
  mounts.forEach((m) => m.removeFromParent());
  const binary = await new GLTFExporter().parseAsync(root, {
    binary: true,
    animations,
    trs: true,
  });
  const result = await loader.parseAsync(binary, "");
  if (
    result.animations.length !== moves.length ||
    result.animations.some((c) => !c.validate())
  )
    throw Error(d.id);
  console.log(d.id, result.animations.length, binary.byteLength);
  writeFileSync(
    dirname("public" + d.model) + "/motions.glb",
    new Uint8Array(binary),
  );
}
