import * as T from "three";

export interface WaterShaderController {
  material: T.ShaderMaterial;
  update(time: number, windScale: number, corruption: number): void;
  dispose(): void;
}

export function createWaterMaterial(
  shallowHex = 0x457d8a,
  deepHex = 0x183846,
  opacity = 0.82,
): WaterShaderController {
  const uniforms = {
    uTime: { value: 0 },
    uWind: { value: 1.0 },
    uCorruption: { value: 0 },
    uShallow: { value: new T.Color(shallowHex) },
    uDeep: { value: new T.Color(deepHex) },
    uOpacity: { value: opacity },
  };

  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uWind;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(p.x * 1.3 + uTime * 2.1 * uWind) * cos(p.z * 1.1 + uTime * 1.7) * 0.045;
        p.y += wave;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWind;
      uniform float uCorruption;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorld;

      void main() {
        float flow = sin(vWorld.x * 0.9 - uTime * 2.8) * cos(vWorld.z * 1.1 - uTime * 1.9);
        float ripple = sin((vWorld.x + vWorld.z) * 3.4 + uTime * 3.2 * uWind) * 0.5 + 0.5;
        float edgeFoam = smoothstep(0.42, 0.5, abs(vUv.x - 0.5));
        vec3 base = mix(uDeep, uShallow, 0.45 + 0.3 * ripple + 0.2 * flow);
        vec3 corruptWater = vec3(0.24, 0.12, 0.15);
        base = mix(base, corruptWater, uCorruption * 0.65);
        vec3 foam = vec3(0.84, 0.89, 0.92);
        vec3 finalCol = mix(base, foam, edgeFoam * 0.42 + pow(ripple, 6.0) * 0.16);
        gl_FragColor = vec4(finalCol, uOpacity);
      }
    `,
  });

  return {
    material,
    update(time: number, windScale: number, corruption: number) {
      uniforms.uTime.value = time;
      uniforms.uWind.value = windScale;
      uniforms.uCorruption.value = corruption;
    },
    dispose() {
      material.dispose();
    },
  };
}
