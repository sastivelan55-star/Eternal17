export const slots = [
  "echo_blade",
  "twin_fangs",
  "earthbreaker",
  "celestial_spear",
] as const;
export type Ordinary = (typeof slots)[number];
export type WeaponId = Ordinary | "divine_blade";
export type Hand = "right" | "left";
export type Socket =
  Hand | "back" | "leftHip" | "rightHip" | "heavyBack" | "spearBack";
export type XYZ = readonly [number, number, number];
export type WeaponCategory =
  | "Ancient longsword"
  | "Dual short blades"
  | "War hammer"
  | "Ceremonial spear"
  | "Celestial sword";
export interface WeaponStats {
  damage: number;
  speed: number;
  reach: number;
  light: number;
  heavy: number;
  weight: "Light" | "Medium" | "Heavy";
  stagger: number;
  armour: number;
  block: number;
}
export interface Window {
  start: number;
  end: number;
  hand: Hand;
  group: number;
  damage: number;
}
export interface WeaponAttack {
  name: string;
  motion:
    | "cut"
    | "return"
    | "cross"
    | "spin"
    | "smash"
    | "sweep"
    | "thrust"
    | "lunge"
    | "rush"
    | "quake"
    | "tempest";
  seconds: number;
  cost: number;
  reach: number;
  posture: number;
  windows: readonly Window[];
  advance: number;
  radius: number;
}
export type WeaponCombo = readonly WeaponAttack[];
export interface WeaponAbility {
  name: string;
  description: string;
  cooldown: number;
  attack?: WeaponAttack;
  owner: "phase3" | "phase4" | "phase11";
}
export interface WeaponAttachment {
  hand: Hand;
  stored: Socket;
  grip: XYZ;
  tip: XYZ;
  base: XYZ;
  secondary?: XYZ;
  trail: readonly [XYZ, XYZ];
}
export type Action =
  | "draw"
  | "sheath"
  | "idle"
  | "walk"
  | "sprint"
  | "defend"
  | "block"
  | "recover"
  | "switch"
  | "charge";
export type WeaponAnimationSet = Record<Action, number>;
export interface WeaponEffectProfile {
  color: number;
  width: number;
  lifetime: number;
}
export type WeaponUnlockCondition =
  | "initial"
  | "whispering_forest"
  | "shattered_mountains"
  | "celestial_temple"
  | "awakening";
export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  description: string;
  lore: string;
  strengths: string;
  weakness: string;
  length: number;
  model: string;
  stats: WeaponStats;
  combo: WeaponCombo;
  heavy?: WeaponAttack;
  ability: WeaponAbility;
  sockets: readonly WeaponAttachment[];
  effects: WeaponEffectProfile;
  animations: WeaponAnimationSet;
  unlock: WeaponUnlockCondition;
}
export type CombatState =
  | "idle"
  | "moving"
  | "recovery"
  | "attack"
  | "execution"
  | "stagger"
  | "down"
  | "cinematic"
  | "transformation";
export interface WeaponSwitchRequest {
  id: WeaponId;
  shift?: boolean;
}
export type WeaponSwitchResult =
  "started" | "busy" | "locked" | "same" | "denied";
export interface WeaponRuntimeState {
  current: Ordinary;
  previous?: Ordinary;
  requested?: Ordinary;
  switchRemaining: number;
  cooldown: number;
  readyIn: Record<Ordinary, number>;
}
