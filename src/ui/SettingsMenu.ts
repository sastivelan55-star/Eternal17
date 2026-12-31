import {
  defaults,
  choices,
  presets,
  ranges,
  type Key,
  type Settings,
} from "../config/Settings";
const groups: Record<string, Partial<Record<Key, string>>> = {
  Graphics: {
    quality: "Graphics quality",
    resolution: "Resolution scale",
    shadow: "Shadow quality",
    aa: "Anti-aliasing · MSAA",
    ao: "Ambient occlusion",
    bloom: "Bloom",
    particles: "Particle density",
    fog: "Fog quality",
    fps: "Maximum FPS",
    brightness: "Brightness",
    fullscreen: "Fullscreen",
  },
  Audio: {
    master: "Master volume",
    sfx: "Sound effects & UI",
    mute: "Mute",
    music: "Music",
    ambient: "Ambient",
    dialogue: "Dialogue",
  },
  Controls: { sensitivity: "Mouse sensitivity", invert: "Invert Y-axis" },
  Accessibility: {
    reduced: "Reduced camera motion",
    contrast: "High-contrast UI",
    flashes: "Reduced flashing effects",
    subtitles: "Subtitles",
    size: "Subtitle size",
    shake: "Screen shake intensity",
  },
};
export const cameraControls =
  "WASD · move &nbsp; / &nbsp; Shift · walk &nbsp; / &nbsp; Mouse · look &nbsp; / &nbsp; Wheel · zoom &nbsp; / &nbsp; R · recenter";
export function settingsMenu(
  root: HTMLElement,
  current: Settings,
  apply: (s: Settings) => void,
  close: () => void,
) {
  let draft = { ...current, fullscreen: !!document.fullscreenElement };
  root.innerHTML =
    '<section class="panel"><div class="sheet"><h2>Settings</h2><div class="bar tabs"></div><div class="rows"></div><div class="bar actions"><button>Apply</button><button>Cancel</button><button>Restore defaults</button><button>Back</button></div></div></section>';
  const rows = root.querySelector<HTMLElement>(".rows")!;
  const tabs = root.querySelector<HTMLElement>(".tabs")!;
  let tab = "Graphics";
  function render() {
    tabs
      .querySelectorAll("button")
      .forEach((b) => b.classList.toggle("chosen", b.textContent === tab));
    rows.replaceChildren();
    for (const [k, label] of Object.entries(groups[tab])) {
      const key = k as Key,
        v = draft[key],
        list = choices[key];
      const planned = [
        "music",
        "ambient",
        "dialogue",
        "subtitles",
        "size",
        "shake",
      ].includes(key);
      const el = document.createElement("label");
      const [lo, hi] = ranges[key] ?? [0, 100];
      el.innerHTML =
        "<span>" +
        label +
        (planned ? " <small>· planned</small>" : "") +
        "</span>" +
        (list
          ? "<select>" +
            list.map((o) => "<option>" + o + "</option>").join("") +
            "</select>"
          : typeof v === "boolean"
            ? '<input type="checkbox">'
            : '<span><input type="range" min="' +
              lo +
              '" max="' +
              hi +
              '"><output>' +
              v +
              "%</output></span>");
      const input = el.querySelector("input,select") as HTMLInputElement;
      input.disabled =
        planned || (key === "fullscreen" && !document.fullscreenEnabled);
      if (typeof v === "boolean") input.checked = v;
      else input.value = String(v);
      input.oninput = () => {
        const value =
          typeof v === "boolean"
            ? input.checked
            : typeof v === "number"
              ? input.valueAsNumber
              : input.value;
        Object.assign(draft, { [key]: value });
        if (key === "quality") {
          Object.assign(draft, presets[draft.quality]);
          render();
          rows.querySelector("select")?.focus();
        }
        if (typeof v === "number")
          el.querySelector("output")!.value = value + "%";
      };
      rows.append(el);
    }
    if (tab === "Controls") {
      rows.insertAdjacentHTML(
        "beforeend",
        "<p>" +
          cameraControls +
          '</p><button class="back">Reset controls</button>',
      );
      rows.querySelector("button")!.onclick = () => {
        draft.sensitivity = defaults.sensitivity;
        draft.invert = false;
        render();
      };
    }
    if (tab === "Graphics")
      rows.insertAdjacentHTML(
        "beforeend",
        "<p><small>Apply updates the scene without a restart. Fullscreen requires a user gesture.</small></p>",
      );
  }
  for (const key of Object.keys(groups)) {
    const b = document.createElement("button");
    b.textContent = key;
    b.onclick = () => {
      tab = key;
      render();
      rows.scrollTop = 0;
    };
    tabs.append(b);
  }
  const [save, cancel, reset, back] =
    root.querySelectorAll<HTMLButtonElement>(".actions button");
  save.onclick = () => apply(draft);
  cancel.onclick = back.onclick = close;
  reset.onclick = () => {
    draft = { ...defaults };
    render();
  };
  render();
  tabs.querySelector("button")?.focus();
}
