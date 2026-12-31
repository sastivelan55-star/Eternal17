import { defaults } from "../../config/Settings";
import { GameLoop } from "../../core/GameLoop";
import { Renderer } from "../../core/Renderer";
import { AssetManager } from "../../engine/AssetManager";
import { InputManager } from "../../engine/InputManager";
import { PhysicsWorld } from "../../engine/PhysicsWorld";
import type { DifficultyPreset, EnemyId, WeaponCategory } from "../types";
import "../ui/enemy-hud.css";
import "./preview.css";
import { ReapingGroundsScene } from "./ReapingGroundsScene";

async function bootReapingGrounds(): Promise<void> {
  const canvas = document.querySelector("canvas")!;
  const ui = document.querySelector<HTMLElement>("#ui")!;

  await PhysicsWorld.init();
  const renderer = new Renderer(canvas);
  const assets = new AssetManager();
  const scene = new ReapingGroundsScene(ui, assets);

  const input = new InputManager(
    canvas,
    (e) => {
      if (e.code === "Escape") {
        if (scene.cinematics.active) scene.cinematics.skip();
        input.active = false;
        input.clear();
        return;
      }
      if (e.code === "Space") scene.triggerPlayerAction("jump");
      else if (e.code === "KeyJ") scene.triggerPlayerAction("light");
      else if (e.code === "KeyK") scene.triggerPlayerAction("heavy");
      else if (e.code === "KeyQ" || e.code === "KeyL")
        scene.triggerPlayerAction("parry");
      else if (e.code === "KeyE") scene.triggerPlayerAction("dodge");
      else if (e.code === "Digit1") scene.setWeaponCategory("echo_blade");
      else if (e.code === "Digit2") scene.setWeaponCategory("twin_fangs");
      else if (e.code === "Digit3") scene.setWeaponCategory("earthbreaker");
      else if (e.code === "Digit4") scene.setWeaponCategory("celestial_spear");
    },
    () => {},
    () => {},
  );

  canvas.addEventListener("pointerdown", (e) => {
    input.active = true;
    if (e.button === 0) scene.triggerPlayerAction("light");
    else if (e.button === 2) scene.triggerPlayerAction("heavy");
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  await scene.init();
  input.active = true;

  const configure = () => {
    renderer.resize(defaults);
    scene.camera.aspect = innerWidth / innerHeight;
    scene.camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", configure);
  configure();

  // Build Developer Panel, Player Status Bar & Telemetry Readout
  const panel = document.createElement("aside");
  panel.className = "p5-dev-panel";
  panel.innerHTML = `
    <div class="p5-dev-header">
      <span class="p5-dev-title">REAPING GROUNDS</span>
      <button class="p5-btn" data-act="toggle-panel">Hide</button>
    </div>
    <div class="p5-dev-body">
      <div class="p5-sec-title">Spawn Monster</div>
      <div class="p5-btn-grid">
        <button class="p5-btn" data-spawn="hollow_beast">Hollow Beast</button>
        <button class="p5-btn" data-spawn="stone_guardian">Stone Guardian</button>
        <button class="p5-btn" data-spawn="shadow_walker">Shadow Walker</button>
        <button class="p5-btn" data-spawn="venom_queen">Venom Queen</button>
        <button class="p5-btn" data-spawn="fallen_seraph">Fallen Seraph</button>
        <button class="p5-btn" data-spawn="forgotten_reflection">Forgotten Reflection</button>
      </div>
      <div class="p5-sec-title">Encounters</div>
      <div class="p5-btn-grid">
        <button class="p5-btn" data-scenario="group_hunt">Group Hunt (3)</button>
        <button class="p5-btn" data-scenario="mixed">Mixed Squad</button>
        <button class="p5-btn" data-scenario="puzzle_failure">Puzzle Failure</button>
        <button class="p5-btn" data-scenario="reaping_invasion">Reaping Invasion</button>
      </div>
      <div class="p5-sec-title">Controls &amp; Cinematics</div>
      <div class="p5-btn-grid">
        <button class="p5-btn" data-act="reset">Reset Encounter</button>
        <button class="p5-btn" data-act="heal">Restore Health</button>
        <button class="p5-btn" data-act="intro">Play Intro</button>
        <button class="p5-btn" data-act="skip">Skip Intro</button>
      </div>
      <div class="p5-sec-title">Difficulty</div>
      <select class="p5-select" data-select="difficulty">
        <option value="story">Story</option>
        <option value="balanced" selected>Balanced</option>
        <option value="challenging">Challenging</option>
      </select>
      <div class="p5-sec-title">Preview Weapon (1-4)</div>
      <select class="p5-select" data-select="weapon">
        <option value="echo_blade" selected>1 · Echo Blade</option>
        <option value="twin_fangs">2 · Twin Fangs</option>
        <option value="earthbreaker">3 · Earthbreaker</option>
        <option value="celestial_spear">4 · Celestial Spear</option>
      </select>
      <div class="p5-sec-title">Diagnostics</div>
      <label class="p5-check"><input type="checkbox" data-flag="aiEnabled" checked /> AI Enabled</label>
      <label class="p5-check"><input type="checkbox" data-flag="showAttackVolumes" /> Attack Volumes</label>
      <label class="p5-check"><input type="checkbox" data-flag="showNavigation" /> Navigation Graph</label>
      <label class="p5-check"><input type="checkbox" data-flag="showVisionCones" /> Vision Cones</label>
      <label class="p5-check"><input type="checkbox" data-flag="showHearingRange" /> Hearing Range</label>
      <label class="p5-check"><input type="checkbox" data-flag="showAiState" checked /> AI State &amp; Cooldowns</label>
      <label class="p5-check"><input type="checkbox" data-flag="showWeakPoints" checked /> Weak Points</label>
      <label class="p5-check"><input type="checkbox" data-flag="showTendencies" checked /> Learned Tendencies</label>
    </div>
  `;
  ui.appendChild(panel);

  const telemetry = document.createElement("pre");
  telemetry.className = "p5-telemetry";
  ui.appendChild(telemetry);

  const playerBar = document.createElement("div");
  playerBar.className = "p5-player-bar";
  ui.appendChild(playerBar);

  panel.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement;
    const spawn = target.dataset.spawn as EnemyId | undefined;
    if (spawn) scene.spawnMonster(spawn, (Math.random() - 0.5) * 8, -11);

    const scenario = target.dataset.scenario as
      | "group_hunt"
      | "mixed"
      | "puzzle_failure"
      | "reaping_invasion"
      | undefined;
    if (scenario) scene.spawnScenario(scenario);

    const act = target.dataset.act;
    if (act === "reset") scene.resetEncounter();
    else if (act === "heal") scene.restoreHealth();
    else if (act === "intro") scene.playIntro();
    else if (act === "skip") scene.cinematics.skip();
    else if (act === "toggle-panel") {
      panel.classList.toggle("collapsed");
      target.textContent = panel.classList.contains("collapsed")
        ? "Show"
        : "Hide";
    }
  });

  panel.addEventListener("change", (ev) => {
    const target = ev.target as HTMLInputElement | HTMLSelectElement;
    if (target.dataset.select === "difficulty") {
      scene.setDifficulty(target.value as DifficultyPreset);
    } else if (target.dataset.select === "weapon") {
      scene.setWeaponCategory(target.value as WeaponCategory);
    } else if (target.dataset.flag) {
      const key = target.dataset.flag as keyof typeof scene.flags;
      scene.flags[key] = (target as HTMLInputElement).checked;
    }
  });

  // Expose deterministic inspection API on window for automated Playwright smoke verification
  (window as unknown as Record<string, unknown>).__PHASE5__ = {
    scene,
    spawn: (id: EnemyId, x = 0, z = -10, intro = false) =>
      scene.spawnMonster(id, x, z, intro)?.instanceId ?? null,
    scenario: (
      s: "group_hunt" | "mixed" | "puzzle_failure" | "reaping_invasion",
    ) => scene.spawnScenario(s),
    action: (a: "light" | "heavy" | "parry" | "dodge" | "jump") =>
      scene.triggerPlayerAction(a),
    weapon: (w: WeaponCategory) => scene.setWeaponCategory(w),
    reset: () => scene.resetEncounter(),
    playIntro: (id?: EnemyId) => scene.playIntro(id),
    skipIntro: () => scene.cinematics.skip(),
    setFlag: (k: keyof typeof scene.flags, v: boolean) => {
      scene.flags[k] = v;
    },
    getMetrics: () => ({
      enemies: scene.controller.entities.length,
      calls: renderer.gl.info.render.calls,
      triangles: renderer.gl.info.render.triangles,
      playerHp: scene.ports.playerHealth,
      states: scene.controller.entities.map((e) => ({
        id: e.def.id,
        state: e.bb.state,
        hp: e.health.current,
        maxHp: e.health.max,
        phase: e.bb.currentPhase,
        brokenArmour: [...e.bb.brokenArmour],
        destroyedWeakPoints: [...e.bb.destroyedWeakPoints],
        flightDisabled: e.bb.flightDisabled,
        tendencies: e.adaptation?.getTendencySnapshot(),
      })),
    }),
  };

  let fpsFrames = 0;
  let fpsTime = 0;
  let fps = 60;

  // Spawn an initial Hollow Beast so the preview opens immediately ready to observe/fight
  scene.spawnMonster("hollow_beast", 0, -10);

  const loop = new GameLoop(
    () => {
      if (!document.hidden) scene.fixedStep(1 / 60, input);
    },
    (dt, alpha) => {
      fpsFrames++;
      fpsTime += dt;
      if (fpsTime >= 0.5) {
        fps = fpsFrames / fpsTime;
        fpsFrames = 0;
        fpsTime = 0;
      }

      scene.updateRender(dt, alpha, input);
      renderer.render(scene.scene, scene.camera);

      const hpPct = Math.round(
        (scene.ports.playerHealth / scene.ports.playerMaxHealth) * 100,
      );
      const poison = scene.controller.abilities.playerStatuses.get("poison");
      playerBar.innerHTML = `
        <div><strong>JACK</strong> · ${scene.ports.playerState.weaponCategory} ${
          poison
            ? `· <span style="color:#55d86b">POISON x${poison.stacks}</span>`
            : ""
        }</div>
        <div class="p5-player-hp-track"><div class="p5-player-hp-fill" style="width:${hpPct}%"></div></div>
        <div class="p5-controls-hint">WASD Move · Space Jump · J/LMB Light · K/RMB Heavy · Q Parry · E Dodge · 1-4 Weapons</div>
      `;

      const lines: string[] = [
        `FPS ${fps.toFixed(1)} | Calls ${renderer.gl.info.render.calls} | Tris ${renderer.gl.info.render.triangles.toLocaleString()}`,
        `Active Enemies: ${scene.controller.entities.length} | Diff: ${scene.controller.difficulty}`,
      ];
      if (scene.flags.showAiState) {
        for (const e of scene.controller.entities.slice(0, 4)) {
          const cdCount = e.bb.attackCooldowns.size;
          lines.push(
            `${e.def.id} [${e.bb.state}] HP ${Math.ceil(e.health.current)}/${e.health.max} Pos ${Math.round(e.posture.current)} CD:${cdCount}`,
          );
          if (scene.flags.showWeakPoints) {
            const exp = e.weakness.getExposedWeakPoints(e.bb.state);
            if (exp.length > 0 || e.bb.brokenArmour.size > 0) {
              lines.push(
                `  WP:[${exp.join(",")}] Broken:[${[...e.bb.brokenArmour].join(",")}]`,
              );
            }
          }
        }
      }
      if (scene.flags.showTendencies) {
        const refl = scene.controller.entities.find(
          (e) => e.def.id === "forgotten_reflection",
        );
        if (refl?.adaptation) {
          const snap = refl.adaptation.getTendencySnapshot();
          lines.push(
            `Reflection Memory: n=${snap.sampleCount} L=${(snap.lightAttackRatio * 100).toFixed(0)}% H=${(snap.heavyAttackRatio * 100).toFixed(0)}% P=${(snap.parryRatio * 100).toFixed(0)}% Dodge=${snap.preferredDodge}`,
          );
        }
      }
      telemetry.textContent = lines.join("\n");
    },
    (err) => {
      console.error(err);
      telemetry.textContent = `Error: ${String(err)}`;
    },
  );
  loop.start();
}

void bootReapingGrounds();
