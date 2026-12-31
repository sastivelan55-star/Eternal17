import type { EnemyHudSnapshot, EnemyId } from "../types";

export class EnemyHUD {
  private root: HTMLElement;
  private standardBox: HTMLElement;
  private eliteBox: HTMLElement;
  private bossBox: HTMLElement;
  private bannerEl: HTMLElement;
  private bannerTimer = 0;

  constructor(container: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "p5-hud-root";

    this.standardBox = document.createElement("div");
    this.standardBox.className = "p5-hud-standard-list";

    this.eliteBox = document.createElement("div");
    this.eliteBox.className = "p5-hud-elite-wrap";

    this.bossBox = document.createElement("div");
    this.bossBox.className = "p5-hud-boss-wrap";

    this.bannerEl = document.createElement("div");
    this.bannerEl.className = "p5-hud-banner";

    this.root.append(
      this.standardBox,
      this.eliteBox,
      this.bannerEl,
      this.bossBox,
    );
    container.appendChild(this.root);
  }

  showPhaseBanner(title: string, subtitle?: string, seconds = 2.6): void {
    this.bannerEl.innerHTML = `<div class="p5-banner-title">${title}</div>${
      subtitle ? `<div class="p5-banner-sub">${subtitle}</div>` : ""
    }`;
    this.bannerEl.classList.add("visible");
    this.bannerTimer = seconds;
  }

  hideBanner(): void {
    this.bannerEl.classList.remove("visible");
    this.bannerTimer = 0;
  }

  update(dt: number, snapshots: readonly EnemyHudSnapshot[]): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.hideBanner();
    }

    const alive = snapshots.filter((s) => s.health > 0 && s.distanceToPlayer <= 36);
    const standards = alive.filter((s) => s.tier === "standard").slice(0, 4);
    const elites = alive.filter((s) => s.tier === "elite").slice(0, 2);
    const boss = alive.find((s) => s.tier === "boss");

    this.standardBox.innerHTML = standards
      .map((s) => {
        const hp = Math.round((s.health / s.maxHealth) * 100);
        const pos = Math.round((s.posture / s.maxPosture) * 100);
        return `<div class="p5-std-card ${s.targeted ? "targeted" : ""}">
          <div class="p5-std-head"><span>${s.name}</span><span>${Math.ceil(s.health)}/${s.maxHealth}</span></div>
          <div class="p5-bar-track"><div class="p5-bar-hp" style="width:${hp}%"></div></div>
          <div class="p5-bar-track thin"><div class="p5-bar-pos" style="width:${pos}%"></div></div>
        </div>`;
      })
      .join("");

    this.eliteBox.innerHTML = elites
      .map((s) => {
        const hp = Math.round((s.health / s.maxHealth) * 100);
        const pos = Math.round((s.posture / s.maxPosture) * 100);
        const wpText =
          s.exposedWeakPoints.length > 0
            ? `Weak Point: ${s.exposedWeakPoints.join(", ")}`
            : s.brokenArmour.length > 0
              ? `Broken Armour: ${s.brokenArmour.join(", ")}`
              : s.staggered
                ? "STAGGERED"
                : "";
        return `<div class="p5-elite-card">
          <div class="p5-elite-head">
            <span class="p5-name">${s.name}</span>
            <span class="p5-state-tag">${s.state.toUpperCase()}</span>
          </div>
          <div class="p5-bar-track"><div class="p5-bar-hp" style="width:${hp}%"></div></div>
          <div class="p5-bar-track thin"><div class="p5-bar-pos" style="width:${pos}%"></div></div>
          ${wpText ? `<div class="p5-wp-note">${wpText}</div>` : ""}
        </div>`;
      })
      .join("");

    if (boss) {
      const hp = Math.round((boss.health / boss.maxHealth) * 100);
      const pos = Math.round((boss.posture / boss.maxPosture) * 100);
      const phasePips = Array.from(
        { length: boss.maxPhase },
        (_, i) =>
          `<span class="p5-phase-pip ${i + 1 <= boss.phase ? "active" : ""}"></span>`,
      ).join("");
      const wpNote =
        boss.exposedWeakPoints.length > 0
          ? `Exposed: ${boss.exposedWeakPoints.join(" · ")}`
          : boss.staggered
            ? "STAGGERED"
            : "";

      this.bossBox.innerHTML = `<div class="p5-boss-card">
        <div class="p5-boss-header">
          <div>
            <div class="p5-boss-name">${boss.name}</div>
            <div class="p5-boss-title">${boss.title}</div>
          </div>
          <div class="p5-boss-meta">
            <span class="p5-phase-pips">${phasePips}</span>
            <span>${Math.ceil(boss.health)} / ${boss.maxHealth}</span>
          </div>
        </div>
        <div class="p5-boss-bar"><div class="p5-bar-hp" style="width:${hp}%"></div></div>
        <div class="p5-boss-posture"><div class="p5-bar-pos" style="width:${pos}%"></div></div>
        ${wpNote ? `<div class="p5-boss-wp">${wpNote}</div>` : ""}
      </div>`;
    } else {
      this.bossBox.innerHTML = "";
    }
  }

  notifyPhaseTransition(enemyId: EnemyId, phase: number, label: string): void {
    this.showPhaseBanner(
      `${label.toUpperCase()}`,
      `${enemyId.replace("_", " ")} · Phase ${phase}`,
      2.8,
    );
  }

  dispose(): void {
    this.root.remove();
  }
}
