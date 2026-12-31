import type { WorldEventBus } from "../core/WorldEvents";
import type { InteractionAnchor, Vec3 } from "../types";

export class InteractionSystem {
  private lastStoryMessage = "";
  private storyMessageTimer = 0;

  constructor(
    readonly anchors: InteractionAnchor[],
    private readonly events?: WorldEventBus,
  ) {}

  findNearest(playerPos: Vec3): InteractionAnchor | null {
    let best: InteractionAnchor | null = null;
    let bestDist = Infinity;
    for (const a of this.anchors) {
      const d = Math.hypot(
        a.position.x - playerPos.x,
        a.position.y - playerPos.y,
        a.position.z - playerPos.z,
      );
      if (d <= a.radius && d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  interactNearest(playerPos: Vec3): { anchor: InteractionAnchor; message: string } | null {
    const anchor = this.findNearest(playerPos);
    if (!anchor) return null;

    if (anchor.kind === "door") {
      anchor.state = anchor.state === "open" ? "idle" : "open";
    } else if (anchor.kind === "mechanism" || anchor.kind === "seal_socket") {
      anchor.state = anchor.state === "activated" ? "idle" : "activated";
    } else {
      anchor.state = "read";
    }

    const message = anchor.storyText ?? `${anchor.label} (${anchor.state})`;
    this.lastStoryMessage = message;
    this.storyMessageTimer = 4.5;
    this.events?.emit("ObjectInteracted", {
      id: anchor.id,
      kind: anchor.kind,
      state: anchor.state,
    });
    return { anchor, message };
  }

  update(dt: number): string {
    if (this.storyMessageTimer > 0) {
      this.storyMessageTimer = Math.max(0, this.storyMessageTimer - dt);
      if (this.storyMessageTimer === 0) this.lastStoryMessage = "";
    }
    return this.lastStoryMessage;
  }

  resetTemporaryStates(): void {
    for (const a of this.anchors) {
      if (a.kind === "door" || a.kind === "mechanism") {
        a.state = "idle";
      }
    }
    this.lastStoryMessage = "";
    this.storyMessageTimer = 0;
  }
}
