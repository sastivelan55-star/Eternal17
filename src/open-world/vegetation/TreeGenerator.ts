import * as T from "three";

export interface SharedVegetationGeometries {
  trunkGeo: T.BufferGeometry;
  pineCanopyGeo: T.BufferGeometry;
  broadCanopyGeo: T.BufferGeometry;
  grassBladeGeo: T.BufferGeometry;
  fernGeo: T.BufferGeometry;
  mushroomGeo: T.BufferGeometry;
  rockGeo: T.BufferGeometry;
  trunkMat: T.MeshStandardMaterial;
  rockMat: T.MeshStandardMaterial;
  mushroomMat: T.MeshStandardMaterial;
  dispose(): void;
}

export function createSharedVegetationAssets(): SharedVegetationGeometries {
  const trunkGeo = new T.CylinderGeometry(0.18, 0.42, 1, 7);
  trunkGeo.translate(0, 0.5, 0);

  const pineCanopyGeo = new T.ConeGeometry(1.15, 2.4, 7);
  pineCanopyGeo.translate(0, 1.3, 0);

  const broadCanopyGeo = new T.DodecahedronGeometry(1.05, 0);
  broadCanopyGeo.translate(0, 1.15, 0);

  // 3-blade grass tuft geometry
  const v: number[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const ox = Math.cos(a) * 0.14;
    const oz = Math.sin(a) * 0.14;
    v.push(
      ox - 0.06, 0, oz,
      ox + 0.06, 0, oz + 0.03,
      ox * 1.4, 0.55 + i * 0.08, oz * 1.4,
    );
  }
  const grassBladeGeo = new T.BufferGeometry();
  grassBladeGeo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  grassBladeGeo.computeVertexNormals();

  const fernGeo = new T.ConeGeometry(0.55, 0.45, 5, 1, true);
  fernGeo.scale(1, 0.7, 1);
  fernGeo.translate(0, 0.2, 0);

  const mushroomGeo = new T.CylinderGeometry(0.22, 0.06, 0.28, 7);
  mushroomGeo.translate(0, 0.14, 0);

  const rockGeo = new T.DodecahedronGeometry(0.75, 0);

  const trunkMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
  });
  const rockMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
  });
  const mushroomMat = new T.MeshStandardMaterial({
    color: 0x68b7d9,
    emissive: 0x255b73,
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });

  return {
    trunkGeo,
    pineCanopyGeo,
    broadCanopyGeo,
    grassBladeGeo,
    fernGeo,
    mushroomGeo,
    rockGeo,
    trunkMat,
    rockMat,
    mushroomMat,
    dispose() {
      trunkGeo.dispose();
      pineCanopyGeo.dispose();
      broadCanopyGeo.dispose();
      grassBladeGeo.dispose();
      fernGeo.dispose();
      mushroomGeo.dispose();
      rockGeo.dispose();
      trunkMat.dispose();
      rockMat.dispose();
      mushroomMat.dispose();
    },
  };
}
