import { DEFAULT_WORLD_SEED } from "../core/WorldConfig";
import { HeightMap } from "./HeightMap";
import { buildChunkGeometry } from "./TerrainChunk";

export class TerrainGenerator {
  readonly heightMap: HeightMap;

  constructor(seed = DEFAULT_WORLD_SEED) {
    this.heightMap = new HeightMap(seed);
  }

  generateChunk(cx: number, cz: number, segments?: number) {
    return buildChunkGeometry(cx, cz, this.heightMap, segments);
  }
}
