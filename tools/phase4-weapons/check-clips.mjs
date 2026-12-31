import { readFileSync } from "node:fs";
import { AnimationMixer, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import assert from "node:assert/strict";
const loader = new GLTFLoader();
const glb = (path) =>
  loader.parseAsync(
    Uint8Array.from(readFileSync("public/assets/" + path)).buffer,
    "",
  );
const { scene } = await glb("characters/jack/jack.glb");
const mixer = new AnimationMixer(scene);
for (const id of [
  "echo-blade",
  "twin-fangs",
  "earthbreaker",
  "celestial-spear",
]) {
  const path = "weapon-library/" + id + "/";
  const { animations } = await glb(path + "motions.glb");
  const right = (await glb(path + "weapon.glb")).scene.getObjectByName("right");
  const aim = right.userData.secondary;
  const errors = [];
  for (const clip of animations) {
    for (const track of clip.tracks)
      assert(scene.getObjectByName(track.name.split(".")[0]), track.name);
    const a = mixer.clipAction(clip).play();
    for (let i = 0; i < 181; i++) {
      mixer.setTime((i * clip.duration) / 181);
      scene.updateMatrixWorld(true);
      const hand = (which) =>
        scene
          .getObjectByName(which + "Hand")
          .localToWorld(new Vector3(0, -0.08, -0.039));
      assert(Number.isFinite(hand("Right").length()));
      if (aim && !/draw|sheath|switch/.test(clip.name)) {
        const target = scene
          .getObjectByName("RightHand")
          .localToWorld(new Vector3(...aim).add(new Vector3(0, -0.08, -0.039)));
        const err = target.distanceTo(hand("Left"));
        errors.push(err);
        if (err > 0.035) console.log(clip.name, i, err.toFixed(3));
      }
    }
    a.stop();
  }
  errors.sort((a, b) => a - b);
  console.log(
    id,
    animations.length,
    "bound clips",
    errors.length
      ? [
          "secondary grip median / max m",
          errors[Math.floor(errors.length / 2)],
          errors.at(-1),
        ]
      : "",
  );
}
mixer.uncacheRoot(scene);
