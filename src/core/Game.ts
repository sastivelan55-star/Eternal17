import { CinematicDirector } from "../cinematics/CinematicDirector";
import { GameLoop } from "./GameLoop";
import { GameStateManager, type State } from "./GameStateManager";
import { SceneManager } from "./SceneManager";
import { Renderer } from "./Renderer";
import { PhysicsWorld } from "../engine/PhysicsWorld";
import { InputManager } from "../engine/InputManager";
import { AudioManager } from "../engine/AudioManager";
import { AssetManager } from "../engine/AssetManager";
import { SaveStore, type SaveV3 } from "../save/SaveStore";
import { parse, defaults, storageKey, type Settings } from "../config/Settings";
import { settingsMenu } from "../ui/SettingsMenu";
import { controls, credits, info, nav } from "../ui/Menu";
import { progress, notice } from "../ui/LoadingScreen";
import { debugKey, updateDebug } from "../ui/DebugOverlay";
import { UnifiedHUD } from "../integration/UnifiedHUD";
import { CycleManager } from "../cycle-system/CycleManager";
import { ReapingCinematics } from "../cycle-cinematics/ReapingCinematics";
import { ResetCoordinator } from "../world-reset/ResetCoordinator";
import { OpeningPrologue } from "../story-system/OpeningPrologue";
import { OpeningGodBattle } from "../story-system/OpeningGodBattle";
import { restore as restoreWeaponProgress, serialize as serializeWeaponProgress } from "../weapon-system/inventory/progress";

const paint = () =>
  new Promise<void>((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => done())),
  );

export class Game {
  root = document.querySelector<HTMLElement>("#ui")!;
  canvas = document.querySelector("canvas")!;
  renderer!: Renderer;
  input!: InputManager;
  state = new GameStateManager();
  audio = new AudioManager();
  scenes = new SceneManager(this.state.clock.bus, this.audio);
  assets = new AssetManager();
  saves = new SaveStore();
  settings = { ...defaults };
  speed = 1;
  hud?: UnifiedHUD;
  cycleManager = new CycleManager(this.state.clock);
  resetCoordinator = new ResetCoordinator(this.cycleManager);
  private reapingCinema?: ReapingCinematics;
  private prologue?: OpeningPrologue;
  private godBattle?: OpeningGodBattle;
  private availableSave: SaveV3 | null = null;
  private playtime = 0;
  private events = new AbortController();
  private intro?: CinematicDirector;
  private shadowElapsed = 0;
  private loop = new GameLoop(
    () => {
      if (this.input.active && !document.hidden && !this.hud?.anyOverlayOpen) {
        this.scenes.current?.fixed(this.input);
      }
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
      await this.saves
        .loadSlot("autosave")
        .then((found) => {
          this.availableSave = found;
          if (found) notice("Save detected. Continue available.");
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

  private async switchScene(world: boolean, first = false, resumeSave: SaveV3 | null = null) {
    try {
      this.loop.stop();
      this.hud?.dispose();
      this.hud = undefined;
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

      const weaponProgress = resumeSave?.weaponProgressJson
        ? restoreWeaponProgress(resumeSave.weaponProgressJson)
        : undefined;

      this.scenes.enter(
        world,
        asset,
        resumeSave
          ? {
              spawnPos: resumeSave.position,
              weaponProgress,
              discoveredLocations: resumeSave.locations as never,
              reflectionTendencies: resumeSave.reflectionTendencies ?? null,
              waypoints: resumeSave.waypoints ?? [],
              cycleManager: this.cycleManager,
              memoriesSnapshot: resumeSave.memoriesSnapshot,
              discoveredScars: resumeSave.discoveredScars,
              echoRecords: resumeSave.echoRecords,
              completedSeals: resumeSave.seals,
              lyraTrust: resumeSave.lyraTrust,
              braceletKept: resumeSave.braceletKept,
              storyState: resumeSave.storyState,
            }
          : { cycleManager: this.cycleManager },
        {
          onDiscovery: (name, sub) => this.hud?.showDiscovery(name, sub),
          onBossBanner: (title, sub) => this.hud?.showBossBanner(title, sub),
          onEchoCounter: () => this.hud?.showDiscovery("ECHO COUNTER", "Perfect Parry Riposte"),
          onOpenDialogue: (npcId) => this.hud?.openDialogue(npcId),
          onOpenPuzzle: (sealId) => this.hud?.openPuzzle(sealId),
          onOpenElyon: (unlocked) => this.hud?.openElyon(unlocked),
        },
      );
      this.configure();
      progress(85);
      this.frame(0);
      await paint();
      if (this.state.state === "ERROR") return;
      if (world) {
        this.cycleManager.events.clear();
        this.wireCycleEvents();
        this.scenes.current?.registerResetSubsystems(this.resetCoordinator);
        this.state.clock.reset(resumeSave?.cycle ?? 1);
        if (resumeSave) {
          this.state.clock.remaining = resumeSave.remaining;
          this.playtime = resumeSave.playtime;
          if (resumeSave.cycleSummaries) {
            this.cycleManager.history.summaries.push(...resumeSave.cycleSummaries);
          }
          if (this.scenes.current?.player) {
            this.scenes.current.player.health = resumeSave.health;
            this.scenes.current.player.motor.stamina.current = resumeSave.stamina;
          }
        } else {
          this.playtime = 0;
        }
        this.speed = 1;
      }
      this.show(world ? (resumeSave ? "DEVELOPMENT_WORLD" : "PROLOGUE") : "MAIN_MENU");
      progress(100);
      if (!document.hidden) this.loop.start();
    } catch (e) {
      this.fail(e);
    }
  }

  private wireCycleEvents() {
    this.cycleManager.events.on("ReapingWarning", ({ message }) => {
      this.hud?.showDiscovery("THE REAPING APPROACHES", message);
    });
    this.cycleManager.events.on("DivinePresenceDetected", () => {
      this.hud?.showDiscovery(
        "A SHADOW BEYOND THE CLOUDS",
        "A vast presence gathers above Aetheria.",
      );
    });
    this.cycleManager.events.on("ReapingStarted", () => {
      const s = this.scenes.current;
      if (!s?.player) return;
      this.reapingCinema?.showSubtitle(
        "Malith",
        "Once more, your world shall sustain mine.",
        4.2,
      );
      this.hud?.showBossBanner("THE REAPING", "Resource Extraction & Invasion");
      s.reapingDirector?.beginReaping(
        s.enemies,
        s.player.motor.position,
        s.destructibles,
      );
    });
  }

  private completeCycleReset() {
    this.resetCoordinator.executeReset(() => {
      void this.saveCurrentSession().catch(console.warn);
    });
    this.speed = 1;
    this.hud?.showDiscovery(
      `17:00 · CYCLE ${String(this.cycleManager.cycle).padStart(2, "0")}`,
      "The world forgets. You remember.",
    );
  }

  private async saveCurrentSession() {
    const s = this.scenes.current;
    if (!s?.world || !s.player) return;
    const pos = s.player.motor.position;
    const refl = s.enemies?.entities.find((e) => e.def.id === "forgotten_reflection");
    const save: SaveV3 = {
      version: 3,
      id: "autosave",
      playerName: "Jack",
      chapter: "Aetheria",
      cycle: this.state.clock.cycle,
      remaining: this.state.clock.remaining,
      position: [pos.x, pos.y, pos.z],
      health: s.player.health,
      stamina: s.player.motor.stamina.current,
      weapons: s.combat ? [...s.combat.armoury.progress.owned] : ["echo_blade"],
      inventory: [],
      abilities: s.combat ? [...s.combat.armoury.progress.abilities] : ["echo_blade"],
      seals: s.puzzles ? s.puzzles.serialize() : [],
      locations: s.discovery ? [...s.discovery.discovered] : [],
      memories: s.memory ? s.memory.getAll().map((m) => m.id) : [],
      decisions: {},
      playtime: this.playtime,
      lastSaved: Date.now(),
      weaponProgressJson: s.combat
        ? serializeWeaponProgress(s.combat.armoury.progress)
        : undefined,
      waypoints: s.worldMap ? [...s.worldMap.model.waypoints] : [],
      reflectionTendencies: refl?.adaptation?.getTendencySnapshot(Date.now()) ?? null,
      cycleState: this.cycleManager.state,
      memoriesSnapshot: s.memory?.serialize(),
      discoveredScars: s.memoryScars?.serializeDiscovered() ?? [],
      cycleSummaries: [...this.cycleManager.history.summaries],
      echoRecords: s.echoPlayback ? [...s.echoPlayback.getRecords()] : [],
      lyraTrust: s.lyraTrust,
      braceletKept: s.braceletKept,
      storyState: s.story,
    };
    await this.saves.saveSlot(save);
    this.availableSave = save;
    notice("Progress saved.");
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
    if (this.input.active && !this.hud?.anyOverlayOpen) this.show("PAUSED");
  }

  replay() {
    const s = this.scenes.current;
    s?.player?.reset(0, 88, (u, v) => s.heightMap?.sampleHeight(u, v) ?? 0);
    this.show("CINEMATIC");
  }

  private resume(capture: boolean) {
    this.show("DEVELOPMENT_WORLD");
    if (capture) this.input.capture();
  }

  private show(next: State) {
    this.intro?.dispose();
    this.intro = undefined;
    this.prologue?.dispose();
    this.prologue = undefined;
    this.godBattle?.dispose();
    this.godBattle = undefined;
    this.hud?.dispose();
    this.hud = undefined;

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
          Continue: this.availableSave
            ? () => this.switchScene(true, false, this.availableSave)
            : null,
          "New Game": () => this.switchScene(true),
          Settings: settings,
          Controls: () => this.show("CONTROLS"),
          Credits: () => this.show("CREDITS"),
        });
        break;
      case "PAUSED":
        nav(root, true, {
          Resume: () => this.resume(true),
          "Save Progress": () => {
            void this.saveCurrentSession().catch(console.warn);
          },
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
      case "PROLOGUE":
        this.prologue = new OpeningPrologue(root, this.settings.reduced, () => {
          this.show("GOD_BATTLE");
        });
        break;
      case "GOD_BATTLE":
        this.godBattle = new OpeningGodBattle(root, () => {
          if (scene) scene.story.openingCompleted = true;
          this.show("CINEMATIC");
        });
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
            scene?.restoreWorld();
            player!.reset(0, 88, (u, v) => scene?.heightMap?.sampleHeight(u, v) ?? 0);
            this.resume(true);
          },
          "Main Menu": () => this.switchScene(false),
        });
        root.querySelector("h2")!.textContent = "The Reaping";
        break;
      case "DEVELOPMENT_WORLD":
        this.reapingCinema?.dispose();
        this.reapingCinema = new ReapingCinematics(root);
        this.hud = new UnifiedHUD(
          root,
          scene!,
          (anyOpen) => {
            if (anyOpen && document.pointerLockElement) {
              document.exitPointerLock();
            }
          },
          import.meta.env.DEV,
          {
            getCycleInfo: () => ({
              cycle: this.cycleManager.cycle,
              remaining: this.cycleManager.remaining,
              state: this.cycleManager.state,
              objective: this.cycleManager.objective,
              speed: this.speed,
              resetDurationMs: this.resetCoordinator.lastReport?.durationMs ?? null,
            }),
            getSummaries: () => this.cycleManager.history.summaries,
            jumpToRemaining: (sec) => this.cycleManager.jumpToRemaining(sec),
            triggerReaping: () => this.cycleManager.jumpToRemaining(0),
            triggerCollapse: () =>
              scene?.reapingDirector?.triggerCollapse(scene.destructibles),
            triggerNextCycle: () => this.completeCycleReset(),
            setSpeed: (sp) => {
              this.speed = sp;
            },
          },
        );
        this.hud.update(0, this.state.clock.display);
        break;
    }
  }

  private key(e: KeyboardEvent) {
    if (import.meta.env.DEV) debugKey(this, e);
    if (e.code === "Tab" && this.state.state === "DEVELOPMENT_WORLD") {
      e.preventDefault();
      this.hud?.toggleWheel();
      return;
    }
    if (e.code === "KeyI" && this.state.state === "DEVELOPMENT_WORLD") {
      this.hud?.toggleEquip();
      return;
    }
    if (e.code === "KeyM" && this.state.state === "DEVELOPMENT_WORLD") {
      this.hud?.toggleMap();
      return;
    }
    if (e.code === "KeyJ" && this.state.state === "DEVELOPMENT_WORLD") {
      this.hud?.toggleJournal();
      return;
    }
    if (e.code === "Escape") {
      if (this.prologue) {
        this.prologue.skip();
        return;
      }
      if (this.godBattle) {
        this.godBattle.skip();
        return;
      }
      if (this.reapingCinema?.rebirthActive && this.cycleManager.cycle >= 2) {
        this.reapingCinema.skip();
        return;
      }
      if (this.hud?.anyOverlayOpen) {
        this.hud.toggleWheel(false);
        this.hud.toggleEquip(false);
        this.hud.toggleMap(false);
        this.hud.toggleJournal(false);
        this.hud.closeAllPhase8Overlays();
        return;
      }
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
    if (this.state.state === "PROLOGUE" && this.prologue) {
      this.prologue.update(dt, innerWidth / Math.max(1, innerHeight));
      this.input.flush();
      this.renderer.render(this.prologue.scene, this.prologue.camera);
      return;
    }

    if (this.state.state === "GOD_BATTLE" && this.godBattle) {
      this.godBattle.update(dt, this.input, innerWidth / Math.max(1, innerHeight));
      this.input.flush();
      this.renderer.render(this.godBattle.scene, this.godBattle.camera);
      return;
    }

    const scene = this.scenes.current;
    if (!scene) return;
    const active = this.input.active && !this.hud?.anyOverlayOpen;
    if (this.intro?.update(dt)) this.resume(false);

    if (active) {
      if (this.reapingCinema?.rebirthActive) {
        this.reapingCinema.update(dt, this.cycleManager.cycle, this.cycleManager.cycle >= 2);
      } else {
        if (!scene.story.countdownFrozen) {
          this.cycleManager.tick(dt, import.meta.env.DEV ? this.speed : 1);
        }
        this.playtime += dt;

        if (scene.world && scene.player) {
          scene.reapingDirector?.update(
            dt,
            scene.enemies,
            scene.player.motor.position,
            scene.destructibles,
            () => {
              this.reapingCinema?.startRebirth(
                this.cycleManager.cycle,
                this.cycleManager.cycle >= 2,
                () => this.completeCycleReset(),
              );
            },
            this.resetCoordinator,
          );

          // Jack's immortality & incapacitation handling
          if (scene.player.health <= 0) {
            const st = this.cycleManager.state;
            if (
              st === "RESOURCE_EXTRACTION" ||
              st === "MONSTER_INVASION" ||
              st === "DIVINE_ARRIVAL" ||
              st === "IMMINENT_REAPING"
            ) {
              scene.reapingDirector?.triggerCollapse(scene.destructibles);
            } else {
              // Checkpoint recovery outside The Reaping (preserves time & discoveries)
              scene.player.reset(
                0,
                88,
                (u, v) => scene.heightMap?.sampleHeight(u, v) ?? 4.0,
              );
              scene.player.health = scene.player.maxHealth;
              scene.player.motor.stamina.current = scene.player.motor.stamina.max;
              this.hud?.showDiscovery("DIVINE RESURGENCE", "Returned to Dawnfall Village.");
            }
          }
        }
      }
    }

    scene.update(
      scene.world && !active && !this.intro ? 0 : dt,
      this.input,
      this.settings,
      alpha,
      this.state.clock.remaining,
    );

    if (import.meta.env.DEV) scene.physics?.refresh();
    if (this.hud && active) {
      this.hud.update(dt, this.state.clock.display);
    } else if (this.hud && this.hud.anyOverlayOpen) {
      this.hud.update(0, this.state.clock.display);
    }

    if (
      scene.world &&
      this.renderer.gl.shadowMap.enabled &&
      (active || this.intro)
    ) {
      this.shadowElapsed += dt;
      if ((scene.player?.motor.speed ?? 0) > 0.1 ? this.shadowElapsed >= 0.12 : this.shadowElapsed >= 0.4) {
        this.renderer.gl.shadowMap.needsUpdate = true;
        this.shadowElapsed = 0;
      }
    }
    this.input.flush();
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
    this.prologue?.dispose();
    this.godBattle?.dispose();
    this.reapingCinema?.dispose();
    this.hud?.dispose();
    this.events.abort();
    this.input.dispose();
    this.scenes.exit();
    this.assets.dispose();
    this.audio.dispose();
    this.saves.dispose();
    this.renderer.dispose();
  }
}
