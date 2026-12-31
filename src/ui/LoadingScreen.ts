const node = document.querySelector<HTMLElement>("#loading")!;
const messages = [
  "Some memories survive even death.",
  "The gods once shared the heavens.",
  "Every cycle leaves something behind.",
  "Seventeen minutes can change eternity.",
];
export function progress(value: number) {
  node.classList.toggle("gone", value === 100);
  node.querySelector("progress")!.value = value;
  node.querySelector("output")!.value = value + "%";
  node.querySelector("em")!.textContent = messages[Math.floor(value / 25) % 4];
}
let timer = 0;
export function notice(message: string) {
  const el = document.querySelector("#notice")!;
  el.textContent = message;
  clearTimeout(timer);
  timer = window.setTimeout(() => (el.textContent = ""), 4500);
}
