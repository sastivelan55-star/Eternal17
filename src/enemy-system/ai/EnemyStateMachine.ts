import type { EnemyBlackboard } from "../core/EnemyBlackboard";
import type { AIState, EnemyDefinition } from "../types";

export interface StateHooks {
  onEnter?: (state: AIState, previous: AIState) => void;
  onExit?: (state: AIState, next: AIState) => void;
}

export class EnemyStateMachine {
  private allowed: Set<AIState>;

  constructor(
    def: EnemyDefinition,
    private readonly bb: EnemyBlackboard,
    private readonly hooks: StateHooks = {},
  ) {
    this.allowed = new Set(def.allowedStates);
  }

  get current(): AIState {
    return this.bb.state;
  }

  isAllowed(state: AIState): boolean {
    return this.allowed.has(state);
  }

  transition(next: AIState, force = false): boolean {
    if (this.bb.state === "defeated" && !force) return false;
    if (this.bb.state === next) return false;
    if (!force && !this.allowed.has(next)) {
      // Fall back gracefully if a creature does not implement an optional tactical state
      if (next === "stalk" && this.allowed.has("approach")) next = "approach";
      else if (next === "circle" && this.allowed.has("reposition"))
        next = "reposition";
      else if (next === "dodge" && this.allowed.has("retreat"))
        next = "retreat";
      else return false;
    }

    const prev = this.bb.state;
    this.hooks.onExit?.(prev, next);
    this.bb.previousState = prev;
    this.bb.state = next;
    this.bb.stateElapsed = 0;
    this.hooks.onEnter?.(next, prev);
    return true;
  }

  tick(dt: number): void {
    this.bb.stateElapsed += dt;
  }
}
