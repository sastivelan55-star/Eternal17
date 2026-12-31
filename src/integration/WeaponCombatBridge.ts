import * as T from "three";
import type { EnemyController } from "../enemy-system/core/EnemyController";
import type { DestructibleManager } from "../open-world/exploration/DestructibleManager";
import type { Player } from "../player/Player";
import { weapon } from "../weapon-system/config/registry";
import { Armoury } from "../weapon-system/core/controller";
import { forge } from "../weapon-system/models/forge";
import { Loadout, mapSockets } from "../weapon-system/adapters/sockets";
import { Trails } from "../weapon-system/effects/trails";
import { pose } from "../weapon-system/animations/pose";
import { fresh, unlock, type Progress } from "../weapon-system/inventory/progress";
import type {
  CombatState,
  Ordinary,
  WeaponAttack,
  WeaponId,
  Window,
} from "../weapon-system/types/index";
import type { Ports } from "../weapon-system/adapters/contracts";
import type { AudioManager } from "../engine/AudioManager";

export interface WeaponCombatHooks {
  onEnemyHit?: (enemyId: string, damage: number, weakPoint: boolean) => void;
  onCameraImpulse?: (strength: number) => void;
  onEchoCounter?: () => void;
}

export class WeaponCombatBridge {
  readonly armoury: Armoury;
  readonly loadout: Loadout;
  readonly trails = new Trails();
  readonly models = new Map<WeaponId, T.Object3D[]>();
  blocking = false;
  parryWindow = 0;
  private comboIndex = 0;
  private comboResetTimer = 0;
  private recoveryTimer = 0;
  private recoveryTokenId = 1;
  private actionTime = 0;
  private echoCounterWindow = 0;

  constructor(
    private readonly player: Player,
    private readonly scene: T.Scene,
    private readonly enemyController: EnemyController,
    private readonly destructibles?: DestructibleManager,
    private readonly audio?: AudioManager,
    initialProgress?: Progress,
    private readonly hooks: WeaponCombatHooks = {},
  ) {
    // Hide the Phase 1 standalone EchoBlade when Phase 4 Loadout takes over
    player.blade.visible(false);

    const sockets = mapSockets(player.model.rig);
    for (const id of [
      "echo_blade",
      "twin_fangs",
      "earthbreaker",
      "celestial_spear",
      "divine_blade",
    ] as WeaponId[]) {
      const def = weapon(id);
      const group = forge(def);
      this.models.set(id, [...group.children]);
    }
    this.loadout = new Loadout(sockets, this.models);

    const progress = initialProgress ?? fresh();
    const ports: Ports = {
      combat: {
        state: (): CombatState => {
          if (this.armoury?.action) {
            return this.armoury.action.phase === "Recovery" ? "recovery" : "attack";
          }
          if (this.recoveryTimer > 0) return "recovery";
          if (player.motor.dodgeTimer > 0) return "moving";
          return player.motor.speed > 0.2 ? "moving" : "idle";
        },
        recoveryToken: () =>
          this.recoveryTimer > 0 || this.armoury?.action?.phase === "Recovery"
            ? this.recoveryTokenId
            : null,
        approveSwitch: () => player.motor.dodgeTimer <= 0,
        approveAttack: () => player.motor.dodgeTimer <= 0 && player.motor.grounded,
        echoCounter: () => {
          if (this.echoCounterWindow <= 0) return false;
          this.echoCounterWindow = 0;
          this.performEchoCounter();
          return true;
        },
        resolve: (req) => this.resolveStrike(req),
        advance: (metres) => player.motor.nudgeForward(metres),
      },
      stamina: {
        spend: (amount) => player.motor.stamina.spend(amount),
      },
      animation: {
        play: () => {
          this.actionTime = 0;
        },
      },
      sockets: {
        attach: (id, drawn) => this.loadout.attach(id, drawn),
      },
      effects: {
        strike: (id, a, w) => {
          this.trails.strike(id, a, w, this.loadout.active);
          this.audio?.click();
          const pos = player.motor.position;
          this.enemyController.emitNoise(
            id === "earthbreaker" ? "hammer_impact" : "sword_impact",
            pos,
          );
        },
        impulse: (strength) => this.hooks.onCameraImpulse?.(strength),
      },
    };

    this.armoury = new Armoury(progress, ports);
    this.scene.add(this.trails);
  }

  unlockForCondition(
    cond: "whispering_forest" | "shattered_mountains" | "celestial_temple",
  ): void {
    unlock(this.armoury.progress, cond);
  }

  unlockAllDevWeapons(): void {
    unlock(this.armoury.progress, "whispering_forest");
    unlock(this.armoury.progress, "shattered_mountains");
    unlock(this.armoury.progress, "celestial_temple");
  }

  grantEchoCounterOpening(duration = 1.4): void {
    this.echoCounterWindow = Math.max(this.echoCounterWindow, duration);
  }

  triggerLightAttack(): boolean {
    if (this.armoury.action) return false;
    const def = this.armoury.get(this.armoury.state.current);
    const ok = this.armoury.attack("light", this.comboIndex % def.combo.length);
    if (ok) {
      this.comboIndex = (this.comboIndex + 1) % def.combo.length;
      this.comboResetTimer = 1.1;
      this.recoveryTimer = 0.55;
      this.recoveryTokenId++;
    }
    return ok;
  }

  triggerHeavyAttack(): boolean {
    if (this.armoury.action) return false;
    const ok = this.armoury.attack("heavy");
    if (ok) {
      this.comboIndex = 0;
      this.recoveryTimer = 0.7;
      this.recoveryTokenId++;
    }
    return ok;
  }

  triggerSpecialAbility(): boolean {
    if (this.armoury.state.current === "echo_blade" && this.echoCounterWindow > 0) {
      return this.armoury.attack("special");
    }
    return this.armoury.attack("special");
  }

  requestSwitch(id: Ordinary, allowEchoShift = true): string {
    const canShift =
      allowEchoShift &&
      (this.recoveryTimer > 0 || this.armoury.action?.phase === "Recovery");
    const res = this.armoury.request({ id, shift: canShift });
    if (res === "denied" && canShift) {
      return this.armoury.request({ id, shift: false });
    }
    return res;
  }

  triggerParryOrBlock(holding: boolean, justPressed: boolean): void {
    if (justPressed && !this.armoury.action) {
      this.parryWindow = 0.24;
    }
    this.blocking = holding && !this.armoury.action;
  }

  private performEchoCounter(): void {
    const pos = this.player.motor.position;
    const hits = this.enemyController.applyPlayerMeleeHit(
      pos,
      this.player.motor.yaw,
      2.6,
      140,
      {
        amount: 55,
        postureDamage: 65,
        weaponCategory: "echo_blade",
        attackType: "counter",
        attackInstanceId: `echo_counter_${Date.now()}`,
      },
    );
    for (const h of hits) {
      this.hooks.onEnemyHit?.(h.entity.def.id, h.result.finalHealthDamage, Boolean(h.result.hitWeakPoint));
    }
    this.hooks.onEchoCounter?.();
    this.hooks.onCameraImpulse?.(0.32);
  }

  private resolveStrike(req: {
    id: Ordinary;
    attack: WeaponAttack;
    window: Window;
    serial: number;
    damage: number;
    armour: number;
    claim: (target: string) => boolean;
  }): void {
    const pos = this.player.motor.position;
    const arc = req.attack.radius > 0 ? 360 : req.id === "celestial_spear" ? 75 : 135;
    const reach = req.attack.radius > 0 ? req.attack.radius : req.attack.reach + 0.65;

    // Damage destructible props inside strike reach
    this.destructibles?.damageInRadius(pos, reach, req.damage);

    const hits = this.enemyController.applyPlayerMeleeHit(
      pos,
      this.player.motor.yaw,
      reach,
      arc,
      {
        amount: req.damage,
        postureDamage: req.attack.posture,
        armourMultiplier: req.armour / 20,
        weaponCategory: req.id,
        attackType: req.attack.cost >= 18 ? "heavy" : "light",
        attackInstanceId: `p4_${req.serial}_${req.window.group}`,
      },
    );

    for (const h of hits) {
      if (!req.claim(h.entity.instanceId)) continue;
      this.hooks.onEnemyHit?.(
        h.entity.def.id,
        h.result.finalHealthDamage,
        Boolean(h.result.hitWeakPoint),
      );
      if (h.result.triggeredStagger || h.result.armourBroken || h.result.crystalBroken) {
        this.hooks.onCameraImpulse?.(0.28);
      }
    }
  }

  update(dt: number): void {
    this.parryWindow = Math.max(0, this.parryWindow - dt);
    this.echoCounterWindow = Math.max(0, this.echoCounterWindow - dt);
    this.recoveryTimer = Math.max(0, this.recoveryTimer - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer <= 0) this.comboIndex = 0;

    // Interrupt active weapon switch/swing if Jack dodges
    if (this.player.motor.dodgeTimer > 0 && (this.armoury.action || this.armoury.state.requested)) {
      this.armoury.cancelAction();
    }

    this.armoury.tick(dt);
    this.actionTime += dt;

    // Apply procedural weapon pose when attacking, switching, blocking, or drawing
    const activeAtk = this.armoury.action?.attack;
    if (activeAtk) {
      pose(this.player.model.rig, this.armoury.state.current, activeAtk, this.armoury.action!.elapsed);
    } else if (this.blocking || this.parryWindow > 0) {
      pose(
        this.player.model.rig,
        this.armoury.state.current,
        this.parryWindow > 0 ? "defend" : "block",
        this.actionTime,
      );
    } else if (this.armoury.state.requested) {
      pose(this.player.model.rig, this.armoury.state.current, "switch", this.actionTime);
    }

    this.trails.step(
      dt,
      this.armoury.state.current,
      this.loadout.active,
      activeAtk,
      this.armoury.action?.elapsed ?? 0,
    );
  }

  unlockDivineBlade(): void {
    if (!this.armoury.progress.owned.includes("divine_blade" as never)) {
      this.armoury.progress.owned.push("divine_blade" as never);
    }
    if (!this.armoury.progress.abilities.includes("divine_blade" as never)) {
      this.armoury.progress.abilities.push("divine_blade" as never);
    }
    this.requestSwitch("divine_blade" as Ordinary, true);
  }

  dispose(): void {
    this.loadout.dispose();
    this.trails.dispose();
    for (const nodes of this.models.values()) {
      for (const n of nodes) {
        if (n instanceof T.Mesh) {
          n.geometry.dispose();
          if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose());
          else n.material.dispose();
        }
      }
    }
    this.models.clear();
  }
}
