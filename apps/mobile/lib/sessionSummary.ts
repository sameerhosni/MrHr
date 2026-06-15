import { create } from 'zustand';

/**
 * Tiny in-memory store passed from checkout → /session-summary.
 * Lives only for the brief window between the network response and
 * the user dismissing the summary screen.
 */
export type SessionSummaryData = {
  shiftName: string | null;
  pointsEarned: number;
  durationMinutes: number | null;
  checkInAt: string | null;
  checkOutAt: string | null;
  verification: 'fingerprint' | 'face' | 'voice' | 'pin' | null;
  totalPoints: number | null;
  milestoneLabel: string | null;
};

type State = {
  current: SessionSummaryData | null;
  set: (s: SessionSummaryData) => void;
  clear: () => void;
};

export const useSessionSummary = create<State>((set) => ({
  current: null,
  set: (s) => set({ current: s }),
  clear: () => set({ current: null }),
}));
