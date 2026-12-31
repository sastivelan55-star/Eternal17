import * as T from "three";
import { SeededRng } from "../core/WorldSeed";

export interface TerrainMaterialController {
  material: T.MeshStandardMaterial;
  detailTexture: T.DataTexture;
  setCorruption(value: number): void;
  setWetness(value: number): void;
  dispose(): void;
}

function createDetailTexture(): T.DataTexture {
  const size = 256;
  const rng = new SeededRng(1717);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const n = 135 + Math.floor((rng.next() - 0.5) * 70);
    data[i * 4] = n;
    data[i * 4 + 1] = n;
    data[i * 4 + 2] = n;
    data[i * 4 + 3] = 255;
  }
  const tex = new T.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createTerrainMaterial(): TerrainMaterialController {
  const detailTexture = createDetailTexture();
  const uniforms = {
    uCorruption: { value: 0 },
    uWetness: { value: 0 },
  };

  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    map: detailTexture,
    bumpMap: detailTexture,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.04,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCorruption = uniforms.uCorruption;
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vWorldPos;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
      vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uCorruption;
      uniform float uWetness;
      varying vec3 vWorldPos;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      // Macro anti-tiling variation + corruption darkening
      float macroNoise = sin(vWorldPos.x * 0.07) * cos(vWorldPos.z * 0.07) * 0.06;
      diffuseColor.rgb *= (1.0 + macroNoise);
      vec3 corruptTint = vec3(0.24, 0.08, 0.11);
      diffuseColor.rgb = mix(diffuseColor.rgb, corruptTint, clamp(uCorruption * 0.58, 0.0, 0.65));
      diffuseColor.rgb *= (1.0 - uWetness * 0.18);`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.34, clamp(uWetness * 0.7, 0.0, 0.75));`,
    );
  };

  return {
    material,
    detailTexture,
    setCorruption(value: number) {
      uniforms.uCorruption.value = Math.max(0, Math.min(1, value));
    },
    setWetness(value: number) {
      uniforms.uWetness.value = Math.max(0, Math.min(1, value));
    },
    dispose() {
      material.dispose();
      detailTexture.dispose();
    },
  };
}
