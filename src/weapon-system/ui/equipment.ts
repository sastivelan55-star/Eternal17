import type { WeaponDefinition as Def } from "../types/index";
export function details(w: Def, compare?: Def) {
  const stats = (
    [
      ["damage", "Attack"],
      ["speed", "Attack speed", "×"],
      ["reach", "Reach", " m"],
      ["light", "Light stamina"],
      ["heavy", "Heavy stamina"],
      ["stagger", "Stagger"],
      ["armour", "Armour damage"],
      ["block", "Guard", "%"],
    ] as const
  )
    .map(([k, label, u]) => {
      const x = k === "block" ? 100 : 1;
      const diff = compare
        ? Math.round((w.stats[k] - compare.stats[k]) * x * 100) / 100
        : 0;
      const good = ["light", "heavy"].includes(k) ? diff < 0 : diff > 0;
      return (
        "<div><span>" +
        label +
        "</span><strong>" +
        (diff
          ? '<small class="' +
            (good ? "better" : "worse") +
            '">' +
            (diff > 0 ? "+" : "") +
            diff +
            "</small>"
          : "") +
        Math.round(w.stats[k] * x * 100) / 100 +
        (u ?? "") +
        "</strong></div>"
      );
    })
    .join("");
  return (
    "<h3>" +
    w.category +
    "</h3><h2>" +
    w.name +
    '</h2><p class="lore">' +
    w.lore +
    '</p><div class="stats">' +
    stats +
    '</div><div class="skill"><div class="sigil">✧</div><div><h4>' +
    w.ability.name +
    "</h4><p>" +
    w.ability.description +
    '</p></div></div><div class="tactic"><b>+</b> ' +
    w.strengths +
    "<br><i>−</i> " +
    w.weakness +
    "</div>"
  );
}
