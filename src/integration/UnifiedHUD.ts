import { EnemyHUD } from "../enemy-system/ui/EnemyHUD";
import "../enemy-system/ui/enemy-hud.css";
import { AETHERIA_LOCATIONS } from "../open-world/core/WorldRegistry";
import type { LocationId, WeatherProfileId } from "../open-world/types";
import { weapon } from "../weapon-system/config/registry";
import { details } from "../weapon-system/ui/equipment";
import { direction, icon, numeral } from "../weapon-system/ui/wheel";
import { slots, type Ordinary } from "../weapon-system/types/index";
import type { AetheriaWorldScene } from "./AetheriaWorldScene";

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
  private wheelModal: HTMLElement;
  private equipModal: HTMLElement;
  private mapModal: HTMLElement;
  private mapCanvas: HTMLCanvasElement;
  private devDrawer?: HTMLElement;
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
  ) {
    this.root = document.createElement("div");
    this.root.className = "hud adventurer u61-hud";
    this.root.innerHTML = `
      <div class="u61-top-left">
        <div class="life"><i></i></div>
        <div class="u61-stamina"><i style="width:100%"></i></div>
        <div class="u61-status"></div>
      </div>
      <div class="u61-top-center">
        <div class="clock"><img src="./favicon.svg" alt=""><span id="cycle">17:00</span></div>
        <div class="u61-compass"></div>
      </div>
      <div class="u61-top-right"></div>
      <div class="u61-prompt"></div>
      <div class="u61-discovery"></div>
      <div class="u61-weapon-badge"></div>
      <aside>WASD Move · F Sprint · Space Jump · C Dodge · Q Parry · LMB/RMB Attack · Z Ability · Tab Wheel · I Gear · M Map · E Interact</aside>
    `;
    container.appendChild(this.root);

    this.hpBar = this.root.querySelector(".life i")!;
    this.staminaBar = this.root.querySelector(".u61-stamina i")!;
    this.statusEl = this.root.querySelector(".u61-status")!;
    this.timerEl = this.root.querySelector("#cycle")!;
    this.compassEl = this.root.querySelector(".u61-compass")!;
    this.regionEl = this.root.querySelector(".u61-top-right")!;
    this.weaponEl = this.root.querySelector(".u61-weapon-badge")!;
    this.promptEl = this.root.querySelector(".u61-prompt")!;
    this.discoveryEl = this.root.querySelector(".u61-discovery")!;

    this.enemyHud = new EnemyHUD(this.root);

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
      <div><strong>PHASE 6.1 DEV TOOLS [F10]</strong></div>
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
        <button data-dev="unlock">Unlock Weapons</button>
        <button data-dev="restore">Restore World</button>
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
      if (el.dataset.dev === "unlock") {
        this.scene.combat?.unlockAllDevWeapons();
      } else if (el.dataset.dev === "restore") {
        this.scene.restoreWorld();
      }
    });
  }

  toggleDevDrawer(): void {
    if (this.devDrawer) this.devDrawer.hidden = !this.devDrawer.hidden;
  }

  get anyOverlayOpen(): boolean {
    return this.wheelOpen || this.equipOpen || this.mapOpen;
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
    this.timerEl.textContent = cycleDisplay;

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

    // Interaction prompt bottom-center
    if (p && this.scene.interactions) {
      const near = this.scene.interactions.findNearest(p.motor.position);
      this.promptEl.textContent = near ? near.prompt : "";
      this.promptEl.classList.toggle("visible", Boolean(near));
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
  }

  dispose(): void {
    this.abort.abort();
    this.enemyHud.dispose();
    this.root.remove();
  }
}
