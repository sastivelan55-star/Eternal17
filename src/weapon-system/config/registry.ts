import {
  slots,
  type WeaponDefinition as Def,
  type WeaponId,
  type WeaponStats,
  type WeaponAttack,
  type XYZ,
  type Hand,
  type Socket,
  type WeaponAttachment,
} from "../types/index";
type Motion = WeaponAttack["motion"];
type Hit = [number, Hand?, number?, number?];
function attack(
  name: string,
  motion: Motion,
  seconds: number,
  cost: number,
  reach: number,
  posture: number,
  hits: Hit[],
  advance = 0,
  radius = 0,
): WeaponAttack {
  return {
    name,
    motion,
    seconds,
    cost,
    reach,
    posture,
    advance,
    radius,
    windows: hits.map(([start, hand = "right", damage = 1, group], i) => ({
      start,
      end: start + Math.min(0.095, seconds * 0.16),
      hand,
      damage,
      group: group ?? i,
    })),
  };
}

function sockets(
  tip: XYZ,
  stored: Socket,
  secondary?: XYZ,
  hand: Hand = "right",
): WeaponAttachment {
  const base: XYZ = [0, 0.095, 0];
  return {
    hand,
    stored,
    grip: [0, 0, 0],
    tip,
    base,
    secondary,
    trail: [base, tip],
  };
}
function define(
  id: WeaponId,
  name: string,
  category: Def["category"],
  description: string,
  lore: string,
  strengths: string,
  weakness: string,
  unlock: Def["unlock"],
  length: number,
  sw: number,
  stats: WeaponStats,
  color: number,
  sockets: WeaponAttachment[],
  moves: [string, Motion, number, Hit[]][],
  heavy: [string, Motion, number, Hit[]] | undefined,
  ability: Def["ability"],
): Def {
  const { speed, light, heavy: cost, reach, stagger } = stats;
  return {
    id,
    name,
    category,
    description,
    lore,
    strengths,
    weakness,
    unlock,
    length,
    stats,
    sockets,
    model: "/assets/weapon-library/" + id.replaceAll("_", "-") + "/weapon.glb",
    effects: {
      color,
      width: id === "earthbreaker" ? 0.16 : 0.048,
      lifetime: 0.19 / speed,
    },
    animations: {
      draw: sw,
      sheath: sw,
      idle: 3,
      walk: 1 / speed,
      sprint: 0.65 / speed,
      defend: 0.45 / speed,
      block: 0.32 / speed,
      recover: 0.28 / speed,
      switch: sw,
      charge: 0.9 / speed,
    },
    combo: moves.map(([n, m, d, h]) =>
      attack(n, m, d, light, reach, stagger, h, m === "lunge" ? 0.6 : 0),
    ),
    heavy:
      heavy &&
      attack(
        heavy[0],
        heavy[1],
        heavy[2],
        cost,
        reach + (id === "celestial_spear" ? 0.45 : 0),
        stagger * 1.8,
        heavy[3],
      ),
    ability,
  };
}
export function definitions(echo: Partial<WeaponStats> = {}): Def[] {
  return [
    define(
      "echo_blade",
      "Echo Blade",
      "Ancient longsword",
      "Balanced • Precision",
      "Old steel remembers each blow it has turned aside. A pale stone stirs in the guard just before impact.",
      "Parries and counters",
      "Modest armour damage",
      "initial",
      1.14,
      0.4,
      {
        damage: 25,
        speed: 1,
        reach: 1.8,
        light: 7,
        heavy: 20,
        weight: "Medium",
        stagger: 24,
        armour: 15,
        block: 0.76,
        ...echo,
      },
      0x9ce5ff,
      [sockets([0, 0.96, 0], "back")],
      [
        ["Opening cut", "cut", 0.59, [[0.23]]],
        ["Reverse cut", "return", 0.62, [[0.26]]],
        ["Final arc", "smash", 0.79, [[0.37]]],
      ],
      ["Guard cleaver", "smash", 1.04, [[0.52, "right", 1.75]]],
      {
        name: "Echo Counter",
        description: "Answer a perfect parry with a returning cut.",
        owner: "phase3",
        cooldown: 0,
      },
    ),
    define(
      "twin_fangs",
      "Twin Fangs",
      "Dual short blades",
      "Agile • Close range",
      "The silent guardians of the Whispering Forest split a fallen star in two. Neither fang has ever dulled.",
      "Fast targets and brief openings",
      "Short reach and weak guard",
      "whispering_forest",
      0.61,
      0.35,
      {
        damage: 15,
        speed: 1.6,
        reach: 1.2,
        light: 4,
        heavy: 14,
        weight: "Light",
        stagger: 9,
        armour: 6,
        block: 0.3,
      },
      0x45fedd,
      [
        sockets([0.106, 0.48, 0], "rightHip"),
        sockets([-0.106, 0.48, 0], "leftHip", undefined, "left"),
      ],
      [
        ["Right cut", "cut", 0.35, [[0.13]]],
        ["Left return", "return", 0.36, [[0.14, "left"]]],
        ["Split diagonal", "cross", 0.49, [[0.14], [0.29, "left"]]],
        ["Falling cross", "smash", 0.46, [[0.18], [0.22, "left", 1, 0]]],
        ["Whirling finish", "spin", 0.61, [[0.28], [0.39, "left"]]],
      ],
      [
        "Crossing Fangs",
        "cross",
        0.76,
        [
          [0.31, "right", 1.25],
          [0.45, "left", 1.25],
        ],
      ],
      {
        name: "Phantom Rush",
        description: "Close up to four metres and strike three times.",
        owner: "phase4",
        cooldown: 10,
        attack: attack(
          "Phantom Rush",
          "rush",
          1.08,
          25,
          1.2,
          14,
          [[0.32], [0.51, "left"], [0.7]],
          4,
        ),
      },
    ),
    define(
      "earthbreaker",
      "Earthbreaker",
      "War hammer",
      "Heavy • Armour breaker",
      "Deep in the Shattered Mountains, builders broke enchanted gates with this iron maul. Its seams still hold the heat of the forge.",
      "Armoured foes and stone guardians",
      "Slow recovery and high cost",
      "shattered_mountains",
      1.38,
      0.7,
      {
        damage: 55,
        speed: 0.65,
        reach: 2,
        light: 16,
        heavy: 30,
        weight: "Heavy",
        stagger: 90,
        armour: 82,
        block: 0.84,
      },
      0xffac42,
      [sockets([0, 1.13, 0], "heavyBack", [0, 0.39, 0])],
      [
        ["Gate sweep", "sweep", 1.19, [[0.59]]],
        ["Overhead return", "smash", 1.39, [[0.7]]],
      ],
      ["Charged ground strike", "smash", 1.8, [[1, "right", 1.95]]],
      {
        name: "Seismic Break",
        description: "Fracture the ground in a four-metre shockwave.",
        owner: "phase4",
        cooldown: 15,
        attack: attack(
          "Seismic Break",
          "quake",
          1.86,
          35,
          4,
          130,
          [[0.95, "right", 0.84]],
          0,
          4,
        ),
      },
    ),
    define(
      "celestial_spear",
      "Celestial Spear",
      "Ceremonial spear",
      "Measured • Long reach",
      "A map of the Celestial Gateway winds around the shaft. The last line vanishes where the seal of Elyon begins.",
      "Large foes and advancing targets",
      "Vulnerable at close range",
      "celestial_temple",
      2.28,
      0.5,
      {
        damage: 32,
        speed: 0.95,
        reach: 2.9,
        light: 9,
        heavy: 22,
        weight: "Medium",
        stagger: 36,
        armour: 24,
        block: 0.55,
      },
      0x5cbaff,
      [sockets([0, 1.59, 0], "spearBack", [0, 0.45, 0])],
      [
        ["Swift point", "thrust", 0.53, [[0.21]]],
        ["Oblique return", "return", 0.66, [[0.29]]],
        ["Shaft sweep", "sweep", 0.81, [[0.35]]],
        ["Long lunge", "lunge", 0.97, [[0.44]]],
      ],
      ["Celestial Impale", "lunge", 1.21, [[0.56, "right", 1.8]]],
      {
        name: "Piercing Tempest",
        description: "Deliver three long thrusts and a sweeping finish.",
        owner: "phase4",
        cooldown: 12,
        attack: attack("Piercing Tempest", "tempest", 1.55, 28, 3.5, 42, [
          [0.22, "right", 0.6],
          [0.45, "right", 0.6],
          [0.68, "right", 0.6],
          [1.08, "right", 1.2],
        ]),
      },
    ),
    define(
      "divine_blade",
      "Divine Blade",
      "Celestial sword",
      "Sealed",
      "The inscription remains unreadable.",
      "—",
      "—",
      "awakening",
      1.36,
      0.6,
      {
        damage: 0,
        speed: 1,
        reach: 0,
        light: 0,
        heavy: 0,
        weight: "Medium",
        stagger: 0,
        armour: 0,
        block: 0,
      },
      0xffedb5,
      [sockets([0, 1.14, 0], "back")],
      [],
      undefined,
      {
        owner: "phase11",
        name: "Eternal Judgment",
        description: "Sealed",
        cooldown: 0,
      },
    ),
  ];
}
function freeze<T>(x: T): T {
  if (x && typeof x === "object") {
    Object.values(x).forEach(freeze);
    Object.freeze(x);
  }
  return x;
}
export function registry(entries = definitions()) {
  const map = new Map<WeaponId, Def>();
  for (const d of entries) {
    const sealed = d.id === "divine_blade";
    const attacks = [...d.combo, d.heavy, d.ability.attack];
    if (
      map.has(d.id) ||
      (!sealed && !slots.some((s) => s === d.id)) ||
      !d.name.trim() ||
      !d.sockets.length ||
      new Set(d.sockets.map((x) => x.hand)).size !== d.sockets.length ||
      d.stats.block > 1 ||
      ![
        d.length,
        ...Object.values(d.animations),
        d.stats.speed,
        ...(sealed
          ? []
          : [d.stats.damage, d.stats.reach, d.stats.light, d.stats.heavy]),
      ].every((n) => Number.isFinite(n) && n > 0) ||
      ![
        d.stats.block,
        d.stats.armour,
        d.stats.stagger,
        d.ability.cooldown,
      ].every((n) => Number.isFinite(n) && n >= 0) ||
      (!sealed && (!d.combo.length || !d.heavy)) ||
      (sealed &&
        (d.unlock !== "awakening" || d.ability.attack || d.combo.length)) ||
      attacks.some(
        (a) =>
          a &&
          (!a.windows.length ||
            ![a.seconds, a.cost, a.reach].every(
              (v) => Number.isFinite(v) && v > 0,
            ) ||
            ![a.advance, a.radius, a.posture].every(
              (v) => Number.isFinite(v) && v >= 0,
            ) ||
            a.windows.some(
              (w) =>
                !(
                  w.start >= 0 &&
                  w.end > w.start &&
                  w.end <= a.seconds &&
                  Number.isFinite(w.damage) &&
                  w.damage > 0 &&
                  Number.isInteger(w.group) &&
                  w.group >= 0
                ) || !d.sockets.some((s) => s.hand === w.hand),
            )),
      )
    )
      throw Error("Invalid or duplicate weapon " + d.id);
    map.set(d.id, d);
  }
  if (map.size !== 5) throw Error("Incomplete registry");
  map.forEach((d) => freeze(d));
  return (id: WeaponId) => {
    const item = map.get(id);
    if (!item) throw Error("Unknown weapon");
    return item;
  };
}
export const weapon = registry();
