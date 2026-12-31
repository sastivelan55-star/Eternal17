import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
<<<<<<< HEAD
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
=======
import type { AudioManager } from "../engine/AudioManager";
import { AetheriaWorldScene, type UnifiedSceneCallbacks } from "../integration/AetheriaWorldScene";
import type { EventBus } from "./EventBus";

export class SceneManager {
  current?: AetheriaWorldScene;

  constructor(
    private readonly bus: EventBus,
    private readonly audio: AudioManager,
  ) {}

  enter(
    world: boolean,
    asset?: GLTF,
    options?: Parameters<AetheriaWorldScene["init"]>[1],
    callbacks?: UnifiedSceneCallbacks,
  ) {
    this.exit();
    const scene = new AetheriaWorldScene(world, this.bus, this.audio, callbacks);
    try {
      scene.init(asset, options);
      this.current = scene;
    } catch (e) {
      console.error("Scene init failed:", e);
      try {
        scene.dispose();
      } catch (disposeErr) {
        console.warn("Scene dispose after error:", disposeErr);
      }
      throw e;
    }
  }

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  exit() {
    this.current?.dispose();
    this.current = undefined;
  }
}
