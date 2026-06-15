import { create } from 'zustand';
import type { AuthUser } from '@availo/shared';

type AuthState = {
  user: AuthUser | null;
  setSession: (u: AuthUser, access: string, refresh: string) => void;
  setAccessToken: (access: string) => void;
  clear: () => void;
  hydrate: () => void;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  setSession: (user, access, refresh) => {
    localStorage.setItem('availo_access', access);
    localStorage.setItem('availo_refresh', refresh);
    localStorage.setItem('availo_user', JSON.stringify(user));
    set({ user });
  },
  setAccessToken: (access) => {
    localStorage.setItem('availo_access', access);
  },
  clear: () => {
    localStorage.removeItem('availo_access');
    localStorage.removeItem('availo_refresh');
    localStorage.removeItem('availo_user');
    set({ user: null });
  },
  hydrate: () => {
    const raw = localStorage.getItem('availo_user');
    if (raw) set({ user: JSON.parse(raw) });
  },
}));
