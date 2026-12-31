import type { EnemyId } from "../types";
import type { CreatureRigInstance } from "./CreatureRigUtils";
import { createFallenSeraphRig } from "./FallenSeraphRig";
import { createForgottenReflectionRig } from "./ForgottenReflectionRig";
import { createHollowBeastRig } from "./HollowBeastRig";
import { createShadowWalkerRig } from "./ShadowWalkerRig";
import { createStoneGuardianRig } from "./StoneGuardianRig";
import { createVenomQueenRig } from "./VenomQueenRig";

export function createCreatureRig(enemyId: EnemyId): CreatureRigInstance {
  switch (enemyId) {
    case "hollow_beast":
      return createHollowBeastRig();
    case "stone_guardian":
      return createStoneGuardianRig();
    case "shadow_walker":
      return createShadowWalkerRig();
    case "venom_queen":
      return createVenomQueenRig();
    case "fallen_seraph":
      return createFallenSeraphRig();
    case "forgotten_reflection":
      return createForgottenReflectionRig();
  }
}
