import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../stores/auth.js';
import {
  LayoutDashboard,
  CheckSquare,
  Radio,
  MessageSquare,
  LogOut,
  UserPlus,
  FileDown,
  Users,
  Trophy,
  Settings as SettingsIcon,
  ShieldCheck,
} from 'lucide-react';

const nav = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/teams', label: 'Teams', icon: Users },
  { to: '/approvals', label: 'Approvals', icon: CheckSquare },
  { to: '/live', label: 'Live Status', icon: Radio },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/invites', label: 'Bulk Invite', icon: UserPlus },
  { to: '/reports', label: 'Reports', icon: FileDown },
  { to: '/whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { to: '/audit', label: 'Audit log', icon: ShieldCheck, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, adminOnly: true },
];

export default function DashboardLayout() {
  const { user, clear } = useAuth();
  return (
    <div className="min-h-full grid grid-cols-[240px_1fr]">
      <aside className="bg-white border-r border-surface-sunken p-4 flex flex-col gap-2">
        <div className="px-2 py-4">
          <div className="text-xl font-bold text-brand">Availo</div>
          <div className="text-xs text-ink-subtle">{user?.name}</div>
        </div>
        {nav
          .filter((n) => !n.adminOnly || user?.role === 'admin')
          .map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium ${
                  isActive ? 'bg-brand-light text-brand' : 'text-ink-muted hover:bg-surface-alt'
                }`
              }
            >
              <n.icon size={18} />
              {n.label}
            </NavLink>
          ))}
        <button
          onClick={clear}
          className="mt-auto flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-ink-muted hover:bg-surface-alt"
        >
          <LogOut size={18} /> Sign out
        </button>
      </aside>
      <main className="p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
