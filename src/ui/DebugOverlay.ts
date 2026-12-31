import { SkeletonHelper } from "three";
import { config } from "../player/PlayerPhysics";
import type { Game } from "../core/Game";
import { stages } from "../timeloop/CycleClock";

const node = document.querySelector<HTMLElement>("#debug")!;
let frames = 0,
  last = 0;

export function debugKey(game: Game, e: KeyboardEvent) {
  const c = game.state.clock;
  if (e.code === "F3") {
    e.preventDefault();
    node.hidden = !node.hidden;
  }
  if (!game.input.active) return;
  const scene = game.scenes.current!,
    p = scene.player!;
  if (["F4", "F5", "F6", "F7", "F8", "F9", "F10"].includes(e.code)) {
    e.preventDefault();
  }
  switch (e.code) {
    case "F5":
      scene.combat?.unlockAllDevWeapons();
      break;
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
      p.reset(0, 88, (u, v) => scene.heightMap?.sampleHeight(u, v) ?? 0);
      break;
    case "F9":
      game.replay();
      break;
    case "F10":
      game.hud?.toggleDevDrawer();
      break;
    case "KeyB":
      scene.combat?.armoury.draw();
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

function noticeSpeed(speed: number) {
  node.hidden = false;
  node.textContent = "Cycle speed ×" + speed;
}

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
  const drawn = s.combat ? s.combat.armoury.drawn : p?.blade.drawn;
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
            " m/s | Stamina " +
            Math.round(m.stamina.current),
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
          "Blade " + (drawn ? "hand" : "back") + " | Weapon " + (s.combat?.armoury.state.current ?? "echo_blade"),
        ]
      : []),
    (1000 / ms).toFixed(1) + " FPS   " + ms.toFixed(1) + " ms",
    gl.render.calls + " calls   " + gl.render.triangles + " triangles",
    gl.memory.geometries + " geometries   " + gl.memory.textures + " textures",
    (s.world ? "Aetheria (" + (s.chunks?.loaded.size ?? 0) + " chunks)" : "Sanctuary") +
      " / " +
      game.state.state +
      " / " +
      game.settings.quality,
    "XYZ " +
      s.camera.position
        .toArray()
        .map((n) => n.toFixed(2))
        .join("  ") +
      " | Enemies " +
      (s.enemies?.entities.length ?? 0),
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
