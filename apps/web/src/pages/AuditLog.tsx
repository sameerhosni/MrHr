import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api.js';

type Event = {
  _id: string;
  seq: number;
  actorId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  hash: string;
  prevHash: string | null;
  at: string;
};

type Verify = { valid: boolean; brokenAtSeq: number | null; total: number };

const KIND_FILTERS: { label: string; prefix: string }[] = [
  { label: 'All', prefix: '' },
  { label: 'Auth', prefix: 'auth.' },
  { label: 'Attendance', prefix: 'attendance.' },
  { label: 'Requests', prefix: 'request.' },
  { label: 'Biometrics', prefix: 'biometric.' },
  { label: 'Invites', prefix: 'invite.' },
  { label: 'Reports', prefix: 'report.' },
  { label: 'Company', prefix: 'company.' },
];

/**
 * BRD §FR-J.03 — Admin / compliance viewer for the tamper-evident audit chain.
 */
export default function AuditLog() {
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(100);

  const { data, isLoading } = useQuery({
    queryKey: ['audit', limit],
    queryFn: () => api<{ items: Event[] }>(`/api/audit?limit=${limit}`),
    refetchInterval: 30_000,
  });

  const verify = useQuery({
    queryKey: ['audit-verify'],
    queryFn: () => api<Verify>('/api/audit/verify'),
  });

  const items = useMemo(() => {
    let out = data?.items ?? [];
    if (filter) out = out.filter((e) => e.action.startsWith(filter));
    if (search) {
      const s = search.toLowerCase();
      out = out.filter(
        (e) =>
          e.action.toLowerCase().includes(s) ||
          (e.targetType ?? '').toLowerCase().includes(s) ||
          (e.targetId ?? '').toLowerCase().includes(s) ||
          JSON.stringify(e.metadata ?? {}).toLowerCase().includes(s),
      );
    }
    return out;
  }, [data?.items, filter, search]);

  function exportCsv() {
    const header = 'seq,at,action,actorId,targetType,targetId,ip,hash';
    const lines = items.map((e) =>
      [
        e.seq,
        e.at,
        e.action,
        e.actorId ?? '',
        e.targetType ?? '',
        e.targetId ?? '',
        e.ip ?? '',
        e.hash,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    const csv = '﻿' + [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `availo-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Audit log</h1>
          <p className="text-sm text-ink-muted">
            Tamper-evident hash chain · BRD §19.4. Every mutation captured.
          </p>
        </div>
        <ChainStatus verify={verify.data} loading={verify.isLoading} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {KIND_FILTERS.map((f) => (
            <button
              key={f.label}
              onClick={() => setFilter(f.prefix)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                filter === f.prefix ? 'bg-brand text-white' : 'bg-white border border-surface-sunken text-ink-muted'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search action, target, metadata…"
          className="flex-1 min-w-[200px] rounded-xl border border-surface-sunken px-3 py-2 text-sm"
        />
        <select
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
          className="rounded-xl border border-surface-sunken px-3 py-2 text-sm bg-white"
        >
          <option value={50}>Latest 50</option>
          <option value={100}>Latest 100</option>
          <option value={200}>Latest 200</option>
        </select>
        <button
          onClick={exportCsv}
          disabled={items.length === 0}
          className="rounded-xl border border-surface-sunken px-3 py-2 text-sm font-medium disabled:opacity-40"
        >
          Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt">
            <tr>
              <th className="text-left px-4 py-2 w-16">Seq</th>
              <th className="text-left px-4 py-2 w-40">Time (UTC)</th>
              <th className="text-left px-4 py-2">Action</th>
              <th className="text-left px-4 py-2">Target</th>
              <th className="text-left px-4 py-2">Actor</th>
              <th className="text-left px-4 py-2">Hash</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="text-center text-ink-subtle py-6 text-sm">
                  Loading…
                </td>
              </tr>
            )}
            {!isLoading && items.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-ink-subtle py-6 text-sm">
                  No matching events.
                </td>
              </tr>
            )}
            {items.map((e) => (
              <tr key={e._id} className="border-t border-surface-sunken hover:bg-surface-alt/40 align-top">
                <td className="px-4 py-2 text-ink-subtle font-mono text-xs">{e.seq}</td>
                <td className="px-4 py-2 font-mono text-xs">{new Date(e.at).toISOString().replace('T', ' ').slice(0, 19)}</td>
                <td className="px-4 py-2">
                  <span className="font-mono text-xs">{e.action}</span>
                  {Object.keys(e.metadata ?? {}).length > 0 && (
                    <pre className="text-[10px] text-ink-subtle mt-1 max-w-md overflow-hidden whitespace-pre-wrap">
                      {JSON.stringify(e.metadata, null, 2).slice(0, 200)}
                    </pre>
                  )}
                </td>
                <td className="px-4 py-2 font-mono text-[10px]">
                  {e.targetType ? `${e.targetType}:${(e.targetId ?? '').slice(-6)}` : '—'}
                </td>
                <td className="px-4 py-2 font-mono text-[10px]">
                  {e.actorId ? e.actorId.slice(-6) : 'system'}
                </td>
                <td className="px-4 py-2 font-mono text-[10px] text-ink-subtle">{e.hash.slice(0, 10)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ChainStatus({ verify, loading }: { verify?: Verify; loading: boolean }) {
  if (loading) {
    return <div className="text-sm text-ink-muted">Verifying chain…</div>;
  }
  if (!verify) return null;
  if (verify.valid) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-green-50 border border-green-200 px-3 py-2 text-sm">
        <ShieldCheck size={16} className="text-green-700" />
        <span className="text-green-800 font-medium">Chain valid</span>
        <span className="text-green-700">· {verify.total} events</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm">
      <ShieldAlert size={16} className="text-red-700" />
      <span className="text-red-800 font-medium">Chain broken at seq {verify.brokenAtSeq}</span>
    </div>
  );
}
