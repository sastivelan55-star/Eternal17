import * as T from "three";

export class SkyManager {
  readonly dome: T.Mesh;
  private uniforms = {
    uTime: { value: 0 },
    uCorruption: { value: 0 },
    uCloudCover: { value: 0.25 },
    uLightning: { value: 0 },
    uSunDir: { value: new T.Vector3(0.32, 0.42, -0.84).normalize() },
  };

  constructor(scene: T.Scene) {
    const mat = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.uniforms,
      vertexShader: `
        varying vec3 vRay;
        void main() {
          vRay = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vRay;
        uniform float uTime;
        uniform float uCorruption;
        uniform float uCloudCover;
        uniform float uLightning;
        uniform vec3 uSunDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec3 d = normalize(vRay);
          float y = max(0.0, d.y);

          vec3 peaceZenith = vec3(0.08, 0.19, 0.34);
          vec3 peaceHorizon = vec3(0.72, 0.56, 0.41);
          vec3 corruptZenith = vec3(0.08, 0.03, 0.05);
          vec3 corruptHorizon = vec3(0.42, 0.09, 0.12);

          vec3 zenith = mix(peaceZenith, corruptZenith, uCorruption);
          vec3 horizon = mix(peaceHorizon, corruptHorizon, uCorruption);
          vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.55, y));

          float sunAmt = max(0.0, dot(d, normalize(uSunDir)));
          vec3 sunCol = mix(vec3(1.0, 0.78, 0.48), vec3(0.9, 0.25, 0.22), uCorruption);
          sky += sunCol * (pow(sunAmt, 14.0) * 0.42 + smoothstep(0.996, 0.9995, sunAmt) * 1.4);

          vec2 uv = d.xz / (y + 0.28) * 1.2 + vec2(uTime * 0.015, uTime * 0.008);
          float c = noise(uv) * 0.65 + noise(uv * 2.4) * 0.35;
          float cloudMask = smoothstep(1.0 - uCloudCover * 0.75, 0.95, c);
          vec3 cloudCol = mix(vec3(0.86, 0.82, 0.77), vec3(0.24, 0.11, 0.14), uCorruption);
          sky = mix(sky, cloudCol, cloudMask * 0.62 * smoothstep(0.0, 0.2, y));

          sky += vec3(0.85, 0.22, 0.28) * uLightning * 0.55;
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });

    this.dome = new T.Mesh(new T.SphereGeometry(560, 32, 20), mat);
    this.dome.name = "AetheriaSkyDome";
    scene.add(this.dome);
  }

  update(
    dt: number,
    cameraPos: T.Vector3,
    corruption: number,
    cloudCover: number,
    lightning: number,
  ): void {
    this.dome.position.copy(cameraPos);
    this.uniforms.uTime.value += dt;
    this.uniforms.uCorruption.value = corruption;
    this.uniforms.uCloudCover.value = cloudCover;
    this.uniforms.uLightning.value = lightning;
  }

  dispose(): void {
    this.dome.removeFromParent();
    this.dome.geometry.dispose();
    (this.dome.material as T.Material).dispose();
  }
}
