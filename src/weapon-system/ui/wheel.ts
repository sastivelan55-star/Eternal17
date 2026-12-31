import { slots, type Ordinary } from "../types/index";
export function direction(x: number, y: number): Ordinary | undefined {
  if (Math.hypot(x, y) < 38) return;
  return slots[(Math.round(Math.atan2(x, -y) / (Math.PI / 2)) + 4) % 4];
}
export const icon = (id: string) =>
  '<img alt="" src="/assets/weapon-library/icons/' + id + '.svg">';
export const numeral = ["I", "II", "III", "IV"];
