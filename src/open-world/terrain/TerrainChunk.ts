import * as T from "three";
import { CHUNK_SEGMENTS, CHUNK_SIZE } from "../core/WorldConfig";
import { HeightMap } from "./HeightMap";

const COLOR_GRASS = new T.Color(0x4b5e39);
const COLOR_MEADOW = new T.Color(0x5b6c40);
const COLOR_SOIL = new T.Color(0x6c5947);
const COLOR_MUD = new T.Color(0x473d33);
const COLOR_SAND = new T.Color(0x9b896a);
const COLOR_GRAVEL = new T.Color(0x767166);
const COLOR_STONE = new T.Color(0x686761);
const COLOR_MOUNTAIN = new T.Color(0x53555a);
const COLOR_MOSS = new T.Color(0x2f4b37);
const COLOR_ASH = new T.Color(0x2c292b);
const COLOR_CORRUPT = new T.Color(0x4d1820);
const COLOR_CELESTIAL = new T.Color(0xd5cec0);

export function buildChunkGeometry(
  cx: number,
  cz: number,
  heightMap: HeightMap,
  segments = CHUNK_SEGMENTS,
): { geometry: T.BufferGeometry; heightfield: Float32Array } {
  const geo = new T.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segments, segments).rotateX(
    -Math.PI / 2,
  );
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const heightfield = new Float32Array((segments + 1) * (segments + 1));

  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;
  const tmp = new T.Color();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = originX + lx;
    const wz = originZ + lz;

    const sample = heightMap.sampleDetails(wx, wz);
    pos.setY(i, sample.height);
    uv.setXY(i, wx / 7, wz / 7);

    // Column-major layout matching Rapier heightfield expectation
    const ix = i % (segments + 1);
    const iz = Math.floor(i / (segments + 1));
    heightfield[ix * (segments + 1) + iz] = sample.height;

    // 10-surface material color blending
    if (sample.biome === "celestial") {
      tmp.copy(COLOR_CELESTIAL);
    } else if (sample.biome === "volcanic_ruin") {
      tmp.copy(COLOR_ASH).lerp(COLOR_CORRUPT, 0.45);
    } else if (sample.biome === "ashen_waste") {
      tmp.copy(COLOR_ASH).lerp(COLOR_GRAVEL, 0.28);
    } else if (sample.biome === "forest") {
      tmp.copy(COLOR_GRASS).lerp(COLOR_MOSS, 0.55);
    } else if (sample.biome === "temple_basin" || sample.biome === "sanctuary_water") {
      tmp.copy(COLOR_MOSS).lerp(COLOR_STONE, 0.4);
    } else {
      tmp.copy(COLOR_MEADOW);
    }

    if (sample.waterMask > 0.15) {
      tmp.lerp(sample.waterMask > 0.55 ? COLOR_MUD : COLOR_SAND, sample.waterMask * 0.8);
    }
    if (sample.pathMask > 0.05) {
      tmp.lerp(sample.biome === "village_meadow" ? COLOR_GRAVEL : COLOR_SOIL, sample.pathMask * 0.85);
    }
    if (sample.slopeDeg > 24) {
      const cliffBlend = Math.min(1, (sample.slopeDeg - 24) / 22);
      tmp.lerp(sample.height > 20 ? COLOR_MOUNTAIN : COLOR_STONE, cliffBlend);
    }
    if (sample.corruptionMask > 0.05) {
      tmp.lerp(COLOR_CORRUPT, sample.corruptionMask * 0.65);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.computeVertexNormals();
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();

  return { geometry: geo, heightfield };
}
