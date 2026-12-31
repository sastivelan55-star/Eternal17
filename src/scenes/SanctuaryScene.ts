import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { Player } from "../player/Player";
import * as T from "three";
import { Builder } from "../world/Builder";
import { sanctuary } from "../world/Sanctuary";
import { seed } from "../world/Terrain";
import { InspectionCamera } from "../camera/InspectionCamera";
import { PhysicsWorld } from "../engine/PhysicsWorld";
import type { Settings } from "../config/Settings";
import type { InputManager } from "../engine/InputManager";
import { release } from "../engine/AssetManager";
export class SanctuaryScene {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(37, 1, 0.08, 490);
  physics?: PhysicsWorld;
  fly?: InspectionCamera;
  sun = new T.DirectionalLight(0xffdb9f, 3.4);
  skyTime = { value: 0 };
  mist: T.Sprite[] = [];
  sky!: T.Mesh;
  dust!: T.Points;
  details: T.InstancedMesh[] = [];
  elapsed = 0;
  constructor(readonly world: boolean) {}
  player?: Player;
  init(asset?: GLTF) {
    const scene = this.scene;
    if (this.world) {
      this.physics = new PhysicsWorld();
      this.camera.fov = 60;
      this.fly = new InspectionCamera(this.camera);
    }
    const builder = new Builder(scene, this.physics);
    builder.ruins();
    builder.forest();
    const gem = sanctuary(builder);
    builder.finish();
    if (this.physics) {
      this.player = new Player(this.physics, this.camera, asset);
      scene.add(this.player.model.root);
      const contact = new T.Mesh(
        new T.CircleGeometry(1, 32),
        new T.MeshBasicMaterial({
          color: 0x100d0c,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        }),
      );
      contact.rotation.x = -Math.PI / 2;
      contact.scale.set(0.28, 0.18, 1);
      contact.position.y = 0.013;
      this.player.model.root.add(contact);
    }
    this.details = builder.details;
    const sun = this.sun;
    sun.position.set(-13, 19, -12);
    sun.castShadow = true;
    const span = this.world ? 30 : 11;
    Object.assign(sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 0.1,
      far: 80,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.028;
    sun.shadow.bias = -0.00022;
    scene.add(sun, new T.HemisphereLight(0xc9e4ff, 0x665345, 1.36));
    const rim = new T.DirectionalLight(0x96c9ef, 0.82);
    rim.position.set(4, 3, 5);
    scene.add(rim);
    const sky = (this.sky = new T.Mesh(
      new T.SphereGeometry(370, 40, 24),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { clouds: { value: builder.map }, time: this.skyTime },
        vertexShader:
          "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 ray;uniform sampler2D clouds;uniform float time;
void main(){
vec3 d=normalize(ray);
float y=max(0.,d.y);
vec2 uv=d.xz/(y+.29)*.31+time*.001;
float n=texture2D(clouds,uv).r*.68+texture2D(clouds,uv*2.7).r*.32;
float s=length(d-normalize(vec3(.07,.235,-1.)));
vec3 haze=mix(vec3(.68,.49,.36),vec3(.065,.16,.27),smoothstep(0.,.44,y));
vec3 sun=vec3(1.,.68,.37)*(.105/(s+.035)+4.*(1.-smoothstep(.028,.038,s)));
vec3 color=mix(haze+sun,vec3(.026,.062,.114)+sun*.19,smoothstep(.28,.76,n));
gl_FragColor=vec4(color,1.);
}`,
      }),
    ));
    scene.add(sky);
    const rand = seed(157);
    for (let layer = 0; layer < 3; layer++) {
      const g = new T.CylinderGeometry(1, 1, 1, 384, 8, true),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getX(i), p.getZ(i)),
          t = 0.5 + p.getY(i);
        const r = 90 + layer * 29 + 22 * t + rand() * 4;
        const peak =
          16 +
          layer * 8 +
          Math.sin(a * 8 + layer) * 6 +
          Math.sin(a * 17) * 4 +
          Math.sin(a * 41) * 2 +
          rand() * 5;
        p.setXYZ(i, Math.sin(a) * r, (peak + 12) * t - 12, Math.cos(a) * r);
      }
      g.computeVertexNormals();
      scene.add(
        new T.Mesh(
          g,
          new T.MeshLambertMaterial({
            side: T.DoubleSide,
            color: [0x3f5264, 0x6f7980, 0x918f88][layer],
            fog: false,
            emissive: this.world ? 0x566670 : 0x39495a,
            flatShading: true,
          }),
        ),
      );
    }
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = 128;
    const ctx = sheet.getContext("2d")!,
      grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [radius, alpha] of [
      [0, 1],
      [0.09, 0.65],
      [0.3, 0.22],
      [1, 0],
    ])
      grad.addColorStop(radius, "rgba(255,255,255," + alpha + ")");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const halo = new T.CanvasTexture(sheet);
    const flare = (
      pos: T.Vector3,
      color: number,
      w: number,
      h: number,
      opacity: number,
    ) => {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          color,
          blending: T.AdditiveBlending,
          transparent: true,
          opacity,
          depthWrite: false,
          fog: false,
        }),
      );
      sprite.position.copy(pos);
      sprite.scale.set(w, h, 1);
      scene.add(sprite);
    };
    for (let i = 0; i < 12; i++) {
      const veil = new T.Sprite(
        new T.SpriteMaterial({
          color: 0xabc3cd,
          map: halo,
          opacity: 0.22,
          depthWrite: false,
          transparent: true,
          fog: false,
        }),
      );
      veil.position.set(
        ((i % 4) - 1.5) * 12,
        1 + (i % 3),
        -12 - 12 * Math.floor(i / 4),
      );
      veil.scale.set(35, 4 + (i % 4), 1);
      scene.add(veil);
      this.mist.push(veil);
    }
    flare(gem, 0x52cdff, 1.5, 1.5, 0.52);
    flare(new T.Vector3(gem.x, 1.17, gem.z), 0x3bc9ff, 2.5, 1.3, 0.74);
    flare(new T.Vector3(14, 5, -33), 0xff3320, 22, 9, 0.83);
    flare(new T.Vector3(14, 5, -33), 0xff6140, 2.1, 16, 0.75);
    const points = new T.BufferGeometry(),
      v = [];
    for (let i = 0; i < 1200; i++)
      v.push((rand() - 0.5) * 32, rand() * 12 - 1, (rand() - 0.5) * 32);
    points.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    this.dust = new T.Points(
      points,
      new T.PointsMaterial({
        size: 0.085,
        map: halo,
        color: 0xffde93,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    scene.add(this.dust);
  }
  configure(s: Settings) {
    this.mist.forEach(
      (m, i) =>
        (m.visible = i < (s.fog === "High" ? 12 : s.fog === "Medium" ? 6 : 0)),
    );
    const c = this.camera;
    c.aspect = innerWidth / innerHeight;
    c.updateProjectionMatrix();
    const size = { Low: 512, Medium: 1024, High: 2048 }[s.shadow] ?? 512;
    const shadow = this.sun.shadow;
    if (shadow.mapSize.x !== size) {
      shadow.map?.dispose();
      shadow.map = null;
      shadow.mapSize.setScalar(size);
    }
    this.scene.fog = new T.FogExp2(
      this.world ? 0x79919a : 0x536e7d,
      (this.world ? 0.018 : 0.033) *
        (s.fog === "Low" ? 0.75 : s.fog === "Medium" ? 0.9 : 1),
    );
    this.dust.geometry.setDrawRange(0, s.particles * 12);
  }
  update(dt: number, input: InputManager, s: Settings) {
    if (!s.reduced) this.elapsed += dt;
    const t = this.elapsed,
      c = this.camera;
    if (this.fly) {
      if (this.player?.inspect && input.active) this.fly.update(dt, input, s);
    } else {
      c.position.set(
        0.16 * Math.sin(t * 0.13),
        2.07 + 0.035 * Math.sin(0.24 * t),
        8.85 + 0.09 * Math.sin(0.21 * t),
      );
      c.lookAt(-Math.max(0, c.aspect - 1.78) * 0.78, 2.3, 0);
    }
    for (const mesh of this.details)
      mesh.visible =
        c.position.distanceToSquared(mesh.boundingSphere!.center) <
        (s.quality === "Low" ? 30 : 48) ** 2;
    this.sky.position.copy(c.position);
    this.mist.forEach(
      (m, i) =>
        (m.position.x = ((i % 4) - 1.5) * 12 + Math.sin(i + t * 0.065) * 5),
    );
    this.skyTime.value = t;
    this.dust.rotation.y = t * 0.012;
    this.dust.position.y = 0.4 * Math.sin(t * 0.45);
  }
  dispose() {
    this.sun.shadow.dispose();
    this.player?.dispose();
    this.physics?.dispose();
    release(this.scene);
  }
}
