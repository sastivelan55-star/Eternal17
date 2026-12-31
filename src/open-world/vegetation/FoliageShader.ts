import * as T from "three";

export interface FoliageShaderController {
  grassMaterial: T.MeshLambertMaterial;
  canopyMaterial: T.MeshLambertMaterial;
  update(time: number, windSpeed: number, playerPos: T.Vector3, corruption: number): void;
  dispose(): void;
}

export function createFoliageMaterials(): FoliageShaderController {
  const uniforms = {
    uTime: { value: 0 },
    uWindSpeed: { value: 1.0 },
    uPlayerPos: { value: new T.Vector3() },
    uCorruption: { value: 0 },
  };

  const grassMaterial = new T.MeshLambertMaterial({
    color: 0xffffff,
    side: T.DoubleSide,
  });

  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uPlayerPos = uniforms.uPlayerPos;
    shader.uniforms.uCorruption = uniforms.uCorruption;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uTime;
      uniform float uWindSpeed;
      uniform vec3 uPlayerPos;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec4 instWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        instWorld = instanceMatrix * instWorld;
      #endif
      float tipWeight = clamp(position.y * 1.4, 0.0, 1.0);
      float sway = sin(uTime * 2.2 * uWindSpeed + instWorld.x * 0.45 + instWorld.z * 0.35) * 0.14 * uWindSpeed;
      transformed.x += sway * tipWeight;
      transformed.z += sway * 0.45 * tipWeight;

      // Interactive localized grass displacement around Jack
      vec3 worldTip = (modelMatrix * instWorld).xyz;
      vec2 toBlade = worldTip.xz - uPlayerPos.xz;
      float dist = length(toBlade);
      float push = (1.0 - smoothstep(0.35, 1.55, dist)) * tipWeight;
      if (dist > 0.01 && push > 0.001) {
        vec2 dir = toBlade / dist;
        transformed.x += dir.x * push * 0.62;
        transformed.z += dir.y * push * 0.62;
        transformed.y -= push * 0.24;
      }`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uCorruption;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      vec3 deadGrass = vec3(0.28, 0.17, 0.16);
      diffuseColor.rgb = mix(diffuseColor.rgb, deadGrass, clamp(uCorruption * 0.72, 0.0, 0.8));`,
    );
  };

  const canopyMaterial = new T.MeshLambertMaterial({
    color: 0xffffff,
    side: T.DoubleSide,
  });
  canopyMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uCorruption = uniforms.uCorruption;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uTime;
      uniform float uWindSpeed;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      transformed.x += sin(uTime * 1.6 * uWindSpeed + position.y * 0.7) * 0.09 * uWindSpeed;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uCorruption;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      vec3 wilted = vec3(0.25, 0.14, 0.15);
      diffuseColor.rgb = mix(diffuseColor.rgb, wilted, clamp(uCorruption * 0.7, 0.0, 0.78));`,
    );
  };

  return {
    grassMaterial,
    canopyMaterial,
    update(time: number, windSpeed: number, playerPos: T.Vector3, corruption: number) {
      uniforms.uTime.value = time;
      uniforms.uWindSpeed.value = windSpeed;
      uniforms.uPlayerPos.value.copy(playerPos);
      uniforms.uCorruption.value = corruption;
    },
    dispose() {
      grassMaterial.dispose();
      canopyMaterial.dispose();
    },
  };
}
