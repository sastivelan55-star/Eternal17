import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3, Vector3 } from "three";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import "./authoring.mjs";
const { definitions } =
  await import("../../src/weapon-system/config/registry.ts");
import { forge } from "../../src/weapon-system/models/forge.ts";
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer();
    this.onloadend?.();
  }
};
for (const d of definitions()) {
  const g = forge(d),
    binary = await new GLTFExporter().parseAsync(g, {
      binary: true,
      trs: true,
    });
  const { scene } = await new GLTFLoader().parseAsync(binary, "");
  const v = new Box3().setFromObject(scene).getSize(new Vector3());
  let triangles = 0;
  scene.traverse((n) => {
    if (n.isMesh) {
      triangles += n.geometry.attributes.position.count / 3;
      if (!n.geometry.attributes.normal) throw Error("normals");
    }
  });
  console.log(d.id, v.y.toFixed(3), triangles, binary.byteLength);
  if (
    Math.abs(v.y - d.length) > 0.04 ||
    triangles > 18000 ||
    !d.sockets.every((s) => scene.getObjectByName(s.hand)?.userData.tip)
  )
    throw Error(d.id);
  const path = "public" + d.model;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, new Uint8Array(binary));
}
