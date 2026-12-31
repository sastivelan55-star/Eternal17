import { PerspectiveCamera, Vector3 } from "three";
import { InputManager, bindings } from "../engine/InputManager";
import type { Settings } from "../config/Settings";
import { height } from "../world/Terrain";
export class InspectionCamera {
  private move = new Vector3();
  constructor(private camera: PerspectiveCamera) {
    this.reset();
  }
  reset() {
    this.camera.position.set(0, 3.1, 25);
    this.camera.rotation.set(-0.1, 0, 0, "YXZ");
  }
  update(dt: number, input: InputManager, s: Settings) {
    const c = this.camera;
    if (input.pressed.has(bindings.reset)) this.reset();
    c.rotation.y -= input.dx * s.sensitivity * 0.00004;
    c.rotation.x = Math.max(
      -1.53,
      Math.min(
        1.53,
        c.rotation.x - input.dy * s.sensitivity * 0.00004 * (s.invert ? -1 : 1),
      ),
    );
    this.move
      .set(input.axis("right", "left"), 0, input.axis("back", "forward"))
      .applyQuaternion(c.quaternion);
    this.move.y += input.axis("up", "down");
    c.position.addScaledVector(
      this.move.normalize(),
      dt * (input.held.has(bindings.fast) ? 23 : 6),
    );
    const p = c.position;
    p.x = Math.max(-74, Math.min(74, p.x));
    p.z = Math.max(-74, Math.min(74, p.z));
    p.y = Math.max(height(p.x, p.z) + 0.5, Math.min(65, p.y));
  }
}
