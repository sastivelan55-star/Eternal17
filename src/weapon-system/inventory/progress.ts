import {
  slots,
  type Ordinary,
  type WeaponUnlockCondition,
} from "../types/index";
import { weapon } from "../config/registry";
export interface Progress {
  v: 1;
  owned: Ordinary[];
  equipped: Ordinary;
  levels: Partial<Record<Ordinary, number>>;
  lore: Ordinary[];
  abilities: Ordinary[];
}
export const fresh = (): Progress => ({
  v: 1,
  owned: ["echo_blade"],
  equipped: "echo_blade",
  levels: {},
  lore: [],
  abilities: ["echo_blade"],
});
export function unlock(p: Progress, condition: WeaponUnlockCondition) {
  for (const id of slots)
    if (weapon(id).unlock === condition && !p.owned.includes(id)) {
      p.owned.push(id);
      p.abilities.push(id);
    }
}
export function restore(raw: string): Progress {
  const p = JSON.parse(raw) as Progress;
  if (
    p?.v !== 1 ||
    ![p.owned, p.abilities, p.lore].every(
      (a) =>
        Array.isArray(a) &&
        a.every((id) => slots.includes(id) && p.owned.includes(id)) &&
        new Set(a).size === a.length,
    ) ||
    !p.owned.includes("echo_blade") ||
    !p.owned.includes(p.equipped) ||
    typeof p.levels !== "object" ||
    !p.levels ||
    Array.isArray(p.levels) ||
    Object.entries(p.levels).some(
      ([key, n]) =>
        !p.owned.includes(key as Ordinary) || !Number.isSafeInteger(n) || n < 0,
    )
  )
    throw Error("Invalid weapon progress");
  return p;
}
export const serialize = (p: Progress) =>
  JSON.stringify(restore(JSON.stringify(p)));
