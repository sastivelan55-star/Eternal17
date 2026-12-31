import type { CycleStateId } from "./CycleConfig";

const VALID_TRANSITIONS: Record<CycleStateId, readonly CycleStateId[]> = {
  INITIALIZING: ["PEACEFUL", "DISTURBED", "ANCIENT_AWAKENING", "CORRUPTION", "DIVINE_ARRIVAL"],
  PEACEFUL: ["DISTURBED", "ANCIENT_AWAKENING", "CORRUPTION", "DIVINE_ARRIVAL", "IMMINENT_REAPING", "RESOURCE_EXTRACTION", "RESTORING"],
  DISTURBED: ["ANCIENT_AWAKENING", "CORRUPTION", "DIVINE_ARRIVAL", "IMMINENT_REAPING", "RESOURCE_EXTRACTION", "RESTORING"],
  ANCIENT_AWAKENING: ["CORRUPTION", "DIVINE_ARRIVAL", "IMMINENT_REAPING", "RESOURCE_EXTRACTION", "RESTORING"],
  CORRUPTION: ["DIVINE_ARRIVAL", "IMMINENT_REAPING", "RESOURCE_EXTRACTION", "RESTORING"],
  DIVINE_ARRIVAL: ["IMMINENT_REAPING", "RESOURCE_EXTRACTION", "RESTORING"],
  IMMINENT_REAPING: ["RESOURCE_EXTRACTION", "RESTORING"],
  RESOURCE_EXTRACTION: ["MONSTER_INVASION", "WORLD_COLLAPSE", "RESTORING"],
  MONSTER_INVASION: ["WORLD_COLLAPSE", "RESTORING"],
  WORLD_COLLAPSE: ["REBIRTH", "RESTORING"],
  REBIRTH: ["RESTORING"],
  RESTORING: ["NEXT_CYCLE", "PEACEFUL"],
  NEXT_CYCLE: ["PEACEFUL", "INITIALIZING"],
};

export interface CycleStateHooks {
  onEnter?: (from: CycleStateId, to: CycleStateId) => void;
  onExit?: (from: CycleStateId, to: CycleStateId) => void;
}

export class CycleStateMachine {
  private _state: CycleStateId = "INITIALIZING";
  private hooks = new Map<CycleStateId, CycleStateHooks>();

  get state(): CycleStateId {
    return this._state;
  }

  registerHooks(state: CycleStateId, hooks: CycleStateHooks): void {
    this.hooks.set(state, hooks);
  }

  canTransition(to: CycleStateId): boolean {
    if (to === this._state) return false;
    return VALID_TRANSITIONS[this._state].includes(to);
  }

  transition(to: CycleStateId): boolean {
    if (!this.canTransition(to)) return false;
    const from = this._state;
    this.hooks.get(from)?.onExit?.(from, to);
    this._state = to;
    this.hooks.get(to)?.onEnter?.(from, to);
    return true;
  }

  forceState(to: CycleStateId): void {
    const from = this._state;
    if (from === to) return;
    this.hooks.get(from)?.onExit?.(from, to);
    this._state = to;
    this.hooks.get(to)?.onEnter?.(from, to);
  }
}
