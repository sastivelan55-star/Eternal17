export const presets = {
  Low: {
    resolution: 60,
    shadow: "Off",
    aa: false,
    bloom: false,
    ao: false,
    particles: 20,
    fog: "Low",
  },
  Medium: {
    resolution: 80,
    shadow: "Low",
    aa: false,
    bloom: true,
    ao: false,
    particles: 50,
    fog: "Medium",
  },
  High: {
    resolution: 100,
    shadow: "Medium",
    aa: true,
    bloom: true,
    ao: false,
    particles: 80,
    fog: "High",
  },
  Ultra: {
    resolution: 100,
    shadow: "High",
    aa: true,
    bloom: true,
    ao: true,
    particles: 100,
    fog: "High",
  },
};
export type Quality = keyof typeof presets;
export const defaults = {
  quality: "High" as Quality,
  ...presets.High,
  fps: "60",
  brightness: 100,
  fullscreen: false,
  master: 65,
  music: 70,
  sfx: 80,
  dialogue: 85,
  ambient: 65,
  mute: false,
  sensitivity: 50,
  invert: false,
  subtitles: true,
  size: "Medium",
  reduced:
    typeof matchMedia !== "undefined" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches,
  shake: 50,
  contrast: false,
  flashes: false,
};
export type Settings = typeof defaults;
export type Key = keyof Settings;
export const ranges: Partial<Record<Key, number[]>> = {
  resolution: [50, 100],
  brightness: [50, 160],
  sensitivity: [1, 100],
};
export const choices: Partial<Record<Key, string[]>> = {
  quality: Object.keys(presets),
  shadow: ["Off", "Low", "Medium", "High"],
  fps: ["30", "60", "90", "120", "Unlimited"],
  fog: ["Low", "Medium", "High"],
  size: ["Small", "Medium", "Large"],
};
export function parse(data: unknown): Settings {
  const result = { ...defaults };
  if (!data || typeof data !== "object") return result;
  for (const key of Object.keys(defaults) as Key[]) {
    const v = (data as Record<Key, unknown>)[key];
    if (typeof v !== typeof defaults[key]) continue;
    const [lo, hi] = ranges[key] ?? [0, 100];
    if (typeof v === "number" && (!Number.isFinite(v) || v < lo || v > hi))
      continue;
    if (typeof v === "string" && !choices[key]?.includes(v)) continue;
    Object.assign(result, { [key]: v });
  }
  return result;
}
export const storageKey = "eternal17.preferences.v1";
