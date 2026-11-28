// Which screen is showing. Tiny on purpose.
import { create } from 'zustand';

export type Screen = 'title' | 'skirmish' | 'game' | 'campaign' | 'options' | 'online' | 'howto';

interface Nav {
  screen: Screen;
  /** Where Options / How to play return to. */
  back: Screen;
  go: (s: Screen) => void;
}

export const useNav = create<Nav>((set, get) => ({
  screen: 'title',
  back: 'title',
  go: (screen) => set({ screen, back: get().screen === screen ? get().back : get().screen }),
}));
