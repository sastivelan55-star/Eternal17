import * as T from "three";

export interface PrologueSlide {
  realm: string;
  subtitle: string;
  duration: number;
  skyHex: number;
  accentHex: number;
  camFrom: [number, number, number];
  camTo: [number, number, number];
}

export const PROLOGUE_SLIDES: readonly PrologueSlide[] = [
  {
    realm: "AETHERIA · REALM OF AUREON",
    subtitle: "Before the seventeen-minute curse, Aureon's creation flourished in golden dawn.",
    duration: 3.5,
    skyHex: 0x3b6388,
    accentHex: 0xf2c977,
    camFrom: [-18, 12, 26],
    camTo: [0, 8, 14],
  },
  {
    realm: "ELYSARA · REALM OF ELYON",
    subtitle: "High above the clouds, Elyon kept the celestial balance of light and time.",
    duration: 3.2,
    skyHex: 0x1c3a5e,
    accentHex: 0x7ce2ff,
    camFrom: [16, 15, 22],
    camTo: [-6, 10, 12],
  },
  {
    realm: "VORTHANE · REALM OF MALITH",
    subtitle: "Far across the void, Malith's dying domain burned in crimson ruin.",
    duration: 3.2,
    skyHex: 0x2b0b12,
    accentHex: 0xd93848,
    camFrom: [0, 9, 28],
    camTo: [0, 14, 10],
  },
  {
    realm: "THE INVASION OF AETHERIA",
    subtitle: "Hungering for divine power, Malith tore open the sky to harvest Aureon's kingdom.",
    duration: 3.5,
    skyHex: 0x1d090e,
    accentHex: 0xe84855,
    camFrom: [0, 18, 30],
    camTo: [0, 6, 8],
  },
];

export class OpeningPrologue {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(54, 16 / 9, 0.1, 220);
  private index = 0;
  private elapsed = 0;
  private overlay: HTMLElement | null = null;
  private accentLight: T.PointLight;
  private pillars: T.Mesh[] = [];
  private done = false;

  constructor(
    root: HTMLElement | null,
    private readonly reducedMotion: boolean,
    private readonly onComplete: () => void,
  ) {
    this.scene.background = new T.Color(PROLOGUE_SLIDES[0].skyHex);
    this.scene.add(new T.AmbientLight(0xd8d0c8, 0.9));
    this.accentLight = new T.PointLight(PROLOGUE_SLIDES[0].accentHex, 4.5, 90);
    this.accentLight.position.set(0, 12, 0);
    this.scene.add(this.accentLight);

    const floor = new T.Mesh(
      new T.CylinderGeometry(28, 30, 1.5, 24),
      new T.MeshStandardMaterial({ color: 0x2b2d36, roughness: 0.7 }),
    );
    floor.position.y = -1;
    this.scene.add(floor);

    const pillarGeo = new T.BoxGeometry(1.4, 9, 1.4);
    const pillarMat = new T.MeshStandardMaterial({ color: 0x7c7468, roughness: 0.6 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new T.Mesh(pillarGeo, pillarMat);
      p.position.set(Math.cos(a) * 14, 3.5, Math.sin(a) * 14);
      this.scene.add(p);
      this.pillars.push(p);
    }

    if (root) {
      this.overlay = document.createElement("div");
      this.overlay.className = "p9-prologue-overlay";
      root.appendChild(this.overlay);
      this.renderOverlay();
    }
  }

  skip(): void {
    if (this.done) return;
    this.done = true;
    this.onComplete();
  }

  update(dt: number, aspect: number): boolean {
    if (this.done) return true;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const slide = PROLOGUE_SLIDES[this.index];
    this.elapsed += dt;
    const u = this.reducedMotion ? 1 : Math.min(1, this.elapsed / slide.duration);

    this.camera.position.set(
      T.MathUtils.lerp(slide.camFrom[0], slide.camTo[0], u),
      T.MathUtils.lerp(slide.camFrom[1], slide.camTo[1], u),
      T.MathUtils.lerp(slide.camFrom[2], slide.camTo[2], u),
    );
    this.camera.lookAt(0, 3, 0);

    if (this.elapsed >= slide.duration) {
      this.index++;
      this.elapsed = 0;
      if (this.index >= PROLOGUE_SLIDES.length) {
        this.done = true;
        this.onComplete();
        return true;
      }
      const next = PROLOGUE_SLIDES[this.index];
      (this.scene.background as T.Color).setHex(next.skyHex);
      this.accentLight.color.setHex(next.accentHex);
      this.renderOverlay();
    }
    return false;
  }

  private renderOverlay(): void {
    if (!this.overlay) return;
    const slide = PROLOGUE_SLIDES[this.index];
    this.overlay.innerHTML = `
      <div class="p9-prologue-card">
        <div class="p9-prologue-realm">${slide.realm}</div>
        <p class="p9-prologue-sub">${slide.subtitle}</p>
        <button type="button" class="p9-skip-btn">Skip Prologue [Esc]</button>
      </div>
    `;
    const btn = this.overlay.querySelector<HTMLButtonElement>(".p9-skip-btn");
    if (btn) btn.onclick = () => this.skip();
  }

  dispose(): void {
    this.overlay?.remove();
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
  }
}
