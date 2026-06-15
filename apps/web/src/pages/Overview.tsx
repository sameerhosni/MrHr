import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { TeamFilter } from '../components/TeamFilter.js';

type LiveRes = {
  stats: { employeeCount: number; onTime: number; absent: number; active: number };
  activeList: any[];
};

export default function Overview() {
  const [teamId, setTeamId] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['live', teamId],
    queryFn: () => api<LiveRes>(`/api/dashboard/live${teamId ? `?teamId=${teamId}` : ''}`),
    refetchInterval: 15000,
  });

  const stats = data?.stats;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Overview</h1>
          <p className="text-sm text-ink-muted">Company-wide or team-specific attendance snapshot.</p>
        </div>
        <TeamFilter value={teamId} onChange={setTeamId} />
      </div>
      <div className="grid grid-cols-4 gap-4">
        <Stat label="Employees" value={stats?.employeeCount ?? '\u2014'} />
        <Stat label="On-time today" value={stats?.onTime ?? '\u2014'} accent="text-green-600" />
        <Stat label="Absent today" value={stats?.absent ?? '\u2014'} accent="text-red-600" />
        <Stat label="Active now" value={stats?.active ?? '\u2014'} accent="text-brand" />
      </div>
      {isLoading && <p className="text-ink-subtle text-sm">Loading\u2026</p>}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: any; accent?: string }) {
  return (
    <div className="bg-white rounded-2xl shadow p-5">
      <div className="text-sm text-ink-muted">{label}</div>
      <div className={`text-3xl font-bold mt-1 ${accent ?? ''}`}>{value}</div>
    </div>
  );
}
