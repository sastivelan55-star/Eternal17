import type { Settings } from "../config/Settings";
export class AudioManager {
  private ctx?: AudioContext;
  private gains = new Map<string, GainNode>();
  private paused = false;
  unlock(s: Settings) {
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext());
        for (const [name, parent] of Object.entries({
          master: "",
          music: "master",
          ambient: "master",
          dialogue: "master",
          sfx: "master",
          combat: "sfx",
          ui: "sfx",
        })) {
          const gain = ctx.createGain();
          gain.connect(this.gains.get(parent) ?? ctx.destination);
          this.gains.set(name, gain);
        }
        this.apply(s);
      }
      if (!this.paused && this.ctx.state === "suspended")
        void this.ctx.resume().catch(console.warn);
    } catch (e) {
      console.warn("Audio unavailable", e);
    }
  }
  apply(s: Settings) {
    for (const k of ["master", "music", "ambient", "dialogue", "sfx"] as const)
      this.gains
        .get(k)
        ?.gain.setTargetAtTime(
          s.mute && k === "master" ? 0 : s[k] / 100,
          this.ctx!.currentTime,
          0.01,
        );
  }
  play(
    data: ArrayBuffer,
    channel = "sfx",
    position?: [number, number, number],
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    return ctx.decodeAudioData(data.slice(0)).then((buffer) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = this.gains.get(channel) ?? this.gains.get("sfx")!;
      if (position) {
        const [positionX, positionY, positionZ] = position;
        const p = new PannerNode(ctx, { positionX, positionY, positionZ });
        source.connect(p);
        p.connect(gain);
      } else source.connect(gain);
      source.start();
    });
  }
  click() {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    const o = c.createOscillator(),
      v = c.createGain(),
      t = c.currentTime;
    o.frequency.setValueAtTime(810, t);
    o.frequency.exponentialRampToValueAtTime(250, t + 0.08);
    v.gain.setValueAtTime(0.045, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(v);
    v.connect(this.gains.get("ui")!);
    o.start();
    o.stop(t + 0.13);
  }
  pause(value: boolean) {
    this.paused = value;
    const c = this.ctx;
    if (c) void (value ? c.suspend() : c.resume()).catch(console.warn);
  }
  dispose() {
    void this.ctx?.close();
    this.gains.clear();
  }
}
