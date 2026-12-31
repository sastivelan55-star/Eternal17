import * as T from "three";
import type { Action, WeaponAttack, WeaponId } from "../types/index";
import { weapon } from "../config/registry";
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ease = (a: number, b: number, t: number) =>
  T.MathUtils.smoothstep(t, a, b);
export function pose(
  root: T.Object3D,
  id: WeaponId,
  action: WeaponAttack | Action,
  time: number,
) {
  const bone = (n: string) => root.getObjectByName(n)!;
  const w = weapon(id),
    maul = id === "earthbreaker",
    spear = id === "celestial_spear",
    dual = id === "twin_fangs",
    two = maul || spear;
  const attack = typeof action === "string" ? null : action,
    t = time / (attack?.seconds ?? 1),
    motion = attack?.motion;
  const hit = attack
    ? attack.windows.reduce((near, h) =>
        Math.abs(h.start - time) < Math.abs(near.start - time) ? h : near,
      )
    : null;
  const contact = hit ? hit.start / attack!.seconds : 0.45;
  const thrust =
    motion === "thrust" ||
    motion === "lunge" ||
    motion === "rush" ||
    (motion === "tempest" && hit!.group < 3) ||
    (motion === "return" && spear);
  const slam = motion === "smash" || motion === "quake";
  const multi =
    attack && attack.windows.length > 1 && !slam && motion !== "spin";
  const delta = t - contact;
  // Use the midpoint between strikes as a shared neutral pose.
  const index = hit && attack ? attack.windows.indexOf(hit) : -1;
  const distanceTo = (j: number) =>
    hit && attack && attack.windows[j]
      ? Math.abs(attack.windows[j].start - hit.start) / (2 * attack.seconds)
      : 0.138;
  const before = Math.min(0.138, distanceTo(index - 1)),
    after = Math.min(0.138, distanceTo(index + 1));
  const prep = attack
    ? multi
      ? ease(-before, -before * 0.55, delta) *
        (1 - ease(-before * 0.55, 0, delta))
      : ease(0, contact * 0.59, t) * (1 - ease(contact * 0.59, contact, t))
    : action === "charge"
      ? ease(0, w.animations.charge, time)
      : 0;
  const drive = attack
    ? multi
      ? ease(-before * 0.55, 0, delta) * (1 - ease(after * 0.15, after, delta))
      : ease(contact * 0.59, contact + 0.023, t) *
        (1 - ease(contact + 0.11, 1, t))
    : action === "recover"
      ? 0.48 * (1 - ease(0, w.animations.recover, time))
      : 0;
  const sweep = attack ? drive - prep : 0,
    breath = Math.sin(
      (time * Math.PI * 2) /
        (typeof action === "string" ? w.animations[action] : action.seconds),
    );
  const gait = action === "walk" || action === "sprint",
    stride = gait ? Math.sin((time * 2 * Math.PI) / w.animations[action]) : 0;
  const guard = action === "block" || action === "defend",
    draw = action === "draw" || action === "sheath" || action === "switch";
  const sign = motion === "return" ? -1 : 1;
  const yaw =
    sign * (spear ? 0.36 : 0.16) +
    sweep * (thrust ? 0.38 : 0.88) * sign +
    (motion === "spin" ? Math.PI * 2 * ease(0.17, 0.82, t) : 0);
  bone("Hips").rotation.y = yaw * 0.6;
  bone("Hips").position.y =
    0.928 -
    (dual ? 0.05 : maul ? 0.035 : 0.018) -
    0.074 * drive -
    0.025 * Math.abs(stride) +
    breath * 0.004;
  bone("Spine").rotation.x = -0.08 - drive * (slam ? 0.46 : 0.15) + prep * 0.19;
  bone("Chest").rotation.set(0, yaw * 0.4, sign * 0.13 * sweep);
  bone("Head").rotation.set(0.08, -Math.sin(yaw) * 0.52, 0);
  for (const s of [-1, 1]) {
    const prefix = s > 0 ? "Right" : "Left",
      bend =
        (dual ? 0.57 : maul ? 0.49 : 0.35) +
        0.39 * drive +
        0.5 * Math.max(0, s * stride);
    bone(prefix + "UpperLeg").rotation.set(
      0.48 * bend + s * (0.16 + stride * 0.48),
      0,
      s * (maul ? 0.24 : 0.16),
    );
    bone(prefix + "LowerLeg").rotation.x = -bend;
    bone(prefix + "Foot").rotation.x = bend * 0.5;
  }
  for (const side of ["Left", "Right"])
    bone(side + "Shoulder").rotation.set(
      0,
      (side === "Right" ? 1 : -1) * drive * 0.25,
      (side === "Right" ? 1 : -1) * prep * 0.21,
    );
  root.updateMatrixWorld(true);
  // Solve in world metres with an outward elbow pole. Preserve both segment lengths.
  const world = (n: string) => bone(n).getWorldPosition(v());
  const chest = bone("Chest"),
    orientation = chest.getWorldQuaternion(new T.Quaternion());
  const point = (p: T.Vector3) => chest.localToWorld(p);
  function align(b: T.Object3D, rest: T.Vector3, dir: T.Vector3) {
    const q = b.parent!.getWorldQuaternion(new T.Quaternion()).invert();
    b.quaternion.setFromUnitVectors(
      rest.clone().normalize(),
      dir.clone().applyQuaternion(q).normalize(),
    );
    b.updateWorldMatrix(true, true);
  }
  function arm(side: string, target: T.Vector3, axis: T.Vector3) {
    const upper = bone(side + "UpperArm"),
      lower = bone(side + "Forearm"),
      hand = bone(side + "Hand");
    const localGrip = v(0, -0.08, -0.039);
    const rot = new T.Quaternion().setFromUnitVectors(
      v(0, 1),
      axis.clone().normalize(),
    );
    const wrist = target.clone().sub(localGrip.applyQuaternion(rot)),
      start = world(upper.name);
    const a = lower.position.length(),
      b = hand.position.length(),
      dir = wrist.clone().sub(start),
      d = T.MathUtils.clamp(
        dir.length(),
        Math.abs(a - b) + 0.001,
        a + b - 0.001,
      );
    dir.normalize();
    const pole = v(side === "Right" ? 1 : -1, -0.76, 0.94).applyQuaternion(
      orientation,
    );
    pole.addScaledVector(dir, -dir.dot(pole)).normalize();
    const r = (a * a - b * b + d * d) / (2 * d);
    const elbow = start
      .clone()
      .addScaledVector(dir, r)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - r * r)));
    align(upper, lower.position, elbow.sub(start));
    align(lower, hand.position, wrist.sub(world(lower.name)));
    hand.quaternion
      .copy(lower.getWorldQuaternion(new T.Quaternion()).invert())
      .multiply(rot);
    hand.updateWorldMatrix(true, true);
  }
  for (const side of [1, -1]) {
    if (side < 0 && two) break;
    const active =
      action === "charge" ||
      action === "recover" ||
      (attack &&
        (side === 1 || dual) &&
        (motion === "cross" ||
          motion === "spin" ||
          slam ||
          hit?.hand === (side > 0 ? "right" : "left")));
    const f = active ? drive : 0,
      p = active ? prep : 0;
    const target = v(
      side * (two ? 0.186 : 0.327),
      dual ? -0.26 : -0.16 + 0.013 * breath,
      -0.26,
    );
    const axis = v(side * (dual ? 0.32 : -0.16), dual ? 0.35 : 0.72, -0.75);
    target.z += stride * side * (two ? 0.05 : 0.17);
    if (two) axis.set(-1, maul ? 0.23 : 0.24, -0.38);
    if (!dual && side < 0) target.set(-0.29, -0.39, -0.22);
    else if (guard) {
      target.set(0.27 * side, action === "block" ? 0.095 : 0.02, -0.36);
      axis.set(-side, 0.19, -0.13);
    } else if (draw) {
      target.lerp(
        v(0.21 * side, 0.23, 0.17),
        Math.sin(Math.min(1, time / w.animations[action as Action]) * Math.PI),
      );
    } else if (active) {
      target.y += p * (slam ? 0.65 : 0.3) + f * (slam ? -0.12 : 0.17);
      target.x += side * (p * 0.14 - f * (thrust ? 0.12 : 0.39));
      target.z += p * (two ? 0.1 : 0.22) - f * (thrust ? 0.34 : 0.17);
      axis.lerp(
        v(
          two ? -0.69 : side * 0.56,
          slam || action === "charge" ? 1 : 0.33,
          two ? (slam ? -0.21 : -0.55) : slam ? 0.68 : 0.23,
        ),
        p,
      );
      axis.lerp(
        v(
          thrust ? -0.18 : -side * 0.98,
          slam ? -1.85 : thrust ? 0.025 : -0.18,
          -1,
        ),
        f,
      );
    }
    axis.normalize().applyQuaternion(orientation);
    point(target);
    if (two) {
      // Project the primary grip into both arms’ reachable volumes. The left
      // sphere is translated by the fixed shaft separation in world space.
      const offset = v(0, -0.08, -0.039).applyQuaternion(
        new T.Quaternion().setFromUnitVectors(v(0, 1), axis),
      );
      const centers = [
        world("RightUpperArm").add(offset),
        world("LeftUpperArm")
          .add(offset)
          .addScaledVector(axis, -w.sockets[0].secondary![1]),
      ];
      const radius =
        bone("RightForearm").position.length() +
        bone("RightHand").position.length() -
        0.012;
      for (let pass = 0; pass < 8; pass++) {
        let adjusted = false;
        for (const center of centers) {
          const delta = target.clone().sub(center);
          if (delta.length() > radius) {
            target.copy(center).add(delta.setLength(radius));
            adjusted = true;
          }
        }
        if (!adjusted) break;
      }
    }
    arm(side > 0 ? "Right" : "Left", target, axis);
    if (two) {
      const base = world("mount_right");
      arm("Left", base.addScaledVector(axis, w.sockets[0].secondary![1]), axis);
    }
  }
}
// Sample the procedural rig as in-place skeletal tracks for the host mixer.
export function bake(
  root: T.Object3D,
  id: WeaponId,
  action: Action | WeaponAttack,
) {
  const duration =
    typeof action === "string" ? weapon(id).animations[action] : action.seconds;
  const name = typeof action === "string" ? action : action.name;
  const times: number[] = [],
    hips: number[] = [],
    tracks = new Map<string, number[]>();
  const frames = Math.ceil(
    duration * (id === "earthbreaker" || id === "celestial_spear" ? 120 : 60),
  );
  for (let i = 0; i <= frames; i++) {
    const t = (i * duration) / frames;
    times.push(t);
    pose(root, id, action, t);
    root.traverse((n) => {
      if (n instanceof T.Bone) {
        if (!tracks.has(n.name)) tracks.set(n.name, []);
        tracks.get(n.name)!.push(...n.quaternion.toArray());
        if (n.name === "Hips") hips.push(...n.position.toArray());
      }
    });
  }
  return new T.AnimationClip(id + "." + name, duration, [
    new T.VectorKeyframeTrack("Hips.position", times, hips),
    ...Array.from(
      tracks,
      ([name, data]) =>
        new T.QuaternionKeyframeTrack(name + ".quaternion", times, data),
    ),
  ]);
}
