import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Edit2, Loader2, Plus, RefreshCw, Users, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../stores/auth.js';

type Manager = {
  id: string;
  name: string;
  email: string;
  role: 'manager' | 'admin';
};

type Team = {
  _id: string;
  name: string;
  nameEn?: string;
  description?: string;
  managerId?: string | null;
  manager?: { _id: string; name: string; email: string } | null;
  color: string;
  order: number;
  active: boolean;
  memberCount: number;
};

type TeamStats = {
  teamId: string;
  memberCount: number;
  onTimeToday: number;
  absentToday: number;
  activeNow: number;
  avgPoints: number;
  streakAvg: number;
};

type TeamForm = {
  name: string;
  nameEn: string;
  description: string;
  managerId: string;
  color: string;
  order: string;
};

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#6366F1'];
const DEFAULT_COLOR = '#3B82F6';

const emptyForm: TeamForm = {
  name: '',
  nameEn: '',
  description: '',
  managerId: '',
  color: DEFAULT_COLOR,
  order: '',
};

export default function Teams() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [includeInactive, setIncludeInactive] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [topError, setTopError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';
  const teamsQuery = useQuery({
    queryKey: ['teams', includeInactive],
    queryFn: () => api<{ items: Team[] }>(`/api/teams${includeInactive ? '?includeInactive=true' : ''}`),
  });
  const statsQuery = useQuery({
    queryKey: ['teams', 'stats'],
    queryFn: () => api<{ items: TeamStats[] }>('/api/teams/stats'),
  });
  const managersQuery = useQuery({
    queryKey: ['teams', 'managers'],
    queryFn: () => api<{ items: Manager[] }>('/api/teams/managers'),
  });

  const statsByTeam = useMemo(
    () => new Map((statsQuery.data?.items ?? []).map((item) => [item.teamId, item])),
    [statsQuery.data?.items],
  );
  const teams = teamsQuery.data?.items ?? [];
  const activeTeams = teams.filter((team) => team.active);
  const totalMembers = teams.reduce((sum, team) => sum + (team.memberCount ?? 0), 0);
  const activeNow = statsQuery.data?.items.reduce((sum, team) => sum + team.activeNow, 0) ?? 0;

  const archive = useMutation({
    mutationFn: (team: Team) => api(`/api/teams/${team._id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setTopError(null);
      void qc.invalidateQueries({ queryKey: ['teams'] });
    },
    onError: (err: Error) => setTopError(err.message),
  });

  function closeModal() {
    setEditing(null);
    setShowCreate(false);
  }

  function confirmArchive(team: Team) {
    const ok = window.confirm(`Archive ${team.name}? Employees must be reassigned before archiving.`);
    if (ok) archive.mutate(team);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Teams</h1>
          <p className="text-sm text-ink-muted">Manage team structure, managers, colors, and status.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              void teamsQuery.refetch();
              void statsQuery.refetch();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-surface-sunken bg-white px-4 py-2 text-sm font-medium text-ink-muted hover:bg-surface-alt"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          {isAdmin && (
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white"
            >
              <Plus size={16} />
              Create Team
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <SummaryTile label="Total teams" value={teams.length} />
        <SummaryTile label="Active teams" value={activeTeams.length} accent="text-brand" />
        <SummaryTile label="Members" value={totalMembers} />
        <SummaryTile label="Active now" value={activeNow} accent="text-green-600" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(event) => setIncludeInactive(event.target.checked)}
            className="h-4 w-4 rounded border-surface-sunken"
          />
          Show archived teams
        </label>
        {(teamsQuery.isLoading || statsQuery.isLoading) && (
          <span className="inline-flex items-center gap-2 text-sm text-ink-subtle">
            <Loader2 size={16} className="animate-spin" />
            Loading
          </span>
        )}
      </div>

      {topError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{topError}</div>
      )}

      {teams.length === 0 && !teamsQuery.isLoading ? (
        <div className="rounded-2xl border border-dashed border-surface-sunken bg-white p-8 text-center">
          <Users className="mx-auto text-ink-subtle" size={36} />
          <div className="mt-3 font-semibold">No teams yet</div>
          <p className="mt-1 text-sm text-ink-muted">Create your first team to organize employees.</p>
          {isAdmin && (
            <button
              onClick={() => setShowCreate(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white"
            >
              <Plus size={16} />
              Create Team
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => (
            <TeamCard
              key={team._id}
              team={team}
              stats={statsByTeam.get(team._id)}
              canEdit={isAdmin || team.managerId === user?.id}
              canArchive={isAdmin && team.active}
              onEdit={() => setEditing(team)}
              onArchive={() => confirmArchive(team)}
              archiving={archive.isPending}
            />
          ))}
        </div>
      )}

      {(showCreate || editing) && (
        <TeamModal
          team={editing}
          managers={managersQuery.data?.items ?? []}
          isAdmin={isAdmin}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            void qc.invalidateQueries({ queryKey: ['teams'] });
          }}
        />
      )}
    </div>
  );
}

function SummaryTile({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow">
      <div className="text-sm text-ink-muted">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${accent ?? ''}`}>{value}</div>
    </div>
  );
}

function TeamCard({
  team,
  stats,
  canEdit,
  canArchive,
  archiving,
  onEdit,
  onArchive,
}: {
  team: Team;
  stats?: TeamStats;
  canEdit: boolean;
  canArchive: boolean;
  archiving: boolean;
  onEdit: () => void;
  onArchive: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow">
      <div className="h-2" style={{ backgroundColor: team.color }} />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-bold">{team.name}</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  team.active ? 'bg-green-50 text-green-700' : 'bg-surface-alt text-ink-subtle'
                }`}
              >
                {team.active ? 'Active' : 'Archived'}
              </span>
            </div>
            {team.nameEn && <div className="mt-0.5 text-sm text-ink-muted">{team.nameEn}</div>}
            {team.description && <p className="mt-3 line-clamp-2 text-sm text-ink-muted">{team.description}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {canEdit && (
              <button
                onClick={onEdit}
                title="Edit team"
                className="rounded-lg p-2 text-ink-muted hover:bg-surface-alt hover:text-brand"
              >
                <Edit2 size={16} />
              </button>
            )}
            {canArchive && (
              <button
                onClick={onArchive}
                disabled={archiving}
                title="Archive team"
                className="rounded-lg p-2 text-ink-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                <Archive size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-surface-alt p-3">
          <div className="text-xs text-ink-subtle">Manager</div>
          <div className="mt-1 font-medium">{team.manager?.name ?? 'Unassigned'}</div>
          {team.manager?.email && <div className="text-xs text-ink-muted">{team.manager.email}</div>}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <Metric label="Members" value={team.memberCount ?? stats?.memberCount ?? 0} />
          <Metric label="On time" value={stats?.onTimeToday ?? 0} accent="text-green-600" />
          <Metric label="Avg streak" value={stats?.streakAvg ?? 0} />
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div>
      <div className={`text-2xl font-bold ${accent ?? ''}`}>{value}</div>
      <div className="text-xs text-ink-subtle">{label}</div>
    </div>
  );
}

function TeamModal({
  team,
  managers,
  isAdmin,
  onClose,
  onSaved,
}: {
  team: Team | null;
  managers: Manager[];
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<TeamForm>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(
      team
        ? {
            name: team.name,
            nameEn: team.nameEn ?? '',
            description: team.description ?? '',
            managerId: team.managerId ?? '',
            color: team.color ?? DEFAULT_COLOR,
            order: team.order ? String(team.order) : '',
          }
        : emptyForm,
    );
  }, [team]);

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      team
        ? api(`/api/teams/${team._id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : api('/api/teams', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: onSaved,
    onError: (err: Error) => setError(err.message),
  });

  function update<K extends keyof TeamForm>(key: K, value: TeamForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      nameEn: form.nameEn.trim() || undefined,
      description: form.description.trim() || undefined,
      color: form.color,
      order: form.order.trim() ? Number(form.order) : undefined,
    };
    if (isAdmin) {
      payload.managerId = form.managerId || undefined;
    }
    save.mutate(payload);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-surface-sunken px-6 py-4">
          <div>
            <h2 className="text-lg font-bold">{team ? 'Edit Team' : 'Create Team'}</h2>
            <p className="text-sm text-ink-muted">Set name, manager, display order, and color.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-ink-muted hover:bg-surface-alt" title="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-6">
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Team Name">
              <input
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                required
                maxLength={50}
                className="w-full rounded-xl border border-surface-sunken px-3 py-2 text-sm"
              />
            </Field>
            <Field label="English Name">
              <input
                value={form.nameEn}
                onChange={(event) => update('nameEn', event.target.value)}
                maxLength={50}
                className="w-full rounded-xl border border-surface-sunken px-3 py-2 text-sm"
              />
            </Field>
          </div>

          <Field label="Description">
            <textarea
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              maxLength={200}
              rows={3}
              className="w-full rounded-xl border border-surface-sunken px-3 py-2 text-sm"
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Manager">
              <select
                value={form.managerId}
                onChange={(event) => update('managerId', event.target.value)}
                disabled={!isAdmin}
                className="w-full rounded-xl border border-surface-sunken px-3 py-2 text-sm disabled:bg-surface-alt"
              >
                <option value="">Unassigned</option>
                {managers.map((manager) => (
                  <option key={manager.id} value={manager.id}>
                    {manager.name} ({manager.role})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Display Order">
              <input
                value={form.order}
                onChange={(event) => update('order', event.target.value)}
                type="number"
                min={0}
                className="w-full rounded-xl border border-surface-sunken px-3 py-2 text-sm"
              />
            </Field>
          </div>

          <Field label="Color">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => update('color', color)}
                  title={color}
                  className={`h-9 w-9 rounded-full border-2 ${
                    form.color === color ? 'border-ink ring-2 ring-brand/30' : 'border-white'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </Field>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-surface-sunken px-4 py-2 text-sm font-medium text-ink-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={save.isPending || !form.name.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {save.isPending && <Loader2 size={16} className="animate-spin" />}
              {team ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink-muted">{label}</span>
      {children}
    </label>
  );
}
