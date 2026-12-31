export type NpcId =
  | "npc_lyra"
  | "npc_blacksmith"
  | "npc_merchant"
  | "npc_elder"
  | "npc_guard_1"
  | "npc_guard_2"
  | "npc_farmer_1"
  | "npc_farmer_2";

export type NpcActivity =
  | "walking"
  | "working"
  | "resting"
  | "conversing"
  | "alert"
  | "fleeing"
  | "sheltered";

export interface NpcProfile {
  id: NpcId;
  name: string;
  role: string;
  personality: string;
  tunicColor: number;
  accentColor: number;
  hairColor: number;
  heightScale: number;
  accessory: "scarf" | "hammer" | "pack" | "staff" | "spear" | "hat";
  homePos: { x: number; z: number };
  workPos: { x: number; z: number };
  shelterPos: { x: number; z: number };
  patrolPos?: { x: number; z: number };
  isEssentialStory?: boolean;
}

export interface DialogueChoice {
  label: string;
  nextId: string | null;
  minCycle?: number;
  requiresBracelet?: boolean;
  effect?: "give_bracelet" | "trust_up" | "unlock_truth_clue" | "quest_lyra";
}

export interface DialogueNode {
  id: string;
  speaker: string;
  emotion: string;
  line: string;
  choices?: DialogueChoice[];
  nextId?: string | null;
}
