import { create } from 'zustand';

type Milestone = { key: string; label: string; points: number };

type State = {
  current: Milestone | null;
  enqueue: (m: Milestone | null | undefined) => void;
  clear: () => void;
};

export const useMilestoneBus = create<State>((set) => ({
  current: null,
  enqueue: (m) => {
    if (!m || !m.points) return;
    set({ current: m });
  },
  clear: () => set({ current: null }),
}));
