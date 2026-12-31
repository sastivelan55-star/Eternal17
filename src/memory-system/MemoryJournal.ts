import type { CycleSummary } from "../cycle-system/CycleHistory";
import type { MemoryCategory } from "./MemoryFragment";
import type { MemoryManager } from "./MemoryManager";

const CATEGORY_LABELS: { id: MemoryCategory; label: string }[] = [
  { id: "important", label: "Important" },
  { id: "cycles", label: "Cycles" },
  { id: "clues", label: "Clues" },
  { id: "monsters", label: "Monsters" },
  { id: "divine", label: "Divine History" },
  { id: "protected", label: "Protected" },
  { id: "mysteries", label: "Mysteries" },
];

export class MemoryJournal {
  readonly modal: HTMLElement;
  private activeCategory: MemoryCategory = "important";
  private isOpen = false;

  constructor(
    container: HTMLElement,
    private readonly memory: MemoryManager,
    private readonly getSummaries: () => readonly CycleSummary[],
    private readonly onToggle: (open: boolean) => void,
  ) {
    this.modal = document.createElement("div");
    this.modal.className = "u61-overlay p7-journal-overlay";
    this.modal.hidden = true;
    this.modal.innerHTML = `
      <div class="p7-journal-card">
        <div class="p7-journal-head">
          <div>
            <h3>MEMORY JOURNAL</h3>
            <small>What Aetheria forgets, Jack preserves.</small>
          </div>
          <button type="button" class="p7-journal-close">Close [J]</button>
        </div>
        <div class="p7-journal-tabs"></div>
        <div class="p7-journal-body"></div>
      </div>
    `;
    container.appendChild(this.modal);

    this.modal.querySelector(".p7-journal-close")?.addEventListener("click", () => {
      this.toggle(false);
    });
    this.modal.addEventListener("click", (ev) => {
      const tab = (ev.target as HTMLElement).closest<HTMLElement>("[data-cat]");
      if (tab) {
        this.activeCategory = tab.dataset.cat as MemoryCategory;
        this.render();
      }
    });
  }

  get open(): boolean {
    return this.isOpen;
  }

  toggle(force?: boolean): void {
    const next = force ?? !this.isOpen;
    if (next === this.isOpen) return;
    this.isOpen = next;
    this.modal.hidden = !next;
    if (next) this.render();
    this.onToggle(next);
  }

  render(): void {
    const tabsEl = this.modal.querySelector(".p7-journal-tabs")!;
    const bodyEl = this.modal.querySelector(".p7-journal-body")!;

    tabsEl.innerHTML = CATEGORY_LABELS.map(
      (c) =>
        `<button type="button" data-cat="${c.id}" class="${
          c.id === this.activeCategory ? "active" : ""
        }">${c.label}</button>`,
    ).join("");

    const entries = this.memory.getByCategory(this.activeCategory);
    const summaries = this.getSummaries();

    let html = "";
    if (entries.length === 0) {
      html = `<div class="p7-journal-empty">No entries recorded in this category yet. Explore Aetheria and endure The Reaping to uncover fragments.</div>`;
    } else {
      html = entries
        .map(
          (e) => `
        <article class="p7-journal-entry">
          <div class="p7-entry-top">
            <span class="p7-entry-sym">${e.symbol}</span>
            <strong>${e.title}</strong>
            <small>Cycle ${String(e.discoveredCycle).padStart(2, "0")} · ${e.locationId.replace(/_/g, " ")}</small>
          </div>
          <p>${e.description}</p>
          ${e.objectiveHint ? `<div class="p7-entry-hint">Insight: ${e.objectiveHint}</div>` : ""}
        </article>`,
        )
        .join("");
    }

    if (this.activeCategory === "cycles" && summaries.length > 0) {
      html += `<div class="p7-cycle-log"><h4>Cycle Chronicle</h4>${summaries
        .slice(-6)
        .map(
          (s) =>
            `<div>Cycle ${String(s.cycle).padStart(2, "0")}: ${
              s.survivedReaping ? "Endured" : "Collapsed"
            } · Rescued ${s.rescuedCivilians.length} · Defeated ${s.enemiesDefeated}</div>`,
        )
        .join("")}</div>`;
    }

    bodyEl.innerHTML = html;
  }

  dispose(): void {
    this.modal.remove();
  }
}
