export const bindings = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  up: "Space",
  down: "KeyC",
  fast: "ShiftLeft",
  reset: "KeyR",
};
export class InputManager {
  held = new Set<string>();
  pressed = new Set<string>();
  released = new Set<string>();
  dx = 0;
  dy = 0;
  wheel = 0;
  active = false;
  private abort = new AbortController();
  constructor(
    private canvas: HTMLCanvasElement,
    onKey: (e: KeyboardEvent) => void,
    lost: () => void,
    private warn: (msg: string) => void,
  ) {
    const opts = { signal: this.abort.signal };
    const down = (key: string) => {
      if (!this.held.has(key)) this.pressed.add(key);
      this.held.add(key);
    };
    const up = (key: string) => {
      if (this.held.delete(key)) this.released.add(key);
    };
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.altKey || e.metaKey || e.ctrlKey) return;
        if (this.active) {
          if (["Space", "Tab"].includes(e.code)) e.preventDefault();
          down(e.code);
        }
        if (!e.repeat || e.key.startsWith("Arrow")) onKey(e);
      },
      opts,
    );
    window.addEventListener("keyup", (e) => up(e.code), opts);
    canvas.addEventListener(
      "mousedown",
      (e) => {
        if (!this.active) return;
        down("Mouse" + e.button);
        this.capture();
      },
      opts,
    );
    document.addEventListener(
      "pointerlockerror",
      () => warn("Capture denied. Drag to look."),
      opts,
    );
    window.addEventListener("mouseup", (e) => up("Mouse" + e.button), opts);
    canvas.addEventListener(
      "contextmenu",
      (e) => {
        if (this.active) e.preventDefault();
      },
      opts,
    );
    window.addEventListener(
      "mousemove",
      (e) => {
        if (
          this.active &&
          (document.pointerLockElement === canvas || this.held.has("Mouse0"))
        ) {
          this.dx += e.movementX;
          this.dy += e.movementY;
        }
      },
      opts,
    );
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (this.active) this.wheel += e.deltaY;
      },
      opts,
    );
    window.addEventListener(
      "blur",
      () => {
        this.clear();
        lost();
      },
      opts,
    );
    document.addEventListener(
      "pointerlockchange",
      () => {
        if (this.active && !document.pointerLockElement) lost();
        else if (!this.active && document.pointerLockElement === canvas)
          document.exitPointerLock();
      },
      opts,
    );
  }
  capture() {
    if (!this.active || document.pointerLockElement) return;
    try {
      this.canvas
        .requestPointerLock()
        ?.catch(() => this.warn("Click or drag to look."));
    } catch {
      this.warn("Drag to look.");
    }
  }
  axis(pos: keyof typeof bindings, neg: keyof typeof bindings) {
    return (
      Number(this.held.has(bindings[pos])) -
      Number(this.held.has(bindings[neg]))
    );
  }
  flush() {
    this.dx = this.dy = this.wheel = 0;
    this.pressed.clear();
    this.released.clear();
  }
  clear() {
    this.flush();
    this.held.clear();
  }
  context(enabled: boolean) {
    this.clear();
    this.active = enabled;
    if (!enabled && document.pointerLockElement) document.exitPointerLock();
  }
  dispose() {
    this.context(false);
    this.abort.abort();
  }
}
