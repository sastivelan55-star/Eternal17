import { getDialogueEntry } from "./NpcDialogueData";
import type { DialogueChoice, DialogueNode, NpcId } from "./NpcTypes";

export interface DialogueCallbacks {
  onEffect: (effect: NonNullable<DialogueChoice["effect"]>, npcId: NpcId) => void;
  onClose: () => void;
}

export class DialogueUI {
  readonly modal: HTMLElement;
  private isOpen = false;
  private activeNpcId: NpcId | null = null;
  private nodes: Record<string, DialogueNode> = {};
  private currentId: string | null = null;

  constructor(
    container: HTMLElement,
    private readonly callbacks: DialogueCallbacks,
  ) {
    this.modal = document.createElement("div");
    this.modal.className = "p8-dialogue-overlay";
    this.modal.hidden = true;
    container.appendChild(this.modal);

    this.modal.addEventListener("click", (ev) => {
      const target = ev.target as HTMLElement;
      const choiceBtn = target.closest<HTMLElement>("[data-choice]");
      if (choiceBtn) {
        const idx = Number(choiceBtn.dataset.choice);
        const node = this.currentId ? this.nodes[this.currentId] : null;
        const choice = node?.choices?.[idx];
        if (choice) {
          if (choice.effect && this.activeNpcId) {
            this.callbacks.onEffect(choice.effect, this.activeNpcId);
          }
          this.advanceTo(choice.nextId);
        }
        return;
      }
      if (target.closest("[data-next]")) {
        const node = this.currentId ? this.nodes[this.currentId] : null;
        this.advanceTo(node?.nextId ?? null);
        return;
      }
      if (target.closest("[data-skip]")) {
        this.close();
      }
    });
  }

  get open(): boolean {
    return this.isOpen;
  }

  startConversation(
    npcId: NpcId,
    cycle: number,
    braceletKept: boolean,
    lyraTrust: number,
  ): void {
    this.activeNpcId = npcId;
    this.nodes = getDialogueEntry(npcId, cycle, braceletKept, lyraTrust);
    this.currentId = "start";
    this.isOpen = true;
    this.modal.hidden = false;
    this.render();
  }

  private advanceTo(nextId: string | null): void {
    if (!nextId || !this.nodes[nextId]) {
      this.close();
      return;
    }
    this.currentId = nextId;
    this.render();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.activeNpcId = null;
    this.currentId = null;
    this.modal.hidden = true;
    this.callbacks.onClose();
  }

  private render(): void {
    const node = this.currentId ? this.nodes[this.currentId] : null;
    if (!node) {
      this.close();
      return;
    }

    const choicesHtml = node.choices?.length
      ? `<div class="p8-dlg-choices">${node.choices
          .map((c, i) => `<button type="button" data-choice="${i}">${c.label}</button>`)
          .join("")}</div>`
      : `<div class="p8-dlg-choices"><button type="button" data-next="1">Continue</button></div>`;

    this.modal.innerHTML = `
      <div class="p8-dlg-card">
        <div class="p8-dlg-head">
          <span class="p8-dlg-speaker">${node.speaker}</span>
          <span class="p8-dlg-emotion">${node.emotion}</span>
          <button type="button" class="p8-dlg-skip" data-skip="1">Skip [Esc]</button>
        </div>
        <p class="p8-dlg-line">"${node.line}"</p>
        ${choicesHtml}
      </div>
    `;
  }

  dispose(): void {
    this.modal.remove();
  }
}
