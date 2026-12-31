import { EnemyHUD } from "../enemy-system/ui/EnemyHUD";
import "../enemy-system/ui/enemy-hud.css";
import type { CycleStateId } from "../cycle-system/CycleConfig";
import type { CycleSummary } from "../cycle-system/CycleHistory";
import { MemoryJournal } from "../memory-system/MemoryJournal";
import { DialogueUI } from "../npc-system/DialogueUI";
import type { NpcId } from "../npc-system/NpcTypes";
import { PuzzleUI } from "../divine-puzzles/PuzzleUI";
import type { SealId } from "../divine-puzzles/DivineSealTypes";
import { ElyonAwakening } from "../story-system/ElyonAwakening";
import { AETHERIA_LOCATIONS } from "../open-world/core/WorldRegistry";
import type { LocationId, WeatherProfileId } from "../open-world/types";
import { weapon } from "../weapon-system/config/registry";
import { details } from "../weapon-system/ui/equipment";
import { direction, icon, numeral } from "../weapon-system/ui/wheel";
import { slots, type Ordinary } from "../weapon-system/types/index";
import type { AetheriaWorldScene } from "./AetheriaWorldScene";

export interface HudCycleHooks {
  getCycleInfo: () => {
    cycle: number;
    remaining: number;
    state: CycleStateId;
    objective: string;
    speed: number;
    resetDurationMs: number | null;
  };
  getSummaries: () => readonly CycleSummary[];
  jumpToRemaining: (sec: number) => void;
  triggerReaping: () => void;
  triggerCollapse: () => void;
  triggerNextCycle: () => void;
  setSpeed: (speed: number) => void;
}

export class UnifiedHUD {
  readonly root: HTMLElement;
  readonly timerEl: HTMLElement;
  private hpBar: HTMLElement;
  private staminaBar: HTMLElement;
  private statusEl: HTMLElement;
  private compassEl: HTMLElement;
  private regionEl: HTMLElement;
  private weaponEl: HTMLElement;
  private promptEl: HTMLElement;
  private discoveryEl: HTMLElement;
  private discoveryTimer = 0;

  private enemyHud: EnemyHUD;
  private journal?: MemoryJournal;
  private dialogue?: DialogueUI;
  private puzzleUi?: PuzzleUI;
  private elyonUi?: ElyonAwakening;
  private wheelModal: HTMLElement;
  private equipModal: HTMLElement;
  private mapModal: HTMLElement;
  private mapCanvas: HTMLCanvasElement;
  private devDrawer?: HTMLElement;
  private cycleRingEl!: SVGElement;
  private objectiveEl!: HTMLElement;
  private draggingMap = false;
  private lastMapX = 0;
  private lastMapY = 0;
  private abort = new AbortController();

  wheelOpen = false;
  equipOpen = false;
  mapOpen = false;

  constructor(
    container: HTMLElement,
    private readonly scene: AetheriaWorldScene,
    private readonly onOverlayChanged: (anyOpen: boolean) => void,
    private readonly isDev: boolean,
    private readonly cycleHooks?: HudCycleHooks,
  ) {
    this.root = document.createElement("div");
    this.root.className = "hud adventurer u61-hud";
    const segs = Array.from({ length: 17 }, (_, i) => {
      const a0 = ((i / 17) * Math.PI * 2) - Math.PI / 2;
      const a1 = (((i + 0.72) / 17) * Math.PI * 2) - Math.PI / 2;
      const x1 = (24 + Math.cos(a0) * 20).toFixed(2);
      const y1 = (24 + Math.sin(a0) * 20).toFixed(2);
      const x2 = (24 + Math.cos(a1) * 20).toFixed(2);
      const y2 = (24 + Math.sin(a1) * 20).toFixed(2);
      return `<path class="p7-seg" data-seg="${i}" d="M ${x1} ${y1} A 20 20 0 0 1 ${x2} ${y2}" />`;
    }).join("");
    this.root.innerHTML = `
      <div class="u61-top-left">
        <div class="life"><i></i></div>
        <div class="u61-stamina"><i style="width:100%"></i></div>
        <div class="u61-status"></div>
      </div>
      <div class="u61-top-center">
        <div class="clock p7-clock-wrap">
          <svg class="p7-circle17" viewBox="0 0 48 48" aria-hidden="true">${segs}</svg>
          <span id="cycle">17:00</span>
        </div>
        <div class="u61-compass"></div>
        <div class="p7-objective"></div>
      </div>
      <div class="u61-top-right"></div>
      <div class="u61-prompt"></div>
      <div class="u61-discovery"></div>
      <div class="u61-weapon-badge"></div>
      <aside>WASD Move · F Sprint · Space Jump · C Dodge · Q Parry · LMB/RMB Attack · Z Ability · Tab Wheel · I Gear · M Map · J Journal · G Echo · E Interact</aside>
    `;
    container.appendChild(this.root);

    this.hpBar = this.root.querySelector(".life i")!;
    this.staminaBar = this.root.querySelector(".u61-stamina i")!;
    this.statusEl = this.root.querySelector(".u61-status")!;
    this.timerEl = this.root.querySelector("#cycle")!;
    this.cycleRingEl = this.root.querySelector(".p7-circle17")!;
    this.compassEl = this.root.querySelector(".u61-compass")!;
    this.objectiveEl = this.root.querySelector(".p7-objective")!;
    this.regionEl = this.root.querySelector(".u61-top-right")!;
    this.weaponEl = this.root.querySelector(".u61-weapon-badge")!;
    this.promptEl = this.root.querySelector(".u61-prompt")!;
    this.discoveryEl = this.root.querySelector(".u61-discovery")!;

    this.enemyHud = new EnemyHUD(this.root);
    if (this.scene.memory) {
      this.journal = new MemoryJournal(
        this.root,
        this.scene.memory,
        () => this.cycleHooks?.getSummaries() ?? [],
        () => this.onOverlayChanged(this.anyOverlayOpen),
      );
    }
    this.elyonUi = new ElyonAwakening(
      this.scene.scene,
      this.root,
      this.scene.story,
      () => {
        this.scene.combat?.unlockDivineBlade();
        this.showBossBanner(
          "DIVINE AWAKENING",
          "Divine Blade & Celestial Powers Unlocked · Time Frozen",
        );
      },
      () => this.onOverlayChanged(this.anyOverlayOpen),
    );
    this.dialogue = new DialogueUI(this.root, {
      onEffect: (effect, npcId) => {
        if (effect === "give_bracelet") {
          this.scene.braceletKept = true;
          this.scene.memory?.unlock(
            "scar_bracelet_clue",
            this.cycleHooks?.getCycleInfo().cycle ?? 1,
          );
          this.showDiscovery("PROTECTED BRACELET", "Survives across world resets.");
        } else if (effect === "trust_up") {
          if (npcId === "npc_lyra") this.scene.lyraTrust = Math.min(100, this.scene.lyraTrust + 25);
        } else if (effect === "quest_lyra") {
          this.scene.lyraTrust = Math.min(100, this.scene.lyraTrust + 35);
          this.scene.memory?.unlock(
            "rescued_lyra",
            this.cycleHooks?.getCycleInfo().cycle ?? 1,
          );
        } else if (effect === "unlock_truth_clue") {
          this.scene.memory?.unlock(
            "the_silent_monument",
            this.cycleHooks?.getCycleInfo().cycle ?? 1,
          );
        }
      },
      onClose: () => {
        this.scene.clearDialogueCamera();
        this.onOverlayChanged(this.anyOverlayOpen);
      },
    });
    if (this.scene.puzzles) {
      this.puzzleUi = new PuzzleUI(
        this.root,
        this.scene.puzzles,
        () => this.cycleHooks?.getCycleInfo().remaining ?? 1020,
        () => this.scene.enemies,
        () => this.scene.player?.motor.position,
        (out) => {
          this.showDiscovery(
            out.success ? "DIVINE SEAL AWAKENED" : "PUZZLE FAILED",
            out.message,
          );
          if (out.gatewayUnlocked) {
            this.showBossBanner("CELESTIAL GATEWAY UNLOCKED", "All Five Divine Seals Illuminated");
          }
        },
        () => this.onOverlayChanged(this.anyOverlayOpen),
      );
    }
    this.elyonUi = new ElyonAwakening(
      this.scene.scene,
      this.root,
      this.scene.story,
      () => {
        this.scene.combat?.unlockDivineBlade();
        this.showBossBanner(
          "DIVINE AWAKENING",
          "Divine Blade & Celestial Powers Unlocked · Time Frozen",
        );
      },
      () => this.onOverlayChanged(this.anyOverlayOpen),
    );

    // Weapon Wheel Overlay (Tab)
    this.wheelModal = document.createElement("div");
    this.wheelModal.className = "u61-overlay";
    this.wheelModal.hidden = true;
    this.wheelModal.innerHTML = `
      <div class="u61-wheel-card">
        <h3>WEAPON WHEEL · ECHO SHIFT</h3>
        <div class="u61-wheel-grid"></div>
        <div class="u61-wheel-hint">Click a weapon or press 1–4 · Tab to close</div>
      </div>
    `;
    this.root.appendChild(this.wheelModal);

    // Equipment Screen Overlay (I)
    this.equipModal = document.createElement("div");
    this.equipModal.className = "u61-overlay";
    this.equipModal.hidden = true;
    this.equipModal.innerHTML = `
      <div class="u61-equip-card">
        <div class="u61-equip-list"></div>
        <div class="u61-equip-detail"></div>
      </div>
    `;
    this.root.appendChild(this.equipModal);

    // Interactive Parchment World Map (M)
    this.mapModal = document.createElement("div");
    this.mapModal.className = "u61-overlay";
    this.mapModal.hidden = true;
    this.mapModal.innerHTML = `
      <div class="u61-map-card">
        <div class="u61-map-head">
          <span>MAP OF AETHERIA</span>
          <small>Drag to pan · Wheel to zoom · Click to place/clear waypoint · M to close</small>
        </div>
        <canvas width="560" height="560"></canvas>
      </div>
    `;
    this.root.appendChild(this.mapModal);
    this.mapCanvas = this.mapModal.querySelector("canvas")!;

    this.wireOverlayEvents();
    this.elyonUi = new ElyonAwakening(
      this.scene.scene,
      this.root,
      this.scene.story,
      () => {
        this.scene.combat?.unlockDivineBlade();
        this.showBossBanner(
          "DIVINE AWAKENING",
          "Divine Blade & Celestial Powers Unlocked · Time Frozen",
        );
      },
      () => this.onOverlayChanged(this.anyOverlayOpen),
    );
    if (this.isDev) this.buildDevDrawer();
  }

  private wireOverlayEvents(): void {
    this.wheelModal.addEventListener("click", (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>("[data-weapon]");
      if (btn) {
        const id = btn.dataset.weapon as Ordinary;
        this.scene.combat?.requestSwitch(id, true);
        this.toggleWheel(false);
      }
    });

    this.equipModal.addEventListener("click", (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>("[data-equip]");
      if (btn) {
        const id = btn.dataset.equip as Ordinary;
        this.scene.combat?.requestSwitch(id, false);
        this.renderEquip();
      }
    });

    this.mapCanvas.addEventListener("mousedown", (e) => {
      this.draggingMap = true;
      this.lastMapX = e.clientX;
      this.lastMapY = e.clientY;
    });
    window.addEventListener(
      "mouseup",
      () => {
        this.draggingMap = false;
      },
      { signal: this.abort.signal },
    );
    this.mapCanvas.addEventListener("mousemove", (e) => {
      if (!this.draggingMap || !this.scene.worldMap) return;
      const dx = e.clientX - this.lastMapX;
      const dy = e.clientY - this.lastMapY;
      this.lastMapX = e.clientX;
      this.lastMapY = e.clientY;
      this.scene.worldMap.model.panX -= dx / this.scene.worldMap.model.zoom;
      this.scene.worldMap.model.panZ -= dy / this.scene.worldMap.model.zoom;
    });
    this.mapCanvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (!this.scene.worldMap) return;
      this.scene.worldMap.model.zoom = Math.max(
        0.7,
        Math.min(3.5, this.scene.worldMap.model.zoom * (e.deltaY < 0 ? 1.12 : 0.9)),
      );
    });
    this.mapCanvas.addEventListener("click", (e) => {
      if (!this.scene.worldMap) return;
      const rect = this.mapCanvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * this.mapCanvas.width;
      const my = ((e.clientY - rect.top) / rect.height) * this.mapCanvas.height;
      const worldPt = this.scene.worldMap.model.mapToWorld(
        mx,
        my,
        this.mapCanvas.width,
        this.mapCanvas.height,
      );
      if (!this.scene.worldMap.model.removeNearestWaypoint(worldPt.x, worldPt.z)) {
        this.scene.worldMap.model.addWaypoint(worldPt.x, worldPt.z);
      }
    });
  }

  private buildDevDrawer(): void {
    const drawer = (this.devDrawer = document.createElement("div"));
    drawer.className = "u61-dev-drawer";
    drawer.hidden = true;
    const locOptions = AETHERIA_LOCATIONS.map(
      (l) => `<option value="${l.id}">${l.name}</option>`,
    ).join("");
    drawer.innerHTML = `
      <div><strong>PHASE 7 DEV TOOLS [F10]</strong></div>
      <div class="p7-dev-readout"></div>
      <label>Teleport <select data-dev="tp">${locOptions}</select></label>
      <label>Weather
        <select data-dev="weather">
          <option value="partly_cloudy">Partly Cloudy</option>
          <option value="clear">Clear</option>
          <option value="overcast">Overcast</option>
          <option value="light_rain">Light Rain</option>
          <option value="mist">Mist</option>
          <option value="wind">Wind</option>
          <option value="corrupted_storm">Corrupted Storm</option>
        </select>
      </label>
      <label>Corruption <input data-dev="corr" type="range" min="0" max="100" value="0" /></label>
      <div class="u61-dev-btns">
        <button data-dev="t12">12:00</button>
        <button data-dev="t08">08:00</button>
        <button data-dev="t05">05:00</button>
        <button data-dev="t02">02:00</button>
        <button data-dev="t30s">00:30</button>
        <button data-dev="reap">Reaping</button>
        <button data-dev="collapse">Collapse</button>
        <button data-dev="next">Next Cycle</button>
        <button data-dev="spd1">1x</button>
        <button data-dev="spd10">10x</button>
        <button data-dev="spd60">60x</button>
        <button data-dev="unlock">Weapons</button>
        <button data-dev="restore">Restore</button>
      </div>
    `;
    this.root.appendChild(drawer);

    drawer.addEventListener("change", (ev) => {
      const el = ev.target as HTMLSelectElement | HTMLInputElement;
      if (el.dataset.dev === "tp") {
        this.scene.teleportToLocation(el.value as LocationId);
      } else if (el.dataset.dev === "weather") {
        this.scene.setWeather(el.value as WeatherProfileId);
      } else if (el.dataset.dev === "corr") {
        this.scene.devCorruptionOverride = Number(el.value) / 100;
      }
    });
    drawer.addEventListener("click", (ev) => {
      const el = ev.target as HTMLElement;
      const cmd = el.dataset.dev;
      if (cmd === "unlock") this.scene.combat?.unlockAllDevWeapons();
      else if (cmd === "restore") this.scene.restoreWorld();
      else if (cmd === "t12") this.cycleHooks?.jumpToRemaining(720);
      else if (cmd === "t08") this.cycleHooks?.jumpToRemaining(480);
      else if (cmd === "t05") this.cycleHooks?.jumpToRemaining(300);
      else if (cmd === "t02") this.cycleHooks?.jumpToRemaining(120);
      else if (cmd === "t30s") this.cycleHooks?.jumpToRemaining(30);
      else if (cmd === "reap") this.cycleHooks?.triggerReaping();
      else if (cmd === "collapse") this.cycleHooks?.triggerCollapse();
      else if (cmd === "next") this.cycleHooks?.triggerNextCycle();
      else if (cmd === "spd1") this.cycleHooks?.setSpeed(1);
      else if (cmd === "spd10") this.cycleHooks?.setSpeed(10);
      else if (cmd === "spd60") this.cycleHooks?.setSpeed(60);
    });
  }

  toggleDevDrawer(): void {
    if (this.devDrawer) this.devDrawer.hidden = !this.devDrawer.hidden;
  }

  get anyOverlayOpen(): boolean {
    return (
      this.wheelOpen ||
      this.equipOpen ||
      this.mapOpen ||
      Boolean(this.journal?.open) ||
      Boolean(this.dialogue?.open) ||
      Boolean(this.puzzleUi?.open) ||
      Boolean(this.elyonUi?.open)
    );
  }

  openElyon(gatewayUnlocked: boolean): void {
    if (!this.elyonUi) return;
    this.wheelOpen = this.equipOpen = this.mapOpen = false;
    this.journal?.toggle(false);
    this.dialogue?.close();
    this.puzzleUi?.close();
    this.elyonUi.openEncounter(gatewayUnlocked);
    this.syncOverlays();
  }

  openDialogue(npcId: NpcId): void {
    if (!this.dialogue) return;
    this.wheelOpen = this.equipOpen = this.mapOpen = false;
    this.journal?.toggle(false);
    this.puzzleUi?.close();
    const cycle = this.cycleHooks?.getCycleInfo().cycle ?? 1;
    this.dialogue.startConversation(
      npcId,
      cycle,
      this.scene.braceletKept,
      this.scene.lyraTrust,
    );
    this.syncOverlays();
  }

  openPuzzle(sealId: SealId): void {
    if (!this.puzzleUi) return;
    this.wheelOpen = this.equipOpen = this.mapOpen = false;
    this.journal?.toggle(false);
    this.dialogue?.close();
    this.puzzleUi.openSeal(sealId);
    this.syncOverlays();
  }

  closeAllPhase8Overlays(): void {
    this.dialogue?.close();
    this.puzzleUi?.close();
    this.elyonUi?.close();
  }

  toggleJournal(force?: boolean): void {
    if (!this.journal) return;
    const next = force ?? !this.journal.open;
    if (next) this.wheelOpen = this.equipOpen = this.mapOpen = false;
    this.journal.toggle(next);
    this.syncOverlays();
  }

  toggleWheel(force?: boolean): void {
    this.wheelOpen = force ?? !this.wheelOpen;
    if (this.wheelOpen) {
      this.equipOpen = this.mapOpen = false;
      this.renderWheel();
    }
    this.syncOverlays();
  }

  toggleEquip(force?: boolean): void {
    this.equipOpen = force ?? !this.equipOpen;
    if (this.equipOpen) {
      this.wheelOpen = this.mapOpen = false;
      this.renderEquip();
    }
    this.syncOverlays();
  }

  toggleMap(force?: boolean): void {
    this.mapOpen = force ?? !this.mapOpen;
    if (this.mapOpen) {
      this.wheelOpen = this.equipOpen = false;
    }
    this.syncOverlays();
  }

  private syncOverlays(): void {
    this.wheelModal.hidden = !this.wheelOpen;
    this.equipModal.hidden = !this.equipOpen;
    this.mapModal.hidden = !this.mapOpen;
    this.onOverlayChanged(this.anyOverlayOpen);
  }

  private renderWheel(): void {
    const grid = this.wheelModal.querySelector(".u61-wheel-grid")!;
    const bridge = this.scene.combat;
    if (!bridge) return;
    const owned = bridge.armoury.progress.owned;
    const cur = bridge.armoury.state.current;
    void direction;
    grid.innerHTML = slots
      .map((id, i) => {
        const w = weapon(id);
        const has = owned.includes(id);
        return `<button class="u61-wheel-slot ${id === cur ? "active" : ""}" data-weapon="${id}" ${
          has ? "" : "disabled"
        }>
          ${icon(id)}
          <span>${numeral[i]} · ${w.name}</span>
          <small>${has ? w.ability.name : "Locked"}</small>
        </button>`;
      })
      .join("");
  }

  private renderEquip(): void {
    const bridge = this.scene.combat;
    if (!bridge) return;
    const cur = bridge.armoury.state.current;
    const list = this.equipModal.querySelector(".u61-equip-list")!;
    const detail = this.equipModal.querySelector(".u61-equip-detail")!;
    list.innerHTML = (
      [...slots, "divine_blade"] as const
    )
      .map((id) => {
        const w = weapon(id);
        const owned = id !== "divine_blade" && bridge.armoury.progress.owned.includes(id);
        return `<button class="u61-equip-item ${id === cur ? "active" : ""}" data-equip="${id}" ${
          owned ? "" : "disabled"
        }>
          ${icon(id)}
          <div><strong>${w.name}</strong><small>${owned ? w.category : "Sealed / Unfound"}</small></div>
        </button>`;
      })
      .join("");
    detail.innerHTML = details(weapon(cur));
  }

  showDiscovery(title: string, subtitle: string): void {
    this.discoveryEl.innerHTML = `<div class="u61-disc-title">${title}</div><div class="u61-disc-sub">${subtitle}</div>`;
    this.discoveryEl.classList.add("visible");
    this.discoveryTimer = 4.2;
  }

  showBossBanner(title: string | null, sub?: string): void {
    if (!title) this.enemyHud.hideBanner();
    else this.enemyHud.showPhaseBanner(title, sub, 2.8);
  }

  update(dt: number, cycleDisplay: string): void {
    const info = this.cycleHooks?.getCycleInfo();
    const rem = info?.remaining ?? 1020;
    const isReaping = info?.state === "RESOURCE_EXTRACTION" || info?.state === "MONSTER_INVASION" || info?.state === "WORLD_COLLAPSE";

    this.timerEl.textContent = this.scene.story.countdownFrozen
      ? "FROZEN"
      : isReaping
        ? "THE REAPING"
        : cycleDisplay;
    const sealsDone = this.scene.puzzles?.completedCount ?? 0;
    const questLine = this.scene.story.divineAwakened
      ? "Quest: Ascend to the Throne of Ruin (Awakened)"
      : sealsDone >= 5
        ? "Quest: Speak with Elyon at Celestial Gateway (5/5 Seals)"
        : this.scene.braceletKept
          ? `Quest: Illuminate Five Divine Seals (${sealsDone}/5)`
          : (info?.objective ?? "");
    this.objectiveEl.textContent = questLine;

    // Update 17-segment circular divine symbol
    const elapsedMin = Math.floor((1020 - rem) / 60);
    const segEls = this.cycleRingEl.querySelectorAll(".p7-seg");
    segEls.forEach((el, idx) => {
      el.classList.toggle("darkened", idx < elapsedMin);
    });
    this.cycleRingEl.dataset.phase =
      rem <= 0 ? "reaping" : rem <= 30 ? "warning" : rem <= 120 ? "red" : rem <= 300 ? "crimson" : rem <= 480 ? "cyan" : rem <= 720 ? "amber" : "gold";

    if (this.devDrawer && !this.devDrawer.hidden && info) {
      const read = this.devDrawer.querySelector(".p7-dev-readout");
      if (read) {
        read.textContent = `C${info.cycle} · ${info.state} · ${info.speed}x · Mem ${this.scene.memory?.count ?? 0}${
          info.resetDurationMs !== null ? ` · Reset ${info.resetDurationMs}ms` : ""
        }`;
      }
    }

    const p = this.scene.player;
    if (p) {
      this.hpBar.style.width = `${Math.max(0, Math.min(100, (p.health / p.maxHealth) * 100))}%`;
      this.staminaBar.style.width = `${Math.round(p.motor.stamina.ratio * 100)}%`;

      // Compass heading
      const deg = (((-p.motor.yaw * 180) / Math.PI) % 360 + 360) % 360;
      const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
      const card = dirs[Math.round(deg / 45) % 8];
      this.compassEl.textContent = `${card} · ${Math.round(deg)}°`;
    }

    // Active status effects
    const poison = this.scene.enemies?.abilities.playerStatuses.get("poison");
    const statusParts: string[] = [];
    if (poison) statusParts.push(`POISON ×${poison.stacks}`);
    if (p?.motor.crouching) statusParts.push("STEALTH");
    if (this.scene.memory?.echoUnlocked && this.scene.echoPlayback) {
      const cd = this.scene.echoPlayback.cooldownTimer;
      statusParts.push(cd > 0 ? `ECHO ${cd.toFixed(0)}s` : "ECHO READY [G]");
    }
    if (this.scene.braceletKept) statusParts.push("BRACELET");
    if (this.scene.puzzles) statusParts.push(`SEALS ${this.scene.puzzles.completedCount}/5`);
    this.statusEl.textContent = statusParts.join(" · ");

    // Region & corruption stage top-right
    const regId = this.scene.discovery?.currentRegion;
    const regName = regId
      ? (this.scene.discovery?.getLocationInfo(regId)?.name ?? "Aetheria Wilds")
      : "Aetheria Wilds";
    const stageLabel = this.scene.corruption?.state.label ?? "Peaceful World";
    this.regionEl.innerHTML = `<div class="u61-reg-name">${regName}</div><div class="u61-reg-stage">${stageLabel}</div>`;

    // Active weapon & cooldown badge bottom-right
    if (this.scene.combat) {
      const id = this.scene.combat.armoury.state.current;
      const def = this.scene.combat.armoury.get(id);
      const cd = this.scene.combat.armoury.state.readyIn[id];
      this.weaponEl.innerHTML = `
        ${icon(id)}
        <div>
          <div class="u61-wep-name">${def.name}</div>
          <div class="u61-wep-skill">${def.ability.name}${cd > 0 ? ` (${cd.toFixed(1)}s)` : " · Ready"}</div>
        </div>
      `;
    }

    // Interaction prompt bottom-center (NPC -> Seal -> World Object)
    if (p) {
      this.elyonUi?.update(dt);
      const nearNpc = this.scene.npcs?.findNearestInteractable(p.motor.position);
      const nearSeal = this.scene.puzzles?.findNearestSeal(p.motor.position);
      const nearElyon = this.elyonUi?.isNearElyon(p.motor.position) ?? false;
      const nearObj = this.scene.interactions?.findNearest(p.motor.position);
      const promptText = nearElyon
        ? "Speak with Elyon [E]"
        : nearNpc
          ? `Talk to ${nearNpc.profile.name} [E]`
          : nearSeal
            ? `Inspect ${nearSeal.name} [E]`
            : (nearObj?.prompt ?? "");
      this.promptEl.textContent = promptText;
      this.promptEl.classList.toggle("visible", Boolean(promptText));
    }

    if (this.discoveryTimer > 0) {
      this.discoveryTimer = Math.max(0, this.discoveryTimer - dt);
      if (this.discoveryTimer === 0) this.discoveryEl.classList.remove("visible");
    }

    this.enemyHud.update(dt, this.scene.latestEnemySnapshots);

    if (this.mapOpen && p && this.scene.worldMap && this.scene.discovery) {
      this.scene.worldMap.render(
        this.mapCanvas,
        p.motor.position,
        p.motor.yaw,
        this.scene.discovery.discovered,
      );
    }
    this.elyonUi = new ElyonAwakening(
      this.scene.scene,
      this.root,
      this.scene.story,
      () => {
        this.scene.combat?.unlockDivineBlade();
        this.showBossBanner(
          "DIVINE AWAKENING",
          "Divine Blade & Celestial Powers Unlocked · Time Frozen",
        );
      },
      () => this.onOverlayChanged(this.anyOverlayOpen),
    );
  }

  dispose(): void {
    this.abort.abort();
    this.journal?.dispose();
    this.dialogue?.dispose();
    this.puzzleUi?.dispose();
    this.elyonUi?.dispose();
    this.enemyHud.dispose();
    this.root.remove();
  }
}
