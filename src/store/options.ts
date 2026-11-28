// User options, persisted to localStorage.
import { create } from 'zustand';

export interface Options {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  /** Battle cut-scenes: full, skip for AI-vs-AI-only moments, or off. */
  battleScenes: 'on' | 'mine' | 'off';
  /** Animation speed multiplier for map movement and the battle scene. */
  animSpeed: 1 | 1.5 | 2;
  /** Draw thin grid lines over the map. */
  grid: boolean;
  /** Idle bobbing / water shimmer (off = fully static board, lightest). */
  idleAnim: boolean;
  /** Limit the renderer's resolution on high-DPI screens (saves GPU on big monitors). */
  maxDpr: 1 | 1.5 | 2;
}

const KEY = 'gridfall.options';

const DEFAULTS: Options = {
  musicVolume: 0.5,
  sfxVolume: 0.7,
  battleScenes: 'on',
  animSpeed: 1,
  grid: false,
  idleAnim: true,
  maxDpr: 2,
};

function load(): Options {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    // ignore corrupt storage
  }
  return { ...DEFAULTS };
}

interface OptionsStore extends Options {
  set: (patch: Partial<Options>) => void;
}

export const useOptions = create<OptionsStore>((set, get) => ({
  ...load(),
  set: (patch) => {
    set(patch);
    const { set: _s, ...rest } = { ...get(), ...patch };
    void _s;
    try {
      localStorage.setItem(KEY, JSON.stringify(rest));
    } catch {
      // storage full / disabled: options just won't persist
    }
  },
}));
