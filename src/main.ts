import "./styles/game.css";
import "./styles/player.css";
<<<<<<< HEAD
=======
import "./styles/unified-hud.css";
>>>>>>> 2f2130ac4f7fa4de1d4bdd1cb795b1d16d24e95f
import { Game } from "./core/Game";
const game = new Game();
void game.boot();
if (import.meta.hot) import.meta.hot.dispose(() => game.dispose());
