import { create } from 'zustand';

export type AhaEvent = {
  key: string;
  headlineKey: string; // i18n key
  bodyKey: string;     // i18n key
  points: number;
  /** Optional interpolation vars passed to t() for headline + body */
  headlineVars?: Record<string, string | number>;
  bodyVars?: Record<string, string | number>;
};

type State = {
  current: AhaEvent | null;
  push: (e: AhaEvent | null | undefined) => void;
  clear: () => void;
};

export const useAhaBus = create<State>((set, get) => ({
  current: null,
  push: (e) => {
    if (!e) return;
    if (get().current) return; // BRD §FR-E.05: max 1 aha per session window
    set({ current: e });
  },
  clear: () => set({ current: null }),
}));
