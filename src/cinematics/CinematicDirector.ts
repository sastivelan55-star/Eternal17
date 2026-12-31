import { PerspectiveCamera, Vector3, MathUtils } from "three";
import type { Player } from "../player/Player";
<<<<<<< HEAD
type Key = [number, Vector3, Vector3, number];
type Event = { at: number; run: () => void };
=======

type Key = [number, Vector3, Vector3, number];
type Event = { at: number; run: () => void };

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export class Timeline {
  time = 0;
  private next = 0;
  constructor(
    readonly duration: number,
    private events: Event[],
  ) {
    this.events.sort((a, b) => a.at - b.at);
  }
  tick(dt: number) {
    this.time = Math.min(this.duration, this.time + dt);
    while (
      this.next < this.events.length &&
      this.events[this.next].at <= this.time
    )
      this.events[this.next++].run();
    return this.time >= this.duration;
  }
}
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export class CinematicDirector {
  private keys: Key[];
  private timeline: Timeline;
  private layer: HTMLElement;
  private caption: HTMLElement;
  private target = new Vector3();
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  constructor(
    private player: Player,
    private cam: PerspectiveCamera,
    root: HTMLElement,
    private reduced: boolean,
    dialogue?: (text: string) => void,
  ) {
    player.model.root.visible = true;
    player.inspect = false;
    player.anim.reset();
    player.view.reset(player.motor.position);
<<<<<<< HEAD
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const end = cam.position.clone(),
      aim = cam.getWorldDirection(new Vector3()).multiplyScalar(3.8).add(end);
    this.keys = [
      [0, v(-5, 5.8, 14), v(0, 1.5, -4), 57],
      [2, v(-3, 3.8, 8), v(0, 2.3, -6), 51],
      [3.9, v(-1.3, 1.67, 0.65), v(0, 2.65, -6), 48],
      [4, v(0.87, 1.39, 0.67), v(0, 1.01, 3.5), 43],
      [6, v(1.57, 1.45, 1.87), v(0, 1.21, 3.5), 42],
      [7.6, v(2.43, 1.42, 3.59), v(0, 1.01, 3.5), 48],
      [8.55, v(1.8, 1.61, 5.34), v(0, 1.22, 3.5), 52],
      [10, end, aim, 61],
    ];
    root.innerHTML =
      '<div class="cinema"><div class="shade"></div><div class="place">Aetheria<small>The First World</small></div><button>Skip &nbsp; [ Esc ]</button></div>';
=======

    const o = player.motor.position.clone();
    const v = (dx: number, dy: number, dz: number) =>
      new Vector3(o.x + dx, o.y + dy, o.z + dz);
    const end = cam.position.clone();
    const aim = cam.getWorldDirection(new Vector3()).multiplyScalar(3.8).add(end);

    this.keys = [
      [0, v(-5, 5.8, 10.5), v(0, 1.5, -14), 57],
      [2, v(-3, 3.8, 4.5), v(0, 2.3, -12), 51],
      [3.9, v(-1.3, 1.67, -2.85), v(0, 2.65, -12), 48],
      [4, v(0.87, 1.39, -2.83), v(0, 1.01, 0), 43],
      [6, v(1.57, 1.45, -1.63), v(0, 1.21, 0), 42],
      [7.6, v(2.43, 1.42, 0.09), v(0, 1.01, 0), 48],
      [8.55, v(1.8, 1.61, 1.84), v(0, 1.22, 0), 52],
      [10, end, aim, 61],
    ];

    root.innerHTML =
      '<div class="cinema"><div class="shade"></div><div class="place">Aetheria<small>Dawnfall Village · The First World</small></div><button>Skip &nbsp; [ Esc ]</button></div>';
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
    this.layer = root.querySelector(".shade")!;
    this.caption = root.querySelector(".place")!;
    this.timeline = new Timeline(10, [
      { at: 1, run: () => dialogue?.("Aetheria") },
      { at: 5.9, run: () => player.anim.play("Look", 1, true, false) },
    ]);
    this.update(0);
  }
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  update(dt: number) {
    const done = this.timeline.tick(dt),
      t = this.timeline.time;
    const idx = Math.max(
      1,
      this.keys.findIndex((k) => k[0] >= t),
    );
    const a = this.keys[idx - 1],
      b = this.keys[idx];
    const u = this.reduced
      ? t < 4
        ? 0
        : 1
      : MathUtils.smoothstep(t, a[0], b[0]);
    const start = this.reduced ? this.keys[t < 4 ? 0 : t < 8 ? 4 : 8] : a;
    const finish = this.reduced ? start : b;
    this.cam.position.lerpVectors(start[1], finish[1], u);
    this.cam.lookAt(this.target.lerpVectors(start[2], finish[2], u));
    this.cam.fov = MathUtils.lerp(start[3], finish[3], u);
    this.cam.updateProjectionMatrix();
    this.player.anim.update(dt, "Idle", 0);
    this.layer.style.opacity = String(
      Math.max(
        1 - MathUtils.smoothstep(t, 0, 0.65),
        1 - MathUtils.smoothstep(Math.abs(t - 3.95), 0.06, 0.37),
      ),
    );
    this.caption.style.opacity = String(
      MathUtils.smoothstep(t, 0.35, 1.2) *
        (1 - MathUtils.smoothstep(t, 2.65, 3.7)),
    );
    return done;
  }
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  dispose() {
    this.player.anim.reset();
    this.player.view.reset(this.player.motor.position, this.player.motor.yaw);
    this.layer.parentElement?.remove();
  }
}
