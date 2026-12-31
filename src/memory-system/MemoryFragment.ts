export type MemoryCategory =
  | "important"
  | "cycles"
  | "clues"
  | "monsters"
  | "divine"
  | "protected"
  | "mysteries";

export interface MemoryFragmentDef {
  id: string;
  title: string;
  description: string;
  category: MemoryCategory;
  locationId: string;
  character?: string;
  objectiveHint?: string;
  symbol: string;
}

export interface UnlockedMemory extends MemoryFragmentDef {
  discoveredCycle: number;
  discoveredAt: number;
}

export const MEMORY_CATALOG: Record<string, MemoryFragmentDef> = {
  the_first_reaping: {
    id: "the_first_reaping",
    title: "The First Reaping",
    description:
      "I watched the village disappear beneath crimson streams. When I opened my eyes, everyone was alive again.",
    category: "important",
    locationId: "dawnfall_village",
    objectiveHint: "Discover why the world keeps repeating.",
    symbol: "XVII",
  },
  forgotten_neighbours: {
    id: "forgotten_neighbours",
    title: "Forgotten Neighbours",
    description:
      "The villagers speak of this morning as if yesterday never happened. Only I carry the memory of the sky tearing open.",
    category: "cycles",
    locationId: "dawnfall_village",
    character: "Lyra & Villagers",
    symbol: "◯",
  },
  the_silent_monument: {
    id: "the_silent_monument",
    title: "The Silent Monument",
    description:
      "The broken circle responds when eight minutes remain. Its cyan veins point toward sealed sanctuaries.",
    category: "clues",
    locationId: "whispering_forest",
    objectiveHint: "Observe monuments at 08:00 remaining.",
    symbol: "◈",
  },
  the_guardians_heart: {
    id: "the_guardians_heart",
    title: "The Guardian's Heart",
    description:
      "The Stone Guardian's layered plates protect a glowing corrupted core beneath its chest.",
    category: "monsters",
    locationId: "shattered_mountains",
    symbol: "❖",
  },
  maliths_harvest: {
    id: "maliths_harvest",
    title: "Malith's Harvest",
    description:
      "Every seventeen minutes she draws Aetheria's stone, crystal, and life upward into the sky.",
    category: "divine",
    locationId: "ashen_battlefield",
    character: "Malith",
    symbol: "✶",
  },
  rescued_blacksmith: {
    id: "rescued_blacksmith",
    title: "The Blacksmith's Stand",
    description:
      "Even though he will forget by morning, keeping the smith alive during The Reaping preserved a spark of hope.",
    category: "protected",
    locationId: "dawnfall_village",
    character: "Blacksmith",
    symbol: "⚒",
  },
  rescued_lyra: {
    id: "rescued_lyra",
    title: "Lyra's Warning",
    description:
      "Before the world collapsed, Lyra whispered that the ancient library still remembers a name older than Dawnfall.",
    category: "protected",
    locationId: "dawnfall_village",
    character: "Lyra",
    symbol: "✦",
  },
  scar_bracelet_clue: {
    id: "scar_bracelet_clue",
    title: "Fractured Bracelet",
    description:
      "A tarnished gold-and-cyan band that refuses to dissolve when the world resets. It hums near divine seals.",
    category: "mysteries",
    locationId: "mirror_sanctuary",
    symbol: "◎",
  },
};
