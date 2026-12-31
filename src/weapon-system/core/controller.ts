import {
  slots,
  type Ordinary,
  type WeaponRuntimeState,
  type WeaponSwitchRequest,
  type WeaponSwitchResult,
  type WeaponAttack,
} from "../types/index";
import { registry, definitions } from "../config/registry";
import type { Progress } from "../inventory/progress";
import type { Ports } from "../adapters/contracts";
import { Timeline } from "../abilities/timeline";
import { linked } from "../switching/shift";
export class Armoury {
  readonly state: WeaponRuntimeState;
  readonly get: ReturnType<typeof registry>;
  drawn = true;
  action?: Timeline;
  private token: number | null = null;
  private used = -1;
  private serial = 0;
  constructor(
    readonly progress: Progress,
    readonly ports: Ports,
  ) {
    this.get = registry(definitions(ports.combat.echoStats));
    if (
      !slots.includes(progress.equipped) ||
      !progress.owned.includes(progress.equipped)
    )
      throw Error("Invalid loadout");
    this.state = {
      current: progress.equipped,
      switchRemaining: 0,
      cooldown: 0,
      readyIn: {
        echo_blade: 0,
        twin_fangs: 0,
        earthbreaker: 0,
        celestial_spear: 0,
      },
    };
    if (!ports.sockets.attach(progress.equipped, true))
      throw Error("Missing attachment");
  }
  private canSwitch(id: Ordinary, shift: boolean) {
    const c = this.ports.combat,
      s = c.state();
    return (
      (s === "idle" || s === "moving" || s === "recovery") &&
      (!this.action || s === "recovery") &&
      c.approveSwitch(id, shift)
    );
  }
  request({ id, shift = false }: WeaponSwitchRequest): WeaponSwitchResult {
    const s = this.state,
      c = this.ports.combat;
    if (id === "divine_blade" || !this.progress.owned.includes(id))
      return "locked";
    if (s.requested || s.cooldown > 0) return "busy";
    if (id === s.current) return "same";
    if (!this.canSwitch(id, shift)) return "denied";
    const token = shift ? c.recoveryToken() : null;
    if (
      shift &&
      (!this.drawn ||
        c.state() !== "recovery" ||
        token === null ||
        token <= this.used ||
        !linked(s.current, this.get(id)))
    )
      return "denied";
    this.token = token;
    s.requested = id;
    s.switchRemaining = this.get(id).animations.switch;
    this.ports.animation.play("switch", s.current);
    return "started";
  }
  interrupt() {
    const s = this.state;
    if (s.requested) {
      s.cooldown = 0.22;
      this.ports.sockets.attach(s.current, this.drawn);
      this.ports.animation.play("recover", s.current);
    }
    s.requested = undefined;
    s.switchRemaining = 0;
    this.token = null;
  }
  cancelAction() {
    this.interrupt();
    this.action = undefined;
  }
  draw() {
    const s = this.state;
    if (
      this.action ||
      s.requested ||
      s.cooldown ||
      !this.canSwitch(s.current, false) ||
      !this.ports.sockets.attach(s.current, !this.drawn)
    )
      return false;
    this.drawn = !this.drawn;
    s.cooldown = this.get(s.current).animations.draw;
    this.ports.animation.play(this.drawn ? "draw" : "sheath", s.current);
    return true;
  }
  attack(kind: "light" | "heavy" | "special", index = 0) {
    const s = this.state,
      id = s.current,
      w = this.get(id);
    if (this.action || s.requested || !this.drawn) return false;
    if (kind === "special") {
      if (!this.progress.abilities.includes(id) || s.readyIn[id] > 0)
        return false;
      if (id === "echo_blade") return this.ports.combat.echoCounter();
    }
    const a =
      kind === "special"
        ? w.ability.attack
        : kind === "heavy"
          ? w.heavy
          : w.combo[index];
    if (!a || !this.begin(id, a, null)) return false;
    if (kind === "special") s.readyIn[id] = w.ability.cooldown;
    return true;
  }
  private begin(id: Ordinary, a: WeaponAttack, token: number | null) {
    const p = this.ports;
    if (!p.combat.approveAttack(id, a, token) || !p.stamina.spend(a.cost))
      return false;
    this.action = new Timeline(id, a, this.get(id).stats, ++this.serial, p);
    p.animation.play(a, id);
    return true;
  }
  tick(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const s = this.state,
      id = s.requested;
    for (const k of slots) s.readyIn[k] = Math.max(0, s.readyIn[k] - dt);
    s.cooldown = Math.max(0, s.cooldown - dt);
    if (this.action?.step(dt)) this.action = undefined;
    if (!id) return;
    const token = this.token,
      p = this.ports;
    if (!this.canSwitch(id, token !== null)) return this.interrupt();
    s.switchRemaining = Math.max(0, s.switchRemaining - dt);
    if (s.switchRemaining > 1e-8) return;
    const a = token !== null ? linked(s.current, this.get(id)) : undefined;
    if (!this.progress.owned.includes(id) || !p.sockets.attach(id, this.drawn))
      return this.interrupt();
    if (a && !this.begin(id, a, token)) return this.interrupt();
    if (token !== null) this.used = token;
    s.previous = s.current;
    s.current = this.progress.equipped = id;
    s.requested = undefined;
    s.cooldown = 0.22;
    s.switchRemaining = 0;
    this.token = null;
    if (!a) p.animation.play("idle", id);
  }
}
