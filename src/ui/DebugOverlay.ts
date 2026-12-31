import { SkeletonHelper } from "three";
import { config } from "../player/PlayerPhysics";
import type { Game } from "../core/Game";
import { stages } from "../timeloop/CycleClock";
<<<<<<< HEAD
const node = document.querySelector<HTMLElement>("#debug")!;
let frames = 0,
  last = 0;
=======

const node = document.querySelector<HTMLElement>("#debug")!;
let frames = 0,
  last = 0;

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export function debugKey(game: Game, e: KeyboardEvent) {
  const c = game.state.clock;
  if (e.code === "F3") {
    e.preventDefault();
    node.hidden = !node.hidden;
  }
  if (!game.input.active) return;
  const scene = game.scenes.current!,
    p = scene.player!;
<<<<<<< HEAD
  if (["F4", "F6", "F7", "F8", "F9"].includes(e.code)) e.preventDefault();
  switch (e.code) {
=======
  if (["F4", "F5", "F6", "F7", "F8", "F9", "F10"].includes(e.code)) {
    e.preventDefault();
  }
  switch (e.code) {
    case "F5":
      scene.combat?.unlockAllDevWeapons();
      break;
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
    case "F6":
      if (!p.helper) {
        p.helper = new SkeletonHelper(p.model.rig);
        p.helper.renderOrder = 30;
        for (const m of [p.helper.material].flat()) {
          m.depthTest = false;
          m.transparent = true;
        }
        scene.scene.add(p.helper);
      } else p.helper.visible = !p.helper.visible;
      break;
    case "F7":
      p.inspect = !p.inspect;
      if (p.inspect) scene.fly?.reset();
      else p.view.reset(p.motor.position, p.motor.yaw);
      node.hidden = false;
      break;
    case "F8":
<<<<<<< HEAD
      p.reset();
=======
      p.reset(0, 88, (u, v) => scene.heightMap?.sampleHeight(u, v) ?? 0);
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
      break;
    case "F9":
      game.replay();
      break;
<<<<<<< HEAD
    case "KeyB":
=======
    case "F10":
      game.hud?.toggleDevDrawer();
      break;
    case "KeyB":
      scene.combat?.armoury.draw();
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
      p.blade.attach(p.blade.drawn ? "back" : "right");
      break;
    case "F4":
    case "KeyV": {
      const s = game.scenes.current!;
      s.physics?.toggle(s.scene);
      break;
    }
    case "KeyT":
      c.reset();
      c.start();
      game.speed = 1;
      break;
    case "KeyN":
      c.tick(c.remaining - (stages.find(([v]) => v < c.remaining)?.[0] ?? 0));
      break;
    case "KeyG":
      game.speed = game.speed === 1 ? 30 : 1;
      noticeSpeed(game.speed);
  }
}
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
function noticeSpeed(speed: number) {
  node.hidden = false;
  node.textContent = "Cycle speed ×" + speed;
}
<<<<<<< HEAD
=======

>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
export function updateDebug(game: Game) {
  const now = performance.now();
  frames++;
  if (now - last < 500) return;
  const s = game.scenes.current!,
    gl = game.renderer.gl.info,
    c = game.state.clock;
  const ms = (now - last) / frames;
  const p = s.player,
    m = p?.motor,
    v = p?.view;
<<<<<<< HEAD
=======
  const drawn = s.combat ? s.combat.armoury.drawn : p?.blade.drawn;
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  node.textContent = [
    ...(p && m && v
      ? [
          "Jack " +
            (p.model.cached ? "GLB" : "procedural") +
            " / " +
            m.mode +
            " / " +
            p.anim.name,
          "Feet " +
            m.position
              .toArray()
              .map((n) => n.toFixed(2))
              .join(" ") +
            " / " +
            m.speed.toFixed(2) +
<<<<<<< HEAD
            " m/s",
=======
            " m/s | Stamina " +
            Math.round(m.stamina.current),
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
          (m.grounded ? "Grounded" : "Air") +
            " slope " +
            m.slope.toFixed(1) +
            "° capsule " +
            config.height +
            " × r" +
            config.radius,
          (p.inspect ? "Inspection" : v.blocked ? "Obstructed" : "Orbit") +
            " " +
            v.actual.toFixed(2) +
            "m pitch " +
            (v.pitch * 57.296).toFixed(1) +
            " yaw " +
            (v.yaw * 57.296).toFixed(1),
<<<<<<< HEAD
          "Blade " + (p.blade.drawn ? "hand" : "back"),
=======
          "Blade " + (drawn ? "hand" : "back") + " | Weapon " + (s.combat?.armoury.state.current ?? "echo_blade"),
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
        ]
      : []),
    (1000 / ms).toFixed(1) + " FPS   " + ms.toFixed(1) + " ms",
    gl.render.calls + " calls   " + gl.render.triangles + " triangles",
    gl.memory.geometries + " geometries   " + gl.memory.textures + " textures",
<<<<<<< HEAD
    (s.world ? "Aetheria" : "Sanctuary") +
=======
    (s.world ? "Aetheria (" + (s.chunks?.loaded.size ?? 0) + " chunks)" : "Sanctuary") +
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
      " / " +
      game.state.state +
      " / " +
      game.settings.quality,
    "XYZ " +
      s.camera.position
        .toArray()
        .map((n) => n.toFixed(2))
<<<<<<< HEAD
        .join("  "),
=======
        .join("  ") +
      " | Enemies " +
      (s.enemies?.entities.length ?? 0),
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
    (s.physics?.world.bodies.len() ?? 0) + " bodies",
    "Cycle " +
      c.cycle +
      "   " +
      c.display +
      " ×" +
      game.speed +
      "   " +
      c.stage,
  ].join("\n");
  last = now;
  frames = 0;
}
