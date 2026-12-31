export type RebirthPhase = "none" | "dissolve" | "silence" | "marking" | "reconstruct" | "awaken";

export class ReapingCinematics {
  private overlayEl: HTMLElement | null = null;
  rebirthActive = false;
  rebirthElapsed = 0;
  readonly rebirthDuration = 9.0;
  private onRebirthComplete?: () => void;
  private onSkipRequested?: () => void;

  constructor(private readonly root: HTMLElement) {}

  showSubtitle(speaker: string, line: string, duration = 4.0): void {
    this.ensureOverlay();
    if (!this.overlayEl) return;
    this.overlayEl.classList.remove("rebirth");
    this.overlayEl.innerHTML = `
      <div class="p7-sub-box">
        <div class="p7-sub-speaker">${speaker}</div>
        <div class="p7-sub-line">"${line}"</div>
      </div>
    `;
    this.overlayEl.hidden = false;
    window.setTimeout(() => {
      if (!this.rebirthActive && this.overlayEl) {
        this.overlayEl.hidden = true;
      }
    }, duration * 1000);
  }

  startRebirth(
    cycle: number,
    canSkip: boolean,
    onComplete: () => void,
  ): void {
    this.ensureOverlay();
    this.rebirthActive = true;
    this.rebirthElapsed = 0;
    this.onRebirthComplete = onComplete;
    this.onSkipRequested = () => this.finishRebirth();

    if (this.overlayEl) {
      this.overlayEl.hidden = false;
      this.overlayEl.classList.add("rebirth");
      this.renderRebirthFrame(cycle, canSkip);
    }
  }

  skip(): void {
    if (this.rebirthActive) {
      this.onSkipRequested?.();
    }
  }

  update(dt: number, cycle: number, canSkip: boolean): void {
    if (!this.rebirthActive) return;
    this.rebirthElapsed += dt;
    this.renderRebirthFrame(cycle, canSkip);
    if (this.rebirthElapsed >= this.rebirthDuration) {
      this.finishRebirth();
    }
  }

  private renderRebirthFrame(cycle: number, canSkip: boolean): void {
    if (!this.overlayEl) return;
    const t = this.rebirthElapsed;
    let title = "AETHERIA DISSOLVES";
    let line = "The world fades into crimson silence.";
    if (t >= 2.0 && t < 4.0) {
      title = "MEMORY REMAINS";
      line = "Seventeen fragments align upon Jack's arm.";
    } else if (t >= 4.0 && t < 7.0) {
      title = "THE WORLD REBUILDS";
      line = "Stone, timber, and morning light return as if nothing happened.";
    } else if (t >= 7.0) {
      title = `17:00 · CYCLE ${String(cycle + 1).padStart(2, "0")}`;
      line =
        cycle <= 1
          ? `Jack: "Why am I the only one who remembers?"`
          : "The world forgets. You remember.";
    }

    this.overlayEl.innerHTML = `
      <div class="p7-rebirth-card">
        <div class="p7-rebirth-mark">XVII</div>
        <h2>${title}</h2>
        <p>${line}</p>
        ${canSkip ? `<button type="button" class="p7-rebirth-skip">Skip Rebirth [Esc]</button>` : ""}
      </div>
    `;
    const btn = this.overlayEl.querySelector<HTMLButtonElement>(".p7-rebirth-skip");
    if (btn) btn.onclick = () => this.skip();
  }

  private finishRebirth(): void {
    if (!this.rebirthActive) return;
    this.rebirthActive = false;
    if (this.overlayEl) {
      this.overlayEl.hidden = true;
      this.overlayEl.classList.remove("rebirth");
    }
    const cb = this.onRebirthComplete;
    this.onRebirthComplete = undefined;
    this.onSkipRequested = undefined;
    cb?.();
  }

  private ensureOverlay(): void {
    if (this.overlayEl) return;
    const el = document.createElement("div");
    el.className = "p7-cinema-overlay";
    el.hidden = true;
    this.root.appendChild(el);
    this.overlayEl = el;
  }

  dispose(): void {
    this.overlayEl?.remove();
    this.overlayEl = null;
    this.rebirthActive = false;
  }
}
