import type { DialogueNode, NpcId } from "./NpcTypes";

export function getDialogueEntry(
  npcId: NpcId,
  cycle: number,
  braceletKept: boolean,
  lyraTrust: number,
): Record<string, DialogueNode> {
  if (npcId === "npc_lyra") {
    if (cycle <= 1) {
      return {
        start: {
          id: "start",
          speaker: "Lyra",
          emotion: "Warm",
          line: "Morning already, Jack? You always stare at the horizon like you're waiting for the sky to fall.",
          choices: [
            { label: "Have you noticed anything strange in Dawnfall today?", nextId: "strange" },
            { label: "Just glad to see you safe, Lyra.", nextId: "safe", effect: "trust_up" },
            { label: "Take care near the river.", nextId: null },
          ],
        },
        strange: {
          id: "strange",
          speaker: "Lyra",
          emotion: "Thoughtful",
          line: "Only that old bracelet my mother left me—it feels warm today. Here, hold it for luck while you scout the forest.",
          choices: [
            { label: "Accept the Protected Bracelet", nextId: "accepted", effect: "give_bracelet" },
            { label: "Keep it safe with you.", nextId: null },
          ],
        },
        accepted: {
          id: "accepted",
          speaker: "Jack",
          emotion: "Quiet",
          line: "Golden fractures trace the band. Something tells me this will not fade easily.",
          nextId: null,
        },
        safe: {
          id: "safe",
          speaker: "Lyra",
          emotion: "Gentle",
          line: "Always looking out for everyone. Don't stay out past dusk, alright?",
          nextId: null,
        },
      };
    }

    // Cycle 2+: Lyra forgets Jack, Jack remembers everything
    return {
      start: {
        id: "start",
        speaker: "Lyra",
        emotion: "Uncertain",
        line: "Have we met before?",
        choices: [
          {
            label: '"More times than you could ever remember."',
            nextId: "more_times",
            effect: "trust_up",
          },
          ...(braceletKept
            ? [
                {
                  label: "Show her the Protected Bracelet",
                  nextId: "show_bracelet",
                  requiresBracelet: true,
                  effect: "quest_lyra" as const,
                },
              ]
            : []),
          { label: "Never mind. Stay inside if the sky turns red.", nextId: null },
        ],
      },
      more_times: {
        id: "more_times",
        speaker: "Jack",
        emotion: "Bittersweet",
        line: "More times than you could ever remember.",
        nextId: lyraTrust >= 40 ? "echo_spark" : "puzzled",
      },
      puzzled: {
        id: "puzzled",
        speaker: "Lyra",
        emotion: "Confused",
        line: "Your voice sounds like an old song I half-remember... Yet I only moved to this lane last spring.",
        nextId: null,
      },
      echo_spark: {
        id: "echo_spark",
        speaker: "Lyra",
        emotion: "Moved",
        line: "Wait... why does my chest ache when you say that? If something is coming for Dawnfall, tell me where to shelter.",
        nextId: null,
      },
      show_bracelet: {
        id: "show_bracelet",
        speaker: "Lyra",
        emotion: "Astonished",
        line: "That's... my bracelet! How do you have it? I felt it on my wrist a moment ago—no, my wrist is bare!",
        choices: [
          {
            label: "The world resets every seventeen minutes. Keep faith in me.",
            nextId: "truth_hint",
            effect: "unlock_truth_clue",
          },
        ],
      },
      truth_hint: {
        id: "truth_hint",
        speaker: "Lyra",
        emotion: "Determined",
        line: "Then even if I forget by tomorrow... find the five seals above the mountains. Don't let our mornings vanish.",
        nextId: null,
      },
    };
  }

  if (npcId === "npc_blacksmith") {
    return {
      start: {
        id: "start",
        speaker: "Blacksmith",
        emotion: "Focused",
        line: "Steel needs steady heat. If you carry Earthbreaker into Shattered Mountains, strike the Stone Guardian's chest plates.",
        nextId: null,
      },
    };
  }

  if (npcId === "npc_merchant") {
    return {
      start: {
        id: "start",
        speaker: "Merchant",
        emotion: "Brisk",
        line: "Caravans from the Sunken Causeway stopped arriving at dawn. Some say old mirrors in the flooded temple still turn.",
        nextId: null,
      },
    };
  }

  if (npcId === "npc_elder") {
    return {
      start: {
        id: "start",
        speaker: "Village Elder",
        emotion: "Solemn",
        line: "Three gods once shaped Aetheria—Aureon of Creation, Elyon of Balance, and Malith of Ruin. Few texts in the Forgotten Library survived.",
        choices: [
          { label: "Tell me about the Celestial Gateway", nextId: "gateway", effect: "unlock_truth_clue" },
          { label: "Thank you, Elder.", nextId: null },
        ],
      },
      gateway: {
        id: "gateway",
        speaker: "Village Elder",
        emotion: "Reverent",
        line: "Five divine seals—Light, Memory, Time, Sacrifice, and Truth—lock the high bridge. Only one who endures time can answer them.",
        nextId: null,
      },
    };
  }

  if (npcId === "npc_guard_1" || npcId === "npc_guard_2") {
    return {
      start: {
        id: "start",
        speaker: "Dawnfall Guard",
        emotion: "Vigilant",
        line: "Keep your blade ready past the wooden bridge. Corrupted beasts have been prowling Whispering Forest.",
        nextId: null,
      },
    };
  }

  return {
    start: {
      id: "start",
      speaker: "Villager",
      emotion: "Calm",
      line: "The silver river runs clear this morning. Let's hope the harvest holds.",
      nextId: null,
    },
  };
}
