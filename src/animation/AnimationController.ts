import * as T from "three";
import type { Motion } from "../player/PlayerPhysics";
export const selection: Record<Motion, string> = {
  Spawning: "Idle",
  Idle: "Idle",
  Walking: "Walk",
  Jogging: "Jog",
<<<<<<< HEAD
=======
  Sprinting: "Jog",
  Dodging: "Jog",
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  Turning: "Turn",
  Falling: "Fall",
  Paused: "Idle",
};
export class AnimationController {
  mixer: T.AnimationMixer;
  private actions = new Map<string, T.AnimationAction>();
  private current?: T.AnimationAction;
  private priority = 0;
  private locked = false;
  onComplete?: (name: string) => void;
  get name() {
    return this.current?.getClip().name ?? "None";
  }
  constructor(
    private root: T.Object3D,
    clips: T.AnimationClip[],
  ) {
    this.mixer = new T.AnimationMixer(root);
    clips.forEach((c) => this.register(c));
    this.mixer.addEventListener("finished", this.finished);
    this.play("Idle");
  }
  private finished = (e: { action: T.AnimationAction }) => {
    if (e.action === this.current) {
      this.locked = false;
      this.priority = 0;
      this.onComplete?.(e.action.getClip().name);
    }
  };
  register(clip: T.AnimationClip) {
    this.actions.set(clip.name, this.mixer.clipAction(clip));
  }
  play(
    name: string,
    priority = 0,
    once = false,
    interruptible = true,
    fade = 0.18,
  ) {
    const action = this.actions.get(name);
    if (
      !action ||
      this.locked ||
      priority < this.priority ||
      (action === this.current && action.isRunning())
    )
      return false;
    const prior = this.current;
    this.current = action;
    this.priority = priority;
    this.locked = !interruptible && once;
    action
      .reset()
      .setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
    action.clampWhenFinished = once;
    if (prior && prior !== action) {
      if (
        ["Walk", "Jog"].includes(name) &&
        ["Walk", "Jog"].includes(prior.getClip().name)
      )
        action.time =
          (prior.time / prior.getClip().duration) * action.getClip().duration;
      prior.fadeOut(fade);
      action.fadeIn(fade);
    }
    action.play();
    return true;
  }
  update(dt: number, state: Motion, speed: number) {
    if (state === "Paused") return;
    const name = selection[state];
    if (this.name !== name) this.play(name);
    if (this.current && this.name === name)
      this.current.timeScale =
<<<<<<< HEAD
        name === "Walk" || name === "Jog"
          ? T.MathUtils.clamp(
              speed / (name === "Walk" ? 1.95 : 3.95),
              0.6,
              1.35,
            )
          : 1;
=======
        state === "Sprinting"
          ? 1.48
          : state === "Dodging"
            ? 1.65
            : name === "Walk" || name === "Jog"
              ? T.MathUtils.clamp(
                  speed / (name === "Walk" ? 1.95 : 3.95),
                  0.6,
                  1.35,
                )
              : 1;
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
    this.mixer.update(dt);
  }
  reset() {
    this.mixer.stopAllAction();
    this.current = undefined;
    this.priority = 0;
    this.locked = false;
    this.play("Idle");
  }
  dispose() {
    this.mixer.removeEventListener("finished", this.finished);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.actions.clear();
  }
}
