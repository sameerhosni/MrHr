import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Medal, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { TeamFilter } from '../components/TeamFilter.js';

type Period = 'week' | 'month' | 'all';
type View = 'individual' | 'team';

type RankedUser = {
  rank: number;
  userId: string;
  initials: string;
  name: string | null;
  role: string;
  streakDays: number;
  badge: string;
  points: number;
  team?: { id: string; name: string; nameEn?: string; color: string } | null;
  isMe: boolean;
};

type TeamRank = {
  teamId: string | null;
  name: string;
  nameEn?: string;
  color: string;
  totalDelta: number;
  memberCount: number;
  avgDelta: number;
};

type LeaderResponse =
  | { period: Period; view: 'individual'; teamId?: string | null; ranked: RankedUser[]; podium: RankedUser[]; me: RankedUser | null }
  | { period: Period; view: 'team'; teams: TeamRank[] };

export default function Leaderboard() {
  const [period, setPeriod] = useState<Period>('week');
  const [view, setView] = useState<View>('individual');
  const [teamId, setTeamId] = useState('');

  const params = new URLSearchParams({ period, view });
  if (teamId) params.set('teamId', teamId);

  const { data, isLoading } = useQuery({
    queryKey: ['leaderboard', period, view, teamId],
    queryFn: () => api<LeaderResponse>(`/api/leaderboard?${params.toString()}`),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Leaderboard</h1>
          <p className="text-sm text-ink-muted">Compare individual performance and team averages.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Segmented
            label="Period"
            value={period}
            onChange={(value) => setPeriod(value as Period)}
            options={[
              ['week', 'Week'],
              ['month', 'Month'],
              ['all', 'All'],
            ]}
          />
          <Segmented
            label="View"
            value={view}
            onChange={(value) => setView(value as View)}
            options={[
              ['individual', 'Individual'],
              ['team', 'Teams'],
            ]}
          />
          <TeamFilter value={teamId} onChange={setTeamId} />
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl bg-white p-6 text-sm text-ink-subtle shadow">Loading leaderboard...</div>
      ) : data?.view === 'team' ? (
        <TeamBoard teams={data.teams} />
      ) : (
        <IndividualBoard rows={data?.ranked ?? []} />
      )}
    </div>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <div className="mb-1 text-sm font-medium text-ink-muted">{label}</div>
      <div className="flex overflow-hidden rounded-xl border border-surface-sunken bg-white">
        {options.map(([id, text]) => (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`px-3 py-2 text-sm font-medium ${value === id ? 'bg-brand text-white' : 'text-ink-muted hover:bg-surface-alt'}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function IndividualBoard({ rows }: { rows: RankedUser[] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow">
      <div className="border-b border-surface-sunken px-5 py-4">
        <div className="flex items-center gap-2 font-semibold">
          <Award size={18} className="text-brand" />
          Individual rankings
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-sm text-ink-subtle">No leaderboard data for this filter.</div>
      ) : (
        <div className="divide-y divide-surface-sunken">
          {rows.map((row) => (
            <div key={row.userId} className="grid grid-cols-[56px_1fr_auto] items-center gap-4 px-5 py-4">
              <Rank rank={row.rank} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-semibold">{row.name ?? row.initials}</div>
                  {row.isMe && <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand">You</span>}
                  {row.team && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-alt px-2 py-0.5 text-xs text-ink-muted">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: row.team.color }} />
                      {row.team.nameEn ?? row.team.name}
                    </span>
                  )}
                </div>
                <div className="text-sm text-ink-muted">
                  {row.role} · {row.streakDays} day streak · {row.badge}
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-brand">{row.points}</div>
                <div className="text-xs text-ink-subtle">points</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TeamBoard({ teams }: { teams: TeamRank[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {teams.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-sm text-ink-subtle shadow">No team leaderboard data for this filter.</div>
      ) : (
        teams.map((team, index) => (
          <div key={team.teamId ?? team.name} className="rounded-2xl bg-white p-5 shadow">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ backgroundColor: team.color }}>
                  <Users size={18} />
                </div>
                <div>
                  <div className="font-bold">{team.nameEn ?? team.name}</div>
                  {team.nameEn && <div className="text-sm text-ink-muted">{team.name}</div>}
                </div>
              </div>
              <Rank rank={index + 1} />
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <Metric label="Avg" value={Math.round(team.avgDelta)} />
              <Metric label="Total" value={team.totalDelta} />
              <Metric label="Members" value={team.memberCount} />
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function Rank({ rank }: { rank: number }) {
  return (
    <div className="flex items-center gap-1 text-brand">
      <Medal size={16} />
      <span className="font-bold">#{rank}</span>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-ink-subtle">{label}</div>
    </div>
  );
}
