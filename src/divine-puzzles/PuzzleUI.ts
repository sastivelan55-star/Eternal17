import type { EnemyController } from "../enemy-system/core/EnemyController";
import type { DivinePuzzleManager, PuzzleOutcome } from "./DivinePuzzleManager";
import type { SealId } from "./DivineSealTypes";

export class PuzzleUI {
  readonly modal: HTMLElement;
  private isOpen = false;
  private activeSeal: SealId | null = null;
  private truthSelection: string[] = [];
  private statusNote = "";

  constructor(
    container: HTMLElement,
    private readonly puzzles: DivinePuzzleManager,
    private readonly getRemainingSeconds: () => number,
    private readonly getEnemies: () => EnemyController | undefined,
    private readonly getPlayerPos: () => { x: number; y: number; z: number } | undefined,
    private readonly onOutcome: (outcome: PuzzleOutcome) => void,
    private readonly onClose: () => void,
  ) {
    this.modal = document.createElement("div");
    this.modal.className = "u61-overlay p8-puzzle-overlay";
    this.modal.hidden = true;
    container.appendChild(this.modal);

    this.modal.addEventListener("click", (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>("[data-puz]");
      if (!btn) return;
      const act = btn.dataset.puz!;
      if (act === "close") {
        this.close();
        return;
      }
      const enemies = this.getEnemies();
      const pos = this.getPlayerPos();

      if (act.startsWith("rot_")) {
        const idx = Number(act.slice(4)) as 0 | 1 | 2;
        this.puzzles.rotateMirror(idx);
        this.render();
      } else if (act === "submit_light") {
        this.applyOutcome(this.puzzles.submitLightPuzzle(enemies, pos));
      } else if (act.startsWith("mem_")) {
        const sym = act.slice(4);
        const out = this.puzzles.pushMemorySymbol(sym, enemies, pos);
        if (out) this.applyOutcome(out);
        else {
          this.statusNote = `Sequence: ${this.puzzles.memoryInput.join(" -> ")}`;
          this.render();
        }
      } else if (act === "submit_time") {
        this.applyOutcome(
          this.puzzles.submitTimePuzzle(this.getRemainingSeconds(), enemies, pos),
        );
      } else if (act === "sac_shield") {
        this.applyOutcome(this.puzzles.submitSacrificePuzzle("shield_villager", enemies, pos));
      } else if (act === "sac_greed") {
        this.applyOutcome(this.puzzles.submitSacrificePuzzle("claim_power", enemies, pos));
      } else if (act.startsWith("truth_")) {
        const item = btn.dataset.val!;
        if (!this.truthSelection.includes(item)) {
          this.truthSelection.push(item);
        }
        if (this.truthSelection.length === 3) {
          const out = this.puzzles.submitTruthPuzzle(this.truthSelection, enemies, pos);
          this.truthSelection = [];
          this.applyOutcome(out);
        } else {
          this.statusNote = `Order: ${this.truthSelection.join(" -> ")}`;
          this.render();
        }
      }
    });
  }

  get open(): boolean {
    return this.isOpen;
  }

  openSeal(sealId: SealId): void {
    this.activeSeal = sealId;
    this.truthSelection = [];
    this.statusNote = "";
    this.isOpen = true;
    this.modal.hidden = false;
    this.render();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.activeSeal = null;
    this.modal.hidden = true;
    this.onClose();
  }

  private applyOutcome(out: PuzzleOutcome): void {
    this.statusNote = out.message;
    this.onOutcome(out);
    this.render();
  }

  private render(): void {
    if (!this.activeSeal) return;
    const seal = this.puzzles.getSeal(this.activeSeal)!;
    const done = this.puzzles.completed.has(this.activeSeal);
    let body = "";

    if (done) {
      body = `<p class="p8-puz-done">This Divine Seal is illuminated (${this.puzzles.completedCount}/5 Seals Active).</p>`;
    } else if (this.activeSeal === "seal_light") {
      body = `
        <p>Target Alignment: 90° · 180° · 45°</p>
        <div class="p8-puz-row">
          <button data-puz="rot_0">Mirror I: ${this.puzzles.mirrorAngles[0]}°</button>
          <button data-puz="rot_1">Mirror II: ${this.puzzles.mirrorAngles[1]}°</button>
          <button data-puz="rot_2">Mirror III: ${this.puzzles.mirrorAngles[2]}°</button>
        </div>
        <button class="p8-puz-submit" data-puz="submit_light">Focus Sunlight</button>
      `;
    } else if (this.activeSeal === "seal_memory") {
      body = `
        <p>Inscribe the four enduring symbols in order (Aureon -> XVII -> Mirror -> Elyon):</p>
        <div class="p8-puz-row">
          <button data-puz="mem_Aureon">Aureon</button>
          <button data-puz="mem_XVII">XVII</button>
          <button data-puz="mem_Mirror">Mirror</button>
          <button data-puz="mem_Elyon">Elyon</button>
        </div>
      `;
    } else if (this.activeSeal === "seal_time") {
      const rem = Math.ceil(this.getRemainingSeconds());
      body = `
        <p>Current Cycle Time Remaining: ${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, "0")} (Requires <= 08:00)</p>
        <button class="p8-puz-submit" data-puz="submit_time">Channel Time Mechanism</button>
      `;
    } else if (this.activeSeal === "seal_sacrifice") {
      body = `
        <p>A fading soul is caught in Malith's rift. What do you choose?</p>
        <div class="p8-puz-row">
          <button data-puz="sac_shield">Sacrifice Your Shard to Shield Them</button>
          <button data-puz="sac_greed">Claim the Power for Yourself</button>
        </div>
      `;
    } else if (this.activeSeal === "seal_truth") {
      body = `
        <p>Reconstruct the Three Gods in order (Creation -> Destruction & Rebirth -> Balance):</p>
        <div class="p8-puz-col">
          <button data-puz="truth_1" data-val="Aureon — God of Creation">Aureon — God of Creation</button>
          <button data-puz="truth_2" data-val="Malith — Goddess of Destruction & Rebirth">Malith — Goddess of Destruction & Rebirth</button>
          <button data-puz="truth_3" data-val="Elyon — God of Balance">Elyon — God of Balance</button>
        </div>
      `;
    }

    this.modal.innerHTML = `
      <div class="p8-puz-card">
        <div class="p8-puz-head">
          <h3>${seal.name.toUpperCase()}</h3>
          <button data-puz="close">Close</button>
        </div>
        <p class="p8-puz-desc">${seal.description}</p>
        ${body}
        ${this.statusNote ? `<div class="p8-puz-note">${this.statusNote}</div>` : ""}
      </div>
    `;
  }

  dispose(): void {
    this.modal.remove();
  }
}
