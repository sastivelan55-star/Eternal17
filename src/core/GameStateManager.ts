import { CycleClock } from "../timeloop/CycleClock";
export type State =
  | "BOOT"
  | "LOADING"
  | "MAIN_MENU"
  | "SETTINGS"
  | "CONTROLS"
  | "CREDITS"
  | "PROLOGUE"
  | "GOD_BATTLE"
  | "DEVELOPMENT_WORLD"
  | "CINEMATIC"
  | "EXPIRED"
  | "PAUSED"
  | "ERROR";
export type FutureState =
  | "EXPLORATION"
  | "COMBAT"
  | "PUZZLE"
  | "DIALOGUE"
  | "REAPING"
  | "WORLD_RESET"
  | "BOSS_BATTLE"
  | "GAME_OVER"
  | "ENDING";
export class GameStateManager {
  state: State = "BOOT";
  parent: "MAIN_MENU" | "PAUSED" = "MAIN_MENU";
  clock = new CycleClock();
  set(next: State) {
    this.state = next;
    if (next === "MAIN_MENU" || next === "PAUSED") this.parent = next;
    if (next === "DEVELOPMENT_WORLD") {
      this.clock.start();
      this.clock.resume();
    } else this.clock.pause();
  }
  hide() {
    if (this.state === "DEVELOPMENT_WORLD") this.set("PAUSED");
  }
}
