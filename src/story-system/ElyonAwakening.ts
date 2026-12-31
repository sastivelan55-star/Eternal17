import * as T from "three";
import { ALL_AWAKENED_POWERS, type StoryProgressionState } from "./StoryTypes";

export class ElyonAwakening {
  readonly group = new T.Group();
  readonly elyonPos = new T.Vector3(222, 30.0, -238);
  private halo: T.Mesh;
  private modal: HTMLElement | null = null;
  private isOpen = false;
  private step = 0;
  private time = 0;

  constructor(
    scene: T.Scene,
    root: HTMLElement | null,
    private readonly story: StoryProgressionState,
    private readonly onAwakenComplete: () => void,
    private readonly onClose: () => void,
  ) {
    this.group.name = "ElyonCelestialAvatar";
    const robeMat = new T.MeshStandardMaterial({
      color: 0xeef3f8,
      emissive: 0x265470,
      roughness: 0.35,
    });
    const goldMat = new T.MeshStandardMaterial({
      color: 0xe8c474,
      emissive: 0x5c4212,
      metalness: 0.65,
      roughness: 0.3,
    });

    const body = new T.Mesh(new T.CylinderGeometry(0.32, 0.56, 1.9, 10), robeMat);
    body.position.y = 1.1;
    const head = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), goldMat);
    head.position.y = 2.25;
    this.halo = new T.Mesh(new T.TorusGeometry(0.68, 0.04, 6, 20), goldMat);
    this.halo.position.y = 2.25;
    this.group.add(body, head, this.halo);
    this.group.position.copy(this.elyonPos);
    scene.add(this.group);

    if (root) {
      this.modal = document.createElement("div");
      this.modal.className = "p8-dialogue-overlay p9-elyon-overlay";
      this.modal.hidden = true;
      root.appendChild(this.modal);

      this.modal.addEventListener("click", (ev) => {
        const btn = (ev.target as HTMLElement).closest<HTMLElement>("[data-elyon]");
        if (!btn) return;
        const act = btn.dataset.elyon!;
        if (act === "next") {
          this.step++;
          if (this.step >= 3) {
            this.completeAwakening();
          } else {
            this.render();
          }
        } else if (act === "skip") {
          this.completeAwakening();
        } else if (act === "close") {
          this.close();
        }
      });
    }
  }

  get open(): boolean {
    return this.isOpen;
  }

  isNearElyon(pos: { x: number; z: number }, radius = 5.0): boolean {
    return Math.hypot(pos.x - this.elyonPos.x, pos.z - this.elyonPos.z) <= radius;
  }

  openEncounter(gatewayUnlocked: boolean): void {
    this.isOpen = true;
    if (this.modal) this.modal.hidden = false;
    this.step = gatewayUnlocked ? 0 : -1;
    this.render();
  }

  completeAwakening(): void {
    this.story.elyonMet = true;
    this.story.divineAwakened = true;
    this.story.countdownFrozen = true;
    this.story.throneAccessible = true;
    this.story.unlockedPowers = [...ALL_AWAKENED_POWERS];
    this.onAwakenComplete();
    this.close();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.modal) this.modal.hidden = true;
    this.onClose();
  }

  update(dt: number): void {
    this.time += dt;
    this.halo.rotation.y += dt * 0.9;
    this.group.position.y = this.elyonPos.y + Math.sin(this.time * 1.4) * 0.12;
  }

  private render(): void {
    if (!this.modal) return;
    if (this.step < 0) {
      this.modal.innerHTML = `
        <div class="p8-dlg-card">
          <div class="p8-dlg-head">
            <span class="p8-dlg-speaker">ELYON, GOD OF BALANCE</span>
            <button type="button" class="p8-dlg-skip" data-elyon="close">Close</button>
          </div>
          <p class="p8-dlg-line">"The Celestial Gateway remains sealed. Illuminate all five Divine Seals across Aetheria first."</p>
        </div>
      `;
      return;
    }

    const lines = [
      {
        title: "ELYON · CELESTIAL GATEWAY",
        text: "You endured seventeen minutes without number, Jack—because half of Aureon's soul beats inside your chest.",
      },
      {
        title: "MEMORY OF VORTHANE & AETHERIA",
        text: "Eighteen years ago Malith shattered your creation and stole half your power. The other half became you.",
      },
      {
        title: "DIVINE AWAKENING",
        text: "Receive the Divine Blade. Time freezes at your command. Ascend to the Throne of Ruin and end The Reaping.",
      },
    ];
    const cur = lines[this.step];
    this.modal.innerHTML = `
      <div class="p8-dlg-card">
        <div class="p8-dlg-head">
          <span class="p8-dlg-speaker">${cur.title}</span>
          <button type="button" class="p8-dlg-skip" data-elyon="skip">Awaken Now [Esc]</button>
        </div>
        <p class="p8-dlg-line">"${cur.text}"</p>
        <div class="p8-dlg-choices">
          <button type="button" data-elyon="next">${this.step === 2 ? "Claim Divine Awakening" : "Continue"}</button>
        </div>
      </div>
    `;
  }

  dispose(): void {
    this.modal?.remove();
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
    this.group.removeFromParent();
  }
}
