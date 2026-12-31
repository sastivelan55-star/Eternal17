import "./styles/game.css";
import "./styles/player.css";
import "./styles/unified-hud.css";
import { Game } from "./core/Game";
const game = new Game();
void game.boot();
if (import.meta.hot) import.meta.hot.dispose(() => game.dispose());
