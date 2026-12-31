import * as T from "three";
import type { ExtractionNode } from "../reaping/ResourceExtraction";

export class ReapingEffects {
  readonly group = new T.Group();
  private malithGroup = new T.Group();
  private malithRing: T.Mesh;
  private crownGroup = new T.Group();
  private beamsGroup = new T.Group();
  private beamMeshes: T.Mesh[] = [];
  private emberPoints: T.Points;
  private emberPositions: Float32Array;
  private readonly emberCount = 240;
  private time = 0;

  constructor(scene: T.Scene, nodes: readonly ExtractionNode[]) {
    this.group.name = "Phase7ReapingEffects";

    // Distant sky-scale Malith silhouette (appears at 03:00 shadow -> 00:30 full arrival)
    const bodyMat = new T.MeshBasicMaterial({
      color: 0x16090e,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    const crimsonMat = new T.MeshBasicMaterial({
      color: 0xc93545,
      transparent: true,
      opacity: 0.85,
      fog: false,
    });

    const torso = new T.Mesh(new T.ConeGeometry(16, 48, 8), bodyMat);
    torso.position.set(0, 0, 0);
    const shoulders = new T.Mesh(new T.BoxGeometry(36, 7, 10), bodyMat);
    shoulders.position.set(0, 16, 0);
    const head = new T.Mesh(new T.OctahedronGeometry(6, 0), bodyMat);
    head.position.set(0, 27, 0);

    // Floating broken crown
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spike = new T.Mesh(new T.ConeGeometry(1.5, 6, 4), crimsonMat);
      spike.position.set(Math.cos(ang) * 8.5, 36 + (i % 2) * 1.4, Math.sin(ang) * 8.5);
      this.crownGroup.add(spike);
    }

    // Large circular 17-segment style extraction halo in the sky
    this.malithRing = new T.Mesh(
      new T.TorusGeometry(32, 1.1, 8, 34),
      crimsonMat,
    );
    this.malithRing.position.set(0, 18, -4);

    this.malithGroup.add(torso, shoulders, head, this.crownGroup, this.malithRing);
    this.malithGroup.position.set(0, 138, -220);
    this.malithGroup.visible = false;
    this.group.add(this.malithGroup);

    // Upward energy extraction beams from regional nodes toward Malith
    const beamGeo = new T.CylinderGeometry(0.45, 1.4, 150, 8, 1, true);
    const beamMat = new T.MeshBasicMaterial({
      color: 0xd94452,
      transparent: true,
      opacity: 0.48,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    for (const node of nodes) {
      const beam = new T.Mesh(beamGeo, beamMat);
      beam.position.set(node.position.x, node.position.y + 75, node.position.z);
      this.beamsGroup.add(beam);
      this.beamMeshes.push(beam);
    }
    this.beamsGroup.visible = false;
    this.group.add(this.beamsGroup);

    // Pooled ascending embers / rebirth motes
    this.emberPositions = new Float32Array(this.emberCount * 3);
    for (let i = 0; i < this.emberCount; i++) {
      this.emberPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.emberPositions[i * 3 + 1] = Math.random() * 45;
      this.emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const emberGeo = new T.BufferGeometry();
    emberGeo.setAttribute("position", new T.BufferAttribute(this.emberPositions, 3));
    this.emberPoints = new T.Points(
      emberGeo,
      new T.PointsMaterial({
        color: 0xe6b672,
        size: 0.42,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.emberPoints.visible = false;
    this.emberPoints.frustumCulled = false;
    this.group.add(this.emberPoints);

    scene.add(this.group);
  }

  update(
    dt: number,
    playerPos: { x: number; y: number; z: number },
    options: {
      showShadowPresence: boolean;
      showMalithArrival: boolean;
      showExtraction: boolean;
      showRebirthMotes: boolean;
      reducedMotion: boolean;
    },
  ): void {
    this.time += dt;
    this.malithGroup.visible = options.showShadowPresence || options.showMalithArrival;
    if (this.malithGroup.visible) {
      const scale = options.showMalithArrival ? 1.0 : 0.68;
      this.malithGroup.scale.setScalar(scale);
      this.malithGroup.position.set(
        playerPos.x,
        options.showMalithArrival ? 128 : 155,
        playerPos.z - 210,
      );
      if (!options.reducedMotion) {
        this.malithRing.rotation.z += dt * 0.25;
        this.crownGroup.rotation.y += dt * 0.4;
      }
    }

    this.beamsGroup.visible = options.showExtraction;
    if (options.showExtraction && !options.reducedMotion) {
      for (let i = 0; i < this.beamMeshes.length; i++) {
        const s = 0.85 + Math.sin(this.time * 4 + i) * 0.2;
        this.beamMeshes[i].scale.set(s, 1, s);
      }
    }

    this.emberPoints.visible = options.showExtraction || options.showRebirthMotes;
    if (this.emberPoints.visible) {
      const mat = this.emberPoints.material as T.PointsMaterial;
      mat.color.setHex(options.showRebirthMotes ? 0x8be2f7 : 0xd94b54);
      this.emberPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
      const speed = options.showRebirthMotes ? -8 : 11;
      for (let i = 0; i < this.emberCount; i++) {
        let y = this.emberPositions[i * 3 + 1] + speed * dt;
        if (y > 45) y = 0;
        if (y < 0) y = 45;
        this.emberPositions[i * 3 + 1] = y;
      }
      this.emberPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof T.Mesh || obj instanceof T.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.group.removeFromParent();
  }
}
