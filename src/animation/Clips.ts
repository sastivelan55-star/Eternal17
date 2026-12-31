import * as T from "three";
// Local-space angles for the neutral, arms-down Jack bind pose. No root translation.
export function clips() {
  return ["Idle", "Walk", "Jog", "Turn", "Look", "Fall"].map((name, i) => {
    const duration = [4, 1, 0.708, 0.58, 2.3, 1][i],
      gait = i === 1 || i === 2,
      jog = i === 2,
      turn = i === 3;
    const rotations: Record<string, number[]> = {},
      times: number[] = [],
      hips: number[] = [];
    for (let k = 0; k <= 32; k++) {
      const t = (k / 32) * Math.PI * 2,
        a = Math.sin(t),
        b = Math.cos(t),
        breath = 0.5 - 0.5 * b;
      times.push((k * duration) / 32);
      const key = (bone: string, x: number, y = 0, z = 0) => {
        const q = new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
        (rotations[bone] ??= []).push(...q.toArray());
      };
      hips.push(
        a * (gait ? 0.022 : 0.009),
        0.94 + (gait ? -(jog ? 0.062 : 0.083) * a * a : 0.006 * breath),
        0,
      );
      key("Hips", 0, gait ? 0.12 * a : turn ? 0.18 * a : 0.023 * a, 0.018 * a);
      key("Spine", jog ? -0.15 : gait ? -0.06 : -0.022, -0.05 * a);
      key(
        "Chest",
        0.019 * b,
        gait ? -0.165 * a : turn ? -0.22 * a : 0.024 * a,
        0.012 * b,
      );
      key(
        "Head",
        jog ? 0.11 : 0.035 + 0.024 * b,
        i === 4 ? -0.69 * breath : 0.052 * a,
        0.019 * a,
      );
      key(
        "Mantle",
        gait ? -(jog ? 0.117 : 0.068) + 0.05 * Math.sin(t * 2) : 0.019 * a,
        0.06 * a,
        0.035 * b,
      );
      for (const side of [-1, 1]) {
        const l = side === 1 ? "Right" : "Left",
          s = a * side,
          c = b * side;
        const swing = gait
          ? c < 0
            ? 0.65 * s + (0.35 * Math.asin(s) * 2) / Math.PI
            : s
          : turn
            ? 0.2 * s
            : 0;
        const lift = gait ? Math.max(0, c) : turn ? 0.3 * Math.max(0, c) : 0;
        const bend = lift * (jog ? 1.13 : 0.67);
        key(l + "Shoulder", 0, 0, side * (0.024 * breath));
        key(
          l + "UpperLeg",
          i === 5
            ? side * 0.36
            : swing * (jog ? 0.84 : 0.57) + bend * 0.45 + 0.046,
          0,
          0.012 * side,
        );
        key(l + "LowerLeg", i === 5 ? -0.65 : -0.084 - bend);
        key(l + "Foot", 0.038 + 0.47 * bend - 0.22 * swing);
        key(l + "Toes", -0.13 * lift);
        key(
          l + "UpperArm",
          i === 5
            ? -0.16
            : -swing * (jog ? 0.65 : 0.45) - (jog ? 0.48 : 0.11) + 0.026 * b,
          0,
          side * (i === 5 ? 0.57 : 0.056 + 0.022 * a),
        );
        key(l + "Forearm", jog ? 1.14 : 0.244 + 0.064 * s, 0, -side * 0.055);
        key(l + "Hand", -0.04, side * 0.1);
      }
    }
    const tracks: T.KeyframeTrack[] = [
      new T.VectorKeyframeTrack("Hips.position", times, hips),
    ];
    for (const [bone, values] of Object.entries(rotations))
      tracks.push(
        new T.QuaternionKeyframeTrack(bone + ".quaternion", times, values),
      );
    return new T.AnimationClip(name, duration, tracks);
  });
}
