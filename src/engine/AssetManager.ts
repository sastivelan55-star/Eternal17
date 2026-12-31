import * as T from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
export function release(root: T.Object3D) {
  const owned = new Set<{ dispose(): void }>();
  root.traverse((obj) => {
    const m = obj as T.Mesh;
    if (m.geometry) owned.add(m.geometry);
    if (obj instanceof T.InstancedMesh) owned.add(obj);
    if (obj instanceof T.SkinnedMesh) owned.add(obj.skeleton);
    for (const mat of [m.material].flat())
      if (mat) {
        owned.add(mat);
        for (const v of Object.values(mat))
          if (v instanceof T.Texture) owned.add(v);
      }
  });
  owned.forEach((r) => r.dispose());
  root.clear();
}
interface Assets {
  model: GLTF;
  texture: T.Texture;
  hdr: T.Texture;
  audio: ArrayBuffer;
  json: unknown;
  svg: string;
}
export class AssetManager {
  private cache = new Map<string, Promise<unknown>>();
  private loader = new T.LoadingManager();
  models = new GLTFLoader(this.loader);
  constructor(progress?: (url: string, loaded: number, total: number) => void) {
    this.loader.onProgress = progress ?? (() => {});
  }
  load<K extends keyof Assets>(
    kind: K,
    url: string,
    fallback?: () => Assets[K],
  ): Promise<Assets[K]> {
    const id = kind + url;
    if (!this.cache.has(id)) {
      const get = async () => {
        switch (kind) {
          case "model":
            return this.models.loadAsync(url);
          case "texture":
            return new T.TextureLoader(this.loader).loadAsync(url);
          case "hdr":
            return new RGBELoader(this.loader).loadAsync(url);
          default:
            return new T.FileLoader(this.loader)
              .setResponseType(
                kind === "audio"
                  ? "arraybuffer"
                  : kind === "json"
                    ? "json"
                    : "text",
              )
              .loadAsync(url);
        }
      };
      this.cache.set(
        id,
        get().catch((e) => {
          this.cache.delete(id);
          if (!fallback) throw e;
          console.warn("Using fallback", url, e);
          return fallback();
        }),
      );
    }
    return this.cache.get(id) as Promise<Assets[K]>;
  }
  dispose() {
    for (const p of this.cache.values())
      void p.then(
        (a) => {
          if (a instanceof T.Texture) a.dispose();
          else if (a && typeof a === "object" && "scene" in a)
            release((a as GLTF).scene);
        },
        () => {},
      );
    this.cache.clear();
  }
}
