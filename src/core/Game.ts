import { CinematicDirector } from "../cinematics/CinematicDirector";
import { GameLoop } from "./GameLoop";
import { GameStateManager, type State } from "./GameStateManager";
import { SceneManager } from "./SceneManager";
import { Renderer } from "./Renderer";
import { PhysicsWorld } from "../engine/PhysicsWorld";
import { InputManager } from "../engine/InputManager";
import { AudioManager } from "../engine/AudioManager";
import { AssetManager } from "../engine/AssetManager";
import { SaveStore } from "../save/SaveStore";
import { parse, defaults, storageKey, type Settings } from "../config/Settings";
import { settingsMenu } from "../ui/SettingsMenu";
import { controls, credits, info, nav } from "../ui/Menu";
import { progress, notice } from "../ui/LoadingScreen";
import { debugKey, updateDebug } from "../ui/DebugOverlay";

const paint = () =>
  new Promise<void>((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => done())),
  );
export class Game {
  root = document.querySelector<HTMLElement>("#ui")!;
  canvas = document.querySelector("canvas")!;
  renderer!: Renderer;
  input!: InputManager;
  scenes = new SceneManager();
  state = new GameStateManager();
  audio = new AudioManager();
  assets = new AssetManager();
  saves = new SaveStore();
  settings = { ...defaults };
  speed = 1;
  private events = new AbortController();
  private intro?: CinematicDirector;
  private timer?: HTMLElement;
  private shadowElapsed = 0;
  private loop = new GameLoop(
    () => {
      if (this.input.active && !document.hidden)
        this.scenes.current?.player?.fixed(this.input);
    },
    (dt, alpha) => this.frame(dt, alpha),
    (e) => this.fail(e),
  );
  async boot() {
    try {
      this.state.set("LOADING");
      try {
        this.settings = parse(
          JSON.parse(localStorage.getItem(storageKey) ?? "null"),
        );
      } catch (e) {
        console.warn(e);
        notice("Preferences unavailable. Using defaults.");
      }
      this.renderer = new Renderer(this.canvas);
      this.input = new InputManager(
        this.canvas,
        (e) => this.key(e),
        () => this.pause(),
        notice,
      );
      const opts = { signal: this.events.signal };
      window.addEventListener("resize", () => this.configure(), opts);
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.hidden) {
            this.pause();
            this.input.clear();
            this.audio.pause(true);
            this.loop.stop();
          } else if (this.scenes.current && this.state.state !== "ERROR") {
            this.audio.pause(
              this.state.parent === "PAUSED" && !this.input.active,
            );
            this.loop.start();
          }
        },
        opts,
      );
      window.addEventListener(
        "pointerdown",
        () => this.audio.unlock(this.settings),
        opts,
      );
      window.addEventListener(
        "keydown",
        () => this.audio.unlock(this.settings),
        opts,
      );
      this.root.addEventListener("click", () => this.audio.click(), opts);
      this.canvas.addEventListener(
        "webglcontextlost",
        (e) => {
          e.preventDefault();
          this.fail(
            Error(
              "Graphics context lost. Close other GPU-heavy tabs and retry.",
            ),
          );
        },
        opts,
      );
      window.addEventListener(
        "pagehide",
        (e) => {
          if (!e.persisted) this.dispose();
        },
        opts,
      );
      progress(12);
      void this.saves
        .hasSave()
        .then((found) => {
          if (found) notice("Save detected. Story playback is planned.");
        })
        .catch((e) => {
          console.warn(e);
          notice("Save storage unavailable. Preview remains playable.");
        });
      await Promise.all([
        this.assets.load("svg", "./favicon.svg", () => ""),
        document.fonts.load("500 32px Cinzel").catch(console.warn),
        document.fonts
          .load('italic 500 24px "Cormorant Garamond"')
          .catch(console.warn),
      ]);
      progress(32);
      try {
        await PhysicsWorld.init();
      } catch (e) {
        console.error(e);
        throw Error("Physics could not start. Enable WebAssembly and retry.");
      }
      progress(60);
      await this.switchScene(false, true);
    } catch (e) {
      this.fail(e);
    }
  }
  private async switchScene(world: boolean, first = false) {
    try {
      this.loop.stop();
      this.show("LOADING");
      progress(first ? 60 : 0);
      await paint();
      if (!first) {
        this.scenes.exit();
        progress(25);
        await paint();
      }
      const asset = world
        ? await this.assets
            .load("model", "./assets/characters/jack/jack.glb")
            .catch((e) => {
              console.warn("Jack GLB unavailable, building fallback", e);
              return undefined;
            })
        : undefined;
      this.scenes.enter(world, asset);
      this.configure();
      progress(85);
      this.frame(0);
      await paint();
      if (this.state.state === "ERROR") return;
      if (world) {
        this.state.clock.reset(1);
        this.speed = 1;
      }
      this.show(world ? "CINEMATIC" : "MAIN_MENU");
      progress(100);
      if (!document.hidden) this.loop.start();
    } catch (e) {
      this.fail(e);
    }
  }
  private configure() {
    const s = this.settings;
    document.body.classList.toggle("contrast", s.contrast);
    document.body.classList.toggle("reduced", s.reduced);
    document.body.classList.toggle("still", s.flashes);
    this.renderer.resize(s);
    this.scenes.current?.configure(s);
    this.audio.apply(s);
    this.loop.limit = Number(s.fps) || 0;
  }
  private apply(s: Settings) {
    try {
      if (s.fullscreen !== !!document.fullscreenElement) {
        const action = s.fullscreen
          ? document.documentElement.requestFullscreen()
          : document.exitFullscreen();
        void action.catch((e) => {
          console.warn(e);
          notice("Fullscreen denied. Try F11.");
        });
      }
    } catch (e) {
      console.warn(e);
      notice("Fullscreen unavailable. Try F11.");
    }
    this.settings = s;
    try {
      localStorage.setItem(storageKey, JSON.stringify(s));
    } catch (e) {
      console.warn(e);
      notice("Settings applied for this session only.");
    }
    this.configure();
    this.back();
  }
  private back = () => this.show(this.state.parent);
  private pause() {
    if (this.input.active) this.show("PAUSED");
  }
  replay() {
    this.scenes.current?.player?.reset();
    this.show("CINEMATIC");
  }
  private resume(capture: boolean) {
    this.show("DEVELOPMENT_WORLD");
    if (capture) this.input.capture();
  }
  private show(next: State) {
    this.intro?.dispose();
    this.intro = undefined;
    this.timer = undefined;
    const scene = this.scenes.current,
      player = scene?.player;
    if (player) player.motor.paused = next !== "DEVELOPMENT_WORLD";
    this.state.set(next);
    const root = this.root;
    root.replaceChildren();
    this.input.context(next === "DEVELOPMENT_WORLD");
    this.audio.pause(
      document.hidden ||
        next === "PAUSED" ||
        next === "EXPIRED" ||
        (this.state.parent === "PAUSED" && next === "SETTINGS"),
    );
    const settings = () => this.show("SETTINGS");
    switch (next) {
      case "MAIN_MENU":
        nav(root, false, {
          Continue: null,
          "New Game": () => this.switchScene(true),
          Settings: settings,
          Controls: () => this.show("CONTROLS"),
          Credits: () => this.show("CREDITS"),
        });
        break;
      case "PAUSED":
        nav(root, true, {
          Resume: () => this.resume(true),
          Controls: () => this.show("CONTROLS"),
          Settings: settings,
          "Main Menu": () => this.switchScene(false),
        });
        break;
      case "SETTINGS":
        settingsMenu(root, this.settings, (s) => this.apply(s), this.back);
        break;
      case "CONTROLS":
        info(root, "Controls", controls, this.back);
        break;
      case "CREDITS":
        info(root, "Credits", credits, this.back);
        break;
      case "CINEMATIC":
        this.intro = new CinematicDirector(
          player!,
          scene!.camera,
          root,
          this.settings.reduced,
        );
        root.querySelector("button")!.onclick = () => this.resume(true);
        break;
      case "EXPIRED":
        nav(root, true, {
          "Restart cycle": () => {
            this.state.clock.reset();
            this.speed = 1;
            player!.reset();
            this.resume(true);
          },
          "Main Menu": () => this.switchScene(false),
        });
        root.querySelector("h2")!.textContent = "The Reaping";
        break;
      case "DEVELOPMENT_WORLD":
        root.innerHTML =
          '<div class="hud adventurer"><div class="life"><i></i></div><div class="clock"><img src="./favicon.svg" alt=""><span id="cycle"></span></div><aside>WASD &nbsp; Move　·　Shift &nbsp; Walk　·　Click &nbsp; Look　·　Esc &nbsp; Pause</aside></div>';
        root.querySelector<HTMLElement>(".life i")!.style.width =
          (100 * player!.health) / player!.maxHealth + "%";
        this.timer = root.querySelector<HTMLElement>("#cycle")!;
        this.timer.textContent = this.state.clock.display;
        break;
    }
  }
  private key(e: KeyboardEvent) {
    if (import.meta.env.DEV) debugKey(this, e);
    if (e.code === "Escape") {
      if (this.intro) {
        this.resume(false);
        return;
      }
      if (this.input.active) this.pause();
      else if (this.state.state === "PAUSED") this.resume(true);
      else if (["SETTINGS", "CREDITS", "CONTROLS"].includes(this.state.state))
        this.back();
    }
    const items = [
      ...this.root.querySelectorAll<HTMLButtonElement>("nav button:enabled"),
    ];
    if (items.length && e.key.startsWith("Arrow")) {
      e.preventDefault();
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      items[
        (i +
          items.length +
          (["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1)) %
          items.length
      ].focus();
    }
  }
  private frame(dt: number, alpha = 1) {
    const scene = this.scenes.current!;
    const active = this.input.active;
    if (this.intro?.update(dt)) this.resume(false);
    if (active) scene.player?.update(dt, alpha, this.input, this.settings);
    if (import.meta.env.DEV) scene.physics?.refresh();
    scene.update(
      scene.world && !active && !this.intro ? 0 : dt,
      this.input,
      this.settings,
    );
    if (
      scene.world &&
      this.renderer.gl.shadowMap.enabled &&
      (active || this.intro)
    ) {
      this.shadowElapsed += dt;
      if (scene.player!.motor.speed > 0.1 || this.shadowElapsed >= 1 / 12) {
        this.renderer.gl.shadowMap.needsUpdate = true;
        this.shadowElapsed = 0;
      }
    }
    this.input.flush();
    if (active) {
      const c = this.state.clock;
      c.tick(dt * (import.meta.env.DEV ? this.speed : 1));
      if (this.timer && this.timer.textContent !== c.display)
        this.timer.textContent = c.display;
      if (!c.remaining) this.show("EXPIRED");
    }
    this.renderer.render(scene.scene, scene.camera);
    if (import.meta.env.DEV) updateDebug(this);
  }
  private fail(e: unknown) {
    console.error(e);
    this.loop.stop();
    this.state.set("ERROR");
    this.input?.context(false);
    progress(100);
    info(
      this.root,
      "Unable to start",
      "<p></p><p>Check browser graphics support, then select Retry to reload.</p>",
      () => location.reload(),
    );
    this.root.querySelector("p")!.textContent =
      e instanceof Error ? e.message : "Scene initialization failed.";
    this.root.querySelector("button")!.textContent = "Retry";
  }
  dispose() {
    this.loop.stop();
    this.intro?.dispose();
    this.events.abort();
    this.input.dispose();
    this.scenes.exit();
    this.assets.dispose();
    this.audio.dispose();
    this.saves.dispose();
    this.renderer.dispose();
  }
}
