import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { SanctuaryScene } from "../scenes/SanctuaryScene";
export class SceneManager {
  current?: SanctuaryScene;
  enter(world: boolean, asset?: GLTF) {
    this.exit();
    const scene = new SanctuaryScene(world);
    try {
      scene.init(asset);
      this.current = scene;
    } catch (e) {
      scene.dispose();
      throw e;
    }
  }
  exit() {
    this.current?.dispose();
    this.current = undefined;
  }
}
