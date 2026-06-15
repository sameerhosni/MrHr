import { create } from 'zustand';

/**
 * Pending streak-share modal queue. Pushed when the server awards a
 * streak milestone (3 / 7 / 14 / 30 / 60 / 100 day). The host modal in
 * _layout.tsx waits for the aha-moment modal to dismiss, then shows the
 * shareable streak card. One at a time — calling push while a previous
 * streak is still pending replaces it.
 */

export type StreakShareData = {
  streak: number;
  userName: string;
};

type State = {
  current: StreakShareData | null;
  push: (s: StreakShareData) => void;
  clear: () => void;
};

export const useStreakBus = create<State>((set) => ({
  current: null,
  push: (s) => set({ current: s }),
  clear: () => set({ current: null }),
}));

/** Map of server milestone keys → the streak day count that triggered it. */
const STREAK_KEY_TO_DAYS: Record<string, number> = {
  three_day_streak: 3,
  five_day_streak: 5,
  seven_day_streak: 7,
  fourteen_day_streak: 14,
  thirty_day_streak: 30,
  sixty_day_streak: 60,
  hundred_day_streak: 100,
};

export function streakDaysForKey(key: string | undefined | null): number | null {
  if (!key) return null;
  return STREAK_KEY_TO_DAYS[key] ?? null;
}
