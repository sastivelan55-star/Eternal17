import * as T from "three";
import type { InputManager } from "../engine/InputManager";

export type GodBattlePhase = "combat" | "defeat_sequence" | "time_skip" | "finished";

export class OpeningGodBattle {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(58, 16 / 9, 0.1, 200);
  phase: GodBattlePhase = "combat";

  aureonPos = new T.Vector3(0, 0, 8);
  malithPos = new T.Vector3(0, 0, -8);
  aureonHp = 300;
  malithHp = 400;
  readonly malithMaxHp = 400;

  private aureonMesh: T.Group;
  private malithMesh: T.Group;
  private projMeshes: { mesh: T.Mesh; vel: T.Vector3 }[] = [];
  private shieldMesh: T.Mesh;
  private overlay: HTMLElement | null = null;

  private shieldTimer = 0;
  private dashCd = 0;
  private lightningCd = 0;
  private malithAttackTimer = 1.6;
  private combatElapsed = 0;
  private phaseTimer = 0;
  private finished = false;

  constructor(
    root: HTMLElement | null,
    private readonly onFinished: () => void,
  ) {
    this.scene.background = new T.Color(0x1b0e14);
    this.scene.fog = new T.FogExp2(0x281019, 0.018);
    this.scene.add(new T.AmbientLight(0xd9c2b2, 0.85));
    const dir = new T.DirectionalLight(0xffcf88, 2.4);
    dir.position.set(10, 18, 12);
    this.scene.add(dir);

    const arena = new T.Mesh(
      new T.CylinderGeometry(24, 26, 1, 28),
      new T.MeshStandardMaterial({ color: 0x2a2730, roughness: 0.72 }),
    );
    arena.position.y = -0.5;
    this.scene.add(arena);

    // Awakened Aureon
    this.aureonMesh = new T.Group();
    const aBody = new T.Mesh(
      new T.CapsuleGeometry(0.35, 1.1, 4, 8),
      new T.MeshStandardMaterial({ color: 0xe6c373, emissive: 0x4b3810, metalness: 0.6 }),
    );
    aBody.position.y = 1.05;
    const aBlade = new T.Mesh(
      new T.BoxGeometry(0.1, 1.5, 0.16),
      new T.MeshBasicMaterial({ color: 0x8be8ff }),
    );
    aBlade.position.set(0.55, 1.25, -0.35);
    this.aureonMesh.add(aBody, aBlade);
    this.scene.add(this.aureonMesh);

    this.shieldMesh = new T.Mesh(
      new T.SphereGeometry(1.35, 16, 12),
      new T.MeshBasicMaterial({ color: 0x7ae2ff, transparent: true, opacity: 0.28, wireframe: true }),
    );
    this.shieldMesh.visible = false;
    this.aureonMesh.add(this.shieldMesh);

    // Malith
    this.malithMesh = new T.Group();
    const mBody = new T.Mesh(
      new T.ConeGeometry(0.9, 2.6, 8),
      new T.MeshStandardMaterial({ color: 0x1b0b10, emissive: 0x5c111d }),
    );
    mBody.position.y = 1.3;
    const mCrown = new T.Mesh(
      new T.TorusGeometry(0.55, 0.08, 6, 12),
      new T.MeshBasicMaterial({ color: 0xe03e4d }),
    );
    mCrown.rotation.x = Math.PI / 2;
    mCrown.position.y = 2.75;
    this.malithMesh.add(mBody, mCrown);
    this.scene.add(this.malithMesh);

    if (root) {
      this.overlay = document.createElement("div");
      this.overlay.className = "p9-god-overlay";
      root.appendChild(this.overlay);
      this.renderHud();
    }
  }

  skip(): void {
    if (this.finished) return;
    this.finished = true;
    this.phase = "finished";
    this.onFinished();
  }

  triggerDivineStrike(): void {
    if (this.phase !== "combat") return;
    const dist = this.aureonPos.distanceTo(this.malithPos);
    if (dist <= 6.5) {
      this.malithHp = Math.max(120, this.malithHp - 48);
    }
  }

  triggerLightning(): void {
    if (this.phase !== "combat" || this.lightningCd > 0) return;
    this.lightningCd = 2.5;
    this.malithHp = Math.max(120, this.malithHp - 65);
  }

  triggerShield(): void {
    if (this.phase !== "combat") return;
    this.shieldTimer = 2.5;
  }

  triggerAerialDash(): void {
    if (this.phase !== "combat" || this.dashCd > 0) return;
    this.dashCd = 1.2;
    const dir = new T.Vector3().subVectors(this.malithPos, this.aureonPos).normalize();
    this.aureonPos.addScaledVector(dir, 4.5);
  }

  update(dt: number, input: InputManager, aspect: number): boolean {
    if (this.finished) return true;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    if (this.phase === "combat") {
      this.combatElapsed += dt;
      this.dashCd = Math.max(0, this.dashCd - dt);
      this.lightningCd = Math.max(0, this.lightningCd - dt);
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      this.shieldMesh.visible = this.shieldTimer > 0;

      // Aureon movement & combat controls
      const move = new T.Vector3(
        (input.held.has("KeyD") ? 1 : 0) - (input.held.has("KeyA") ? 1 : 0),
        0,
        (input.held.has("KeyS") ? 1 : 0) - (input.held.has("KeyW") ? 1 : 0),
      );
      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(8.5 * dt);
        this.aureonPos.add(move);
        if (this.aureonPos.length() > 21) this.aureonPos.setLength(21);
      }

      if (input.pressed.has("KeyF") || input.pressed.has("Space")) this.triggerAerialDash();
      if (input.pressed.has("KeyQ")) this.triggerLightning();
      if (input.pressed.has("KeyC") || input.held.has("Mouse2")) this.triggerShield();
      if (input.pressed.has("Mouse0") || input.pressed.has("KeyE")) this.triggerDivineStrike();

      // Malith teleport & projectile barrage
      this.malithAttackTimer -= dt;
      if (this.malithAttackTimer <= 0) {
        this.malithAttackTimer = 2.1;
        const angle = this.combatElapsed * 1.3;
        this.malithPos.set(Math.cos(angle) * 10, 0, Math.sin(angle) * 10);
        const p = new T.Mesh(
          new T.SphereGeometry(0.32, 8, 8),
          new T.MeshBasicMaterial({ color: 0xe84351 }),
        );
        p.position.set(this.malithPos.x, 1.3, this.malithPos.z);
        const vel = new T.Vector3()
          .subVectors(this.aureonPos, this.malithPos)
          .normalize()
          .multiplyScalar(11);
        this.scene.add(p);
        this.projMeshes.push({ mesh: p, vel });
      }

      for (let i = this.projMeshes.length - 1; i >= 0; i--) {
        const pr = this.projMeshes[i];
        pr.mesh.position.addScaledVector(pr.vel, dt);
        if (pr.mesh.position.distanceTo(this.aureonPos) < 1.3) {
          if (this.shieldTimer <= 0) this.aureonHp = Math.max(40, this.aureonHp - 25);
          pr.mesh.removeFromParent();
          this.projMeshes.splice(i, 1);
        } else if (pr.mesh.position.length() > 30) {
          pr.mesh.removeFromParent();
          this.projMeshes.splice(i, 1);
        }
      }

      this.aureonMesh.position.copy(this.aureonPos);
      this.malithMesh.position.copy(this.malithPos);
      this.camera.position.set(this.aureonPos.x, 5.2, this.aureonPos.z + 11.5);
      this.camera.lookAt(this.malithPos.x, 1.5, this.malithPos.z);

      // Narrative defeat trigger after meaningful combat
      if (this.malithHp <= 220 || this.combatElapsed >= 16) {
        this.phase = "defeat_sequence";
        this.phaseTimer = 0;
      }
      this.renderHud();
      return false;
    }

    if (this.phase === "defeat_sequence") {
      this.phaseTimer += dt;
      this.camera.position.set(0, 6.5, 16);
      this.camera.lookAt(0, 1.6, 0);
      this.renderHud();
      if (this.phaseTimer >= 3.5) {
        this.phase = "time_skip";
        this.phaseTimer = 0;
      }
      return false;
    }

    if (this.phase === "time_skip") {
      this.phaseTimer += dt;
      this.renderHud();
      if (this.phaseTimer >= 2.2) {
        this.skip();
        return true;
      }
    }

    return false;
  }

  private renderHud(): void {
    if (!this.overlay) return;
    if (this.phase === "combat") {
      this.overlay.innerHTML = `
        <div class="p9-god-top">
          <div><strong>AUREON, GOD OF CREATION</strong><div class="p9-bar"><i style="width:${(this.aureonHp / 300) * 100}%"></i></div></div>
          <div><strong>MALITH, GODDESS OF RUIN</strong><div class="p9-bar crimson"><i style="width:${(this.malithHp / this.malithMaxHp) * 100}%"></i></div></div>
        </div>
        <div class="p9-god-bot">
          <span>WASD Move · LMB Divine Sword · F Dash · Q Lightning · C/RMB Shield</span>
          <button type="button" class="p9-skip-btn" data-skip="1">Skip Battle [Esc]</button>
        </div>
      `;
    } else if (this.phase === "defeat_sequence") {
      this.overlay.innerHTML = `
        <div class="p9-timeskip-card">
          <h2>AUREON'S FALL</h2>
          <p>Malith tears away half of Aureon's divine power. The remaining spark flees into a newborn child in Dawnfall: Jack.</p>
          <button type="button" class="p9-skip-btn" data-skip="1">Continue [Esc]</button>
        </div>
      `;
    } else if (this.phase === "time_skip") {
      this.overlay.innerHTML = `
        <div class="p9-timeskip-card">
          <h2>18 YEARS LATER</h2>
          <p>Dawnfall Village · Cycle Begins</p>
        </div>
      `;
    }
    const btn = this.overlay.querySelector<HTMLButtonElement>('[data-skip="1"]');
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
