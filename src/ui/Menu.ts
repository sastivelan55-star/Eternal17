import { cameraControls } from "./SettingsMenu";
export const title =
  '<div class="crest"><img src="./favicon.svg" alt=""></div><h1>ETERNAL <span>17</span></h1><em>The world forgets. You remember.</em>';
export const controls =
<<<<<<< HEAD
  "<p><b>Available · exploration</b></p><p>" +
  cameraControls +
  "</p><p>Click to capture the mouse or drag to look. Escape pauses or goes back.</p><p><b>Planned · Jack</b></p>" +
  [
    ["Shift", "Sprint (future mapping)"],
    ["Space / C", "Dodge / Jump"],
    ["Left / Right mouse", "Light / Heavy attack"],
    ["F / Q / R", "Block or parry / Special / Divine"],
    ["E / X", "Interact / Execution"],
    ["1–4 / Tab", "Weapons / Lock-on"],
    ["M / I", "Map / Inventory"],
=======
  "<p><b>Exploration &amp; Movement</b></p><p>" +
  cameraControls +
  "</p><p>Click to capture the mouse or drag to look. Escape pauses or goes back.</p><p><b>Combat &amp; World</b></p>" +
  [
    ["Shift / F", "Walk / Sprint"],
    ["Space / C / X", "Jump / Dodge Roll or Backstep / Stealth Crouch"],
    ["Left / Right mouse (J / K)", "Light / Heavy attack"],
    ["Q / Z", "Block &amp; Perfect Parry / Weapon Ability"],
    ["1–4 / Tab", "Switch weapon (Echo Shift) / Weapon Wheel"],
    ["L / E", "Lock-on target / Interact"],
    ["M / I", "World Map / Equipment"],
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
  ]
    .map(([a, b]) => '<div class="row"><span>' + a + "</span>" + b + "</div>")
    .join("");
export const credits =
  "<p><b>ETERNAL 17</b></p><p>Original story and game direction from the ETERNAL 17 project brief. Phase 0–1 implementation, procedural art, emblem and synthesized UI effects by OpenAI Codex.</p><p><b>Tools</b></p><p>Three.js · Rapier · TypeScript · Vite · Vitest</p><p><b>Type</b></p><p>Cinzel by the Cinzel Project Authors and Cormorant Garamond by the Cormorant Project Authors. SIL Open Font License 1.1, distributed via Fontsource.</p>";
export function nav(
  root: HTMLElement,
  paused: boolean,
  actions: Record<string, (() => void) | null>,
) {
  root.innerHTML = paused
    ? '<section class="panel"><div><h2>Paused</h2><nav></nav></div></section>'
    : '<section class="home">' +
      title +
      "<nav></nav></section><footer><small>Build 0.2.0</small><div><kbd>↑ ↓</kbd>Navigate <kbd>Enter</kbd>Select</div></footer>";
  const nav = root.querySelector("nav")!;
  for (const [text, fn] of Object.entries(actions)) {
    const b = document.createElement("button");
    b.textContent = text;
    b.disabled = !fn;
    b.onclick = fn;
    b.onfocus = () => {
      nav.querySelector(".active")?.classList.remove("active");
      b.classList.add("active");
    };
    b.onmouseenter = () => b.focus({ preventScroll: true });
    nav.append(b);
  }
  nav.querySelector<HTMLButtonElement>("button:enabled")?.focus();
}
export function info(
  root: HTMLElement,
  name: string,
  content: string,
  close: () => void,
) {
  root.innerHTML =
    '<section class="panel"><div class="sheet"><h2>' +
    name +
    '</h2><div class="rows">' +
    content +
    '</div><button class="back">Back</button></div></section>';
  const b = root.querySelector("button")!;
  b.onclick = close;
  b.focus();
}
