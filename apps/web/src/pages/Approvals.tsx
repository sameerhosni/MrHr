import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { TeamFilter } from '../components/TeamFilter.js';

type Req = {
  _id: string;
  type: string;
  payload: any;
  createdAt: string;
  userId: { name: string; email: string; teamId?: string };
};

export default function Approvals() {
  const qc = useQueryClient();
  const [teamId, setTeamId] = useState('');
  const { data } = useQuery({
    queryKey: ['pending', teamId],
    queryFn: () => api<{ items: Req[] }>(`/api/requests/pending${teamId ? `?teamId=${teamId}` : ''}`),
    refetchInterval: 15000,
  });

  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' }) =>
      api(`/api/requests/${id}/decide`, { method: 'POST', body: JSON.stringify({ action }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pending'] }),
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Pending Approvals</h1>
          <p className="text-sm text-ink-muted">{items.length} request{items.length === 1 ? '' : 's'} pending</p>
        </div>
        <TeamFilter value={teamId} onChange={setTeamId} />
      </div>
      <div className="space-y-3">
        {items.map((r) => (
          <div key={r._id} className="bg-white rounded-2xl shadow p-5 flex items-center justify-between">
            <div>
              <div className="font-semibold capitalize">{r.type.replace('_', ' ')}</div>
              <div className="text-sm text-ink-muted">
                {r.userId?.name} &middot; {new Date(r.createdAt).toLocaleString()}
              </div>
              <pre className="text-xs mt-2 bg-surface-alt rounded-lg p-2">{JSON.stringify(r.payload, null, 2)}</pre>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => decide.mutate({ id: r._id, action: 'reject' })}
                className="px-4 py-2 rounded-xl border border-red-200 text-red-600 text-sm font-medium"
              >
                Reject
              </button>
              <button
                onClick={() => decide.mutate({ id: r._id, action: 'approve' })}
                className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold"
              >
                Approve
              </button>
            </div>
          </div>
        ))}
        {!items.length && <p className="text-ink-subtle">No pending requests.</p>}
      </div>
    </div>
  );
}
