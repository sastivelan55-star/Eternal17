import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Armoury } from "../core/controller";
import { fresh, unlock } from "../inventory/progress";
import {
  slots,
  type Ordinary,
  type WeaponId,
  type Action,
} from "../types/index";
import { weapon } from "../config/registry";
import { mapSockets, Loadout } from "../adapters/sockets";
import { pose } from "../animations/pose";
import { Trails } from "../effects/trails";
import { hall } from "./hall";
import { details } from "../ui/equipment";
import { icon, direction, numeral } from "../ui/wheel";
import { routes } from "../switching/shift";
import "../ui/style.css";
const el = (id: string) => document.getElementById(id)!;
const btn = (id: string) => el(id) as HTMLButtonElement;
const check = (id: string) => el(id) as HTMLInputElement;
const canvas = el("world") as HTMLCanvasElement;
const loader = new GLTFLoader(),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.02, 40);
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const effects = new Trails(),
  stand = new T.Group(),
  pivot = new T.Group(),
  motes = hall(scene);
scene.add(stand, effects);
stand.add(pivot);
const events = new AbortController(),
  signal = events.signal;
const models = new Map<WeaponId, T.Object3D[]>(),
  display = new Map<WeaponId, T.Object3D[]>();
const assets: T.Object3D[] = [];
const progress = fresh();
const unlockAll = () =>
  slots.forEach((id) => unlock(progress, weapon(id).unlock));
unlockAll();
const script = document.querySelector<HTMLScriptElement>(
  'script[type="module"]',
)!;
const base = new URL(
  script.src.includes("/assets/") ? "../" : "./",
  script.src.includes("/assets/") ? script.src : location.href,
);
async function load(path: string) {
  const g = await loader.loadAsync(new URL(path.slice(1), base).href);
  assets.push(g.scene);
  return g.scene;
}
async function model(id: WeaponId) {
  if (models.has(id)) return;
  const g = await load(weapon(id).model);
  const nodes = weapon(id).sockets.map((s) => g.getObjectByName(s.hand)!);
  models.set(id, nodes);
  display.set(
    id,
    nodes.map((n) => n.clone()),
  );
}
function dispose() {
  events.abort();
  for (const name of ["reduce", "all", "low"]) check(name).onchange = null;
  renderer.setAnimationLoop(null);
  effects.dispose();
  const materials = new Set<T.Material>(),
    geos = new Set<T.BufferGeometry>(),
    tex = new Set<T.Texture>();
  for (const parent of [scene, ...assets, ...[...models.values()].flat()])
    parent.traverse((n) => {
      if (n instanceof T.SkinnedMesh) n.skeleton.dispose();
      if (
        n instanceof T.Mesh ||
        n instanceof T.Points ||
        n instanceof T.Sprite
      ) {
        geos.add(n.geometry);
        materials.add(n.material);
        if (n.material.map) tex.add(n.material.map);
      }
    });
  for (const entry of [...geos, ...materials, ...tex]) entry.dispose();
  scene.clear();
  renderer.dispose();
  canvas.dataset.disposed = "true";
}
async function run() {
  el("notice").textContent = "Opening the armoury…";
  const [jack] = await Promise.all([
    load("/assets/characters/jack/jack.glb"),
    ...slots.map(model),
  ]);
  const mount = new Loadout(mapSockets(jack), models);
  signal.addEventListener("abort", () => mount.dispose(), { once: true });
  scene.add(jack);
  jack.visible = false;
  let selected: WeaponId = "echo_blade",
    choice: Ordinary = "echo_blade",
    trial = false,
    wheel = false,
    sticky = false,
    combo = 0;
  let age = 0,
    yaw = 0,
    tilt = 0,
    zoom = 1,
    action: Action = "idle",
    start = 0,
    energy = 100,
    approach = 0,
    serial = 0,
    shake = 0,
    noticeUntil = 0,
    requested: Ordinary | undefined;
  let mode: "idle" | "attack" | "recovery" = "idle";
  let token = 0;
  const notice = (text: string) => {
    el("notice").textContent = text;
    noticeUntil = age + 2;
  };
  let gait: Action = "idle";
  const engine = new Armoury(progress, {
    sockets: mount,
    stamina: {
      spend: (n) => {
        if (energy < n) return false;
        energy -= n;
        return true;
      },
    },
    combat: {
      state: () => mode,
      recoveryToken: () => (mode === "recovery" ? token : null),
      approveSwitch: () => mode !== "attack",
      approveAttack: (_id, _a, t) => t !== null || mode === "idle",
      echoCounter: () => {
        action = "block";
        start = age;
        notice("Echo Counter · Phase 3 parry required");
        return true;
      },
      resolve: () => {},
      advance: (n) => {
        const dist = Math.min(n, Math.max(0, 0.52 - approach));
        approach += dist;
        return dist;
      },
    },
    effects: {
      strike: (id, a, w) => effects.strike(id, a, w, mount.active),
      impulse: (s) => {
        if (!effects.reduced) shake = s * 0.13;
      },
    },
    animation: {
      play: (a) => {
        start = age;
        action = typeof a === "string" ? a : "idle";
        if (typeof a !== "string") {
          token = ++serial;
          mode = "attack";
        }
      },
    },
  });
  const s = engine.state;
  const owned = (id: WeaponId) =>
    id !== "divine_blade" && progress.owned.includes(id);
  function reset() {
    yaw = 0;
    tilt = 0;
    zoom = 1;
    approach = 0;
  }
  function show() {
    const d = engine.get(selected),
      sealed = selected === "divine_blade";
    jack.visible = trial;
    stand.visible = !trial;
    pivot.clear();
    effects.reset();
    const length = d.length,
      center = d.sockets[0].tip[1] - length / 2;
    for (const [i, node] of display.get(selected)!.entries()) {
      pivot.add(node);
      node.position.set(
        d.sockets.length === 2 ? (i === 0 ? 0.112 : -0.112) : 0,
        -center,
        0,
      );
      node.rotation.z = d.sockets.length === 2 ? (i === 0 ? -0.21 : 0.21) : 0;
    }
    pivot.scale.setScalar(
      (d.id === "earthbreaker" ? 1.39 : d.id === "twin_fangs" ? 1.31 : 1.57) /
        length,
    );
    stand.position.set(0, 1.08, 0);
    stand.rotation.z = selected === "twin_fangs" ? -0.2 : -0.45;
    el("details").innerHTML = sealed
      ? '<h3>Model study</h3><h2>Sealed</h2><p class="lore">A weapon beyond this cycle.</p>'
      : details(d, selected === s.current ? undefined : engine.get(s.current));
    el("list").innerHTML = slots
      .map(
        (id, i) =>
          '<button class="row ' +
          (selected === id ? "on " : "") +
          (owned(id) ? "" : "sealed") +
          '" data-id="' +
          id +
          '" aria-pressed="' +
          (id === selected) +
          '"><em>' +
          numeral[i] +
          "</em>" +
          icon(owned(id) ? id : "divine_blade") +
          "<div>" +
          weapon(id).name +
          (id === s.current
            ? "<span>◆ Equipped</span>"
            : owned(id)
              ? ""
              : "<span>Locked</span>") +
          "</div></button>",
      )
      .join("");
    el("locked").innerHTML = icon("divine_blade") + " Sealed";
    btn("equip").disabled =
      selected === s.current || !owned(selected) || !!s.requested;
    el("equip").innerHTML =
      selected === s.current
        ? "Equipped"
        : owned(selected)
          ? "<kbd>Enter</kbd> Equip"
          : "Locked";
    el("inspect").classList.toggle("active", !trial);
    el("trial").classList.toggle("active", trial);
    el("track").hidden = !trial;
    el("hint").textContent = trial
      ? "1–4  Switch   ·   Z  Sheathe   ·   Q  Ability"
      : "Drag to rotate   ·   Scroll to zoom";
  }
  function inspect(id: WeaponId) {
    if (s.requested || engine.action) return;
    trial = false;
    selected = id;
    reset();
    show();
  }
  function field() {
    selected = s.current;
    trial = true;
    reset();
    show();
  }
  function choose(id: WeaponId, shift = false) {
    if (id === s.current) {
      selected = id;
      show();
      return;
    }
    const result = engine.request({ id, shift });
    if (result !== "started") {
      notice(result === "locked" ? "Weapon locked" : "Transition unavailable");
      return;
    }
    requested = s.requested;
    notice(shift ? "Echo Shift" : "Equipping " + weapon(id).name);
    btn("equip").disabled = true;
  }
  function strike(kind: "light" | "special" | "heavy") {
    if (!trial) field();
    if (!engine.drawn) {
      notice("Press Z to draw");
      return;
    }
    const ok = engine.attack(kind, combo);
    if (ok && kind === "light")
      combo = (combo + 1) % engine.get(s.current).combo.length;
    if (!ok)
      notice(
        s.readyIn[s.current] > 0 && kind === "special"
          ? "Ability cooling down"
          : "Recovering or low stamina",
      );
  }
  function renderWheel() {
    const w = engine.get(choice);
    el("wheelText").innerHTML =
      icon(owned(choice) ? choice : "divine_blade") +
      "<h2>" +
      w.name +
      "</h2><strong>" +
      w.category +
      "</strong><p>" +
      (owned(choice) ? w.ability.description : "Locked") +
      "</p>";
    el("choices").innerHTML = slots
      .map(
        (id, i) =>
          '<button data-id="' +
          id +
          '" class="choice ' +
          (choice === id ? "active" : "") +
          '" style="left:' +
          [50, 89, 50, 11][i] +
          "%;top:" +
          [11, 50, 89, 50][i] +
          '%">' +
          icon(owned(id) ? id : "divine_blade") +
          weapon(id).name +
          "</button>",
      )
      .join("");
  }
  function open(click = false) {
    wheel = true;
    sticky = click;
    choice = s.current;
    renderWheel();
    el("wheel").classList.add("open");
  }
  function close(confirm = false) {
    if (!wheel) return;
    wheel = false;
    el("wheel").classList.remove("open");
    if (confirm)
      choose(choice, mode === "recovery" && routes[s.current][0] === choice);
  }
  function back() {
    if (wheel) close();
    else if (!el("optionsMenu").hidden) el("optionsMenu").hidden = true;
    else if (trial) {
      engine.cancelAction();
      mode = "idle";
      requested = undefined;
      inspect(s.current);
    } else if (selected !== s.current) inspect(s.current);
    else field();
  }
  el("notice").textContent = "";
  el("track").innerHTML =
    '<div id="phase"></div><div class="bar" id="bar"></div><div class="actions"><button id="light">Light</button><button id="heavy">Heavy</button><button id="special">Ability</button><button id="shift">Echo Shift</button><button id="guard">Guard</button></div>';
  function click(id: string, fn: () => void) {
    el(id).addEventListener("click", fn, { signal });
  }
  click("light", () => strike("light"));
  click("heavy", () => strike("heavy"));
  click("special", () => strike("special"));
  click("guard", () => {
    if (!engine.action) {
      action = "block";
      start = age;
    }
  });
  click("shift", () => choose(routes[s.current][0], true));
  click("inspect", () => {
    if (trial) back();
  });
  click("trial", field);
  click("back", back);
  click("reset", reset);
  click("equip", () => choose(selected));
  click("wheelBtn", () => open(true));
  click("options", () => {
    el("optionsMenu").hidden = !el("optionsMenu").hidden;
  });
  if (import.meta.env.DEV)
    click("concept", () => {
      el("optionsMenu").hidden = true;
      void model("divine_blade").then(() => inspect("divine_blade"));
    });
  else el("concept").hidden = true;
  check("all").onchange = () => {
    if (check("all").checked) unlockAll();
    else {
      engine.cancelAction();
      requested = undefined;
      mode = "idle";
      Object.assign(progress, fresh());
      s.current = selected = "echo_blade";
      s.previous = undefined;
      mount.attach(s.current, engine.drawn);
      combo = 0;
    }
    show();
  };
  check("reduce").checked = effects.reduced = matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  check("reduce").onchange = () => (effects.reduced = check("reduce").checked);
  check("low").onchange = () => {
    effects.quality = check("low").checked ? "low" : "high";
    resize();
  };
  el("list").addEventListener(
    "click",
    (e) => {
      const id = (e.target as Element).closest("button")?.dataset
        .id as Ordinary;
      if (id) inspect(id);
    },
    { signal },
  );
  el("wheel").addEventListener(
    "click",
    (e) => {
      const id = (e.target as Element).closest("button")?.dataset
        .id as Ordinary;
      if (id) {
        choice = id;
        close(true);
      } else if (sticky) close();
    },
    { signal },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase(),
        digit = slots[Number(key) - 1],
        arrow = ["arrowup", "arrowright", "arrowdown", "arrowleft"].indexOf(
          key,
        );
      if (key === "escape") {
        back();
        return;
      }
      if (key === "t") {
        if (!wheel) open();
        return;
      }
      if (wheel) {
        e.preventDefault();
        if (digit || arrow >= 0) {
          choice = digit || slots[arrow];
          renderWheel();
        } else if (key === "enter") close(true);
        return;
      }
      if (digit) {
        choose(digit, mode === "recovery" && routes[s.current][0] === digit);
        return;
      }
      if (
        key === "enter" &&
        document.activeElement instanceof HTMLButtonElement
      )
        return;
      if (arrow >= 0) {
        e.preventDefault();
        inspect(
          slots[
            (slots.indexOf(selected as Ordinary) +
              (arrow === 0 || arrow === 3 ? 3 : 1)) %
              4
          ],
        );
        return;
      }
      if (key === "enter") choose(selected);
      if (key === "r") reset();
      if (key === "z") {
        if (!trial) field();
        if (engine.draw()) notice(engine.drawn ? "Drawn" : "Sheathed");
      }
      if (key === "q") strike("special");
      if (key === "w") {
        if (!trial) field();
        gait = e.shiftKey ? "sprint" : "walk";
      }
      if (key === "j") strike("light");
      if (key === "k") strike("heavy");
      if (key === " ") {
        e.preventDefault();
        if (trial) back();
        else field();
      }
      if (key === "a" || key === "d") yaw += key === "a" ? -0.21 : 0.21;
    },
    { signal },
  );
  window.addEventListener(
    "keyup",
    (e) => {
      if (e.code === "KeyW") gait = "idle";
      if (e.code === "KeyT" && !sticky) close(true);
    },
    { signal },
  );
  window.addEventListener(
    "blur",
    () => {
      close();
      gait = "idle";
      engine.interrupt();
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (wheel) {
        const id = direction(
          e.clientX - innerWidth / 2,
          e.clientY - innerHeight * 0.47,
        );
        if (id && choice !== id) {
          choice = id;
          renderWheel();
        }
      } else if (canvas.hasPointerCapture(e.pointerId)) {
        yaw += e.movementX * 0.012;
        tilt = T.MathUtils.clamp(tilt + e.movementY * 0.01, -1, 1);
      }
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      canvas.setPointerCapture(e.pointerId);
      el("optionsMenu").hidden = true;
    },
    { signal },
  );
  canvas.addEventListener(
    "wheel",
    (e) => (zoom = T.MathUtils.clamp(zoom - e.deltaY * 0.001, 0.71, 1.62)),
    { signal },
  );
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, effects.quality === "low" ? 0.75 : 1.45),
    );
    renderer.setSize(innerWidth, innerHeight, false);
  }
  resize();
  window.addEventListener("resize", resize, { signal });
  show();
  function step() {
    const dt = 1 / 60;
    age += dt;
    if (engine.action)
      mode = engine.action.phase === "Recovery" ? "recovery" : "attack";
    else mode = "idle";
    engine.tick(dt);
    if (requested && !s.requested) {
      requested = undefined;
      selected = s.current;
      combo = 0;
      reset();
      show();
      notice(engine.action?.attack.name ?? weapon(selected).name);
    }
    if (!engine.action) {
      energy = Math.min(100, energy + dt * 15);
      approach = Math.max(0, approach - dt * 0.82);
    }
    if (!trial) return;
    const a = engine.action;
    jack.rotation.y = 2.55 + yaw;
    jack.position.set(-0.2 - approach * 0.45, 0, approach * 0.79);
    if (
      action !== "idle" &&
      age - start > engine.get(s.current).animations[action]
    )
      action = "idle";
    pose(
      jack,
      s.current,
      a?.attack ?? (action === "idle" ? gait : action),
      a?.elapsed ?? age - start,
    );
    if (engine.drawn)
      effects.step(dt, s.current, mount.active, a?.attack, a?.elapsed);
    else effects.reset();
  }
  let last = performance.now(),
    acc = 0,
    count = 0,
    time = last,
    lastAction: unknown;
  renderer.setAnimationLoop((now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= 1 / 60) {
      step();
      acc -= 1 / 60;
    }
    if (age > noticeUntil) el("notice").textContent = "";
    const a = engine.action;
    if (trial) {
      const cooldown = s.readyIn[s.current];
      el("phase").textContent =
        (a
          ? a.attack.name + " · " + a.phase
          : engine.drawn
            ? "Ready"
            : "Sheathed") +
        "   /   " +
        Math.floor(energy) +
        " stamina";
      btn("shift").disabled = mode !== "recovery" || !!s.requested;
      btn("special").textContent =
        cooldown > 0 ? cooldown.toFixed(1) + " s" : "Ability";
      if (lastAction !== a) {
        lastAction = a;
        el("bar").innerHTML =
          "<b></b>" +
          (a
            ? a.attack.windows
                .map(
                  (w) =>
                    '<i style="left:' +
                    (100 * w.start) / a.attack.seconds +
                    "%;width:" +
                    (100 * (w.end - w.start)) / a.attack.seconds +
                    '%"></i>',
                )
                .join("")
            : "");
      }
      if (a)
        (el("bar").firstChild as HTMLElement).style.width =
          (100 * a.elapsed) / a.attack.seconds + "%";
    }
    pivot.rotation.set(
      tilt,
      yaw + (effects.reduced ? 0 : 0.24 * Math.sin(age * 0.68)),
      0,
    );
    stand.position.y =
      1.072 + (effects.reduced ? 0 : 0.023 * Math.sin(age * 1.45));
    stand.scale.setScalar(s.requested ? 0.84 : 1);
    motes.position.y = 0.38 * Math.sin(age * 0.26);
    camera.position.set(
      0,
      1.37 + shake * Math.sin(age * 76),
      trial ? 6.15 : 4.15,
    );
    camera.lookAt(0, trial ? 0.69 : 1.04, 0);
    shake *= 0.88;
    camera.zoom = zoom * Math.min(1, camera.aspect / 1.4);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    count++;
    if (now - time > 1000) {
      el("perf").textContent =
        Math.round((1000 * count) / (now - time)) +
        " fps · " +
        renderer.info.render.calls +
        " draws · " +
        renderer.info.render.triangles +
        " triangles";
      count = 0;
      time = now;
    }
  });
  canvas.dataset.ready = "true";
  window.addEventListener("pagehide", dispose, { once: true, signal });
  if (import.meta.hot) import.meta.hot.dispose(dispose);
}
run().catch((err) => {
  console.error(err);
  el("notice").textContent = "Unable to load local assets";
  dispose();
});
