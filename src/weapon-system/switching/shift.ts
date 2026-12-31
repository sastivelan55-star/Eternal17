import type { Ordinary, WeaponAttack, WeaponDefinition } from "../types/index";
export const routes: Record<
  Ordinary,
  [Ordinary, string, WeaponAttack["motion"]]
> = {
  echo_blade: ["twin_fangs", "Echo • Twin cross", "cross"],
  twin_fangs: ["earthbreaker", "Echo • Falling gate", "smash"],
  earthbreaker: ["celestial_spear", "Echo • Advancing point", "lunge"],
  celestial_spear: ["echo_blade", "Echo • Returning arc", "return"],
};
export function linked(
  from: Ordinary,
  to: WeaponDefinition,
): WeaponAttack | undefined {
  const [target, name, motion] = routes[from];
  if (target !== to.id) return;
  const base = to.combo[0];
  return {
    ...base,
    name,
    motion,
    cost: base.cost + 12,
    advance: motion === "lunge" ? 0.5 : 0,
    windows:
      motion === "cross"
        ? [...base.windows, { ...base.windows[0], hand: "left" }]
        : base.windows,
  };
}
