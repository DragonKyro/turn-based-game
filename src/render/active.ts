// The board controller of the game currently on screen (HUD buttons call into it).
import type { BoardController } from './controller';

let active: BoardController | null = null;
export const setActiveController = (c: BoardController | null) => {
  active = c;
};
export const ctl = () => active;
