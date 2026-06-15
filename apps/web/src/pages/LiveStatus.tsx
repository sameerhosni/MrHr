import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQuery } from '@tanstack/react-query';
import { api, currentAccessToken } from '../lib/api.js';
import { TeamFilter } from '../components/TeamFilter.js';

const BASE = import.meta.env.VITE_API_URL ?? '';

type LiveRes = { stats: any; activeList: any[] };

export default function LiveStatus() {
  const [teamId, setTeamId] = useState('');
  const { data, refetch } = useQuery({
    queryKey: ['live', teamId],
    queryFn: () => api<LiveRes>(`/api/dashboard/live${teamId ? `?teamId=${teamId}` : ''}`),
  });
  const [events, setEvents] = useState<string[]>([]);

  useEffect(() => {
    const token = currentAccessToken();
    if (!token) return;
    const socket: Socket = io(BASE, { auth: { token } });
    socket.on('attendance:check-in', (p) => {
      setEvents((prev) => [`check-in: ${JSON.stringify(p)}`, ...prev].slice(0, 30));
      void refetch();
    });
    socket.on('attendance:check-out', (p) => {
      setEvents((prev) => [`check-out: ${JSON.stringify(p)}`, ...prev].slice(0, 30));
      void refetch();
    });
    return () => {
      socket.disconnect();
    };
  }, [refetch]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Live Status</h1>
          <p className="text-sm text-ink-muted">Monitor active check-ins by team.</p>
        </div>
        <TeamFilter value={teamId} onChange={setTeamId} />
      </div>
      <div className="bg-white rounded-2xl shadow p-5">
        <div className="font-semibold mb-3">Active employees ({data?.activeList.length ?? 0})</div>
        {data?.activeList.map((a: any) => (
          <div key={a._id} className="flex justify-between py-1.5 text-sm border-b last:border-0 border-surface-sunken">
            <span>{a.userId?.name ?? a.userId}</span>
            <span className="text-ink-subtle">checked in {new Date(a.checkInAt).toLocaleTimeString()}</span>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl shadow p-5">
        <div className="font-semibold mb-2">Realtime events</div>
        {events.length === 0 ? (
          <div className="text-ink-subtle text-sm">Waiting for events\u2026</div>
        ) : (
          <ul className="text-xs font-mono space-y-1">
            {events.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
