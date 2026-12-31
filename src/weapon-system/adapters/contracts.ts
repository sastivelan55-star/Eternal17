import type {
  Ordinary,
  CombatState,
  WeaponAttack,
  Window,
  Action,
  WeaponStats,
} from "../types/index";
import type { Progress } from "../inventory/progress";
export interface PlayerStateAdapter {
  state(): CombatState;
  recoveryToken(): number | null;
}
export interface CombatAdapter extends PlayerStateAdapter {
  echoStats?: Partial<WeaponStats>;
  approveSwitch(to: Ordinary, linked: boolean): boolean;
  approveAttack(
    id: Ordinary,
    attack: WeaponAttack,
    token: number | null,
  ): boolean;
  echoCounter(): boolean;
  resolve(request: {
    id: Ordinary;
    attack: WeaponAttack;
    window: Window;
    serial: number;
    damage: number;
    armour: number;
    lineOfSight: true;
    sameLayer: true;
    claim: (target: string) => boolean;
  }): void;
  advance(metres: number, targetRequired: boolean): number;
}
export interface StaminaAdapter {
  spend(amount: number): boolean;
}
export interface AnimationAdapter {
  play(action: Action | WeaponAttack, id: Ordinary): void;
}
export interface WeaponSocketAdapter {
  attach(id: Ordinary, drawn: boolean): boolean;
}
export interface EffectsAdapter {
  strike(id: Ordinary, a: WeaponAttack, w: Window): void;
  impulse(strength: number): void;
}
export interface TimeManagerAdapter {
  selection(open: boolean): void;
}
export interface SaveAdapter {
  read(): Progress;
  write(p: Progress): void;
}
export interface Ports {
  combat: CombatAdapter;
  stamina: StaminaAdapter;
  animation: AnimationAdapter;
  sockets: WeaponSocketAdapter;
  effects: EffectsAdapter;
}
export interface InputAdapter {
  slot(id: Ordinary): void;
  wheel(open: boolean): void;
  special(): void;
  draw(): void;
}
