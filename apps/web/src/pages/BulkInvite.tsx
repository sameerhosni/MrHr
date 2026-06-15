import { useState, useMemo } from 'react';
import { api, downloadApi } from '../lib/api.js';
import { parseInvitesCsv } from '../lib/csv.js';

type RowResult = { index: number; ok: boolean; inviteId?: string; token?: string; error?: string };
type BulkResponse = { submitted: number; created: number; results: RowResult[] };
type ClientIssue = { kind: 'error' | 'warning'; field: string; message: string };

const BASE = import.meta.env.VITE_API_URL ?? '';
const BULK_MAX = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d[\d\s()-]{6,}$/;

const SAMPLE = `fullName,email,phone,role,department,shiftStartTime,shiftEndTime,scheduledFor
Ahmed Al-Saeed,ahmed@example.com,,employee,Sales,09:00,17:00,
Faisal Khan,faisal@example.com,+966500000000,employee,Warehouse,22:00,06:00,2026-05-01T09:00:00Z`;

/**
 * Per-row validation done in the browser BEFORE we ever call the API.
 * Keeps a dirty CSV from burning rate limit + makes the result table immediately useful.
 */
function validateRow(row: Record<string, string>): ClientIssue[] {
  const issues: ClientIssue[] = [];
  const email = (row.email ?? '').trim();
  const phone = (row.phone ?? '').trim();
  const role = (row.role ?? 'employee').trim().toLowerCase();
  const scheduledFor = (row.scheduledFor ?? '').trim();

  if (!email) issues.push({ kind: 'error', field: 'email', message: 'email required' });
  else if (!EMAIL_RE.test(email)) issues.push({ kind: 'error', field: 'email', message: 'bad email format' });

  if (phone && !PHONE_RE.test(phone))
    issues.push({ kind: 'warning', field: 'phone', message: 'phone format unusual' });

  if (role && !['employee', 'manager'].includes(role))
    issues.push({ kind: 'error', field: 'role', message: `role must be employee or manager` });

  if (scheduledFor) {
    const d = new Date(scheduledFor);
    if (Number.isNaN(d.getTime())) {
      issues.push({ kind: 'error', field: 'scheduledFor', message: 'bad ISO 8601 date' });
    } else if (d.getTime() < Date.now() - 60_000) {
      issues.push({ kind: 'error', field: 'scheduledFor', message: 'scheduledFor is in the past' });
    }
  }

  return issues;
}

export default function BulkInvite() {
  const [text, setText] = useState(SAMPLE);
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<BulkResponse | null>(null);
  const [topError, setTopError] = useState<string | null>(null);

  const parsed = useMemo(() => {
    try {
      return parseInvitesCsv(text);
    } catch {
      return { headers: [], rows: [] };
    }
  }, [text]);

  const validation = useMemo(
    () => parsed.rows.map((r) => validateRow(r as Record<string, string>)),
    [parsed.rows],
  );
  const errorCount = validation.filter((v) => v.some((i) => i.kind === 'error')).length;
  const tooMany = parsed.rows.length > BULK_MAX;

  // Detect duplicate emails inside the CSV itself.
  const dupEmailIndexes = useMemo(() => {
    const counts = new Map<string, number[]>();
    parsed.rows.forEach((r, i) => {
      const k = (r.email ?? '').trim().toLowerCase();
      if (!k) return;
      if (!counts.has(k)) counts.set(k, []);
      counts.get(k)!.push(i);
    });
    const dups = new Set<number>();
    counts.forEach((idxs) => {
      if (idxs.length > 1) idxs.forEach((i) => dups.add(i));
    });
    return dups;
  }, [parsed.rows]);

  async function downloadTemplate() {
    const res = await downloadApi(`${BASE}/api/invites/template.csv`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'availo-invites-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submit() {
    setTopError(null);
    setResponse(null);
    if (parsed.rows.length === 0) {
      setTopError('No rows parsed — paste a CSV with headers first');
      return;
    }
    if (tooMany) {
      setTopError(`Max ${BULK_MAX} rows per batch`);
      return;
    }
    if (errorCount > 0) {
      setTopError(`${errorCount} row${errorCount === 1 ? '' : 's'} have errors — fix them before sending`);
      return;
    }
    setBusy(true);
    try {
      const r = await api<BulkResponse>('/api/invites/bulk', {
        method: 'POST',
        body: JSON.stringify({ rows: parsed.rows }),
      });
      setResponse(r);
    } catch (e: any) {
      setTopError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <h1 className="text-2xl font-bold">Bulk invite</h1>
      <p className="text-ink-muted text-sm">
        Paste up to {BULK_MAX} rows. Required: <code>email</code>. Optional: fullName, phone, role
        (employee/manager), department, shiftStartTime, shiftEndTime, scheduledFor (ISO 8601, future-dated).
      </p>

      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={downloadTemplate}
          className="rounded-xl border border-surface-sunken px-4 py-2 text-sm font-medium"
        >
          Download template CSV
        </button>
        <Pill ok>{parsed.rows.length} row{parsed.rows.length === 1 ? '' : 's'} parsed</Pill>
        {errorCount > 0 && <Pill error>{errorCount} with errors</Pill>}
        {dupEmailIndexes.size > 0 && (
          <Pill warning>{dupEmailIndexes.size} duplicate{dupEmailIndexes.size === 1 ? '' : 's'} in CSV</Pill>
        )}
        {tooMany && <Pill error>over the {BULK_MAX} cap</Pill>}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        spellCheck={false}
        className="w-full rounded-2xl border border-surface-sunken bg-white p-4 font-mono text-xs"
      />

      {topError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {topError}
        </div>
      )}

      <button
        onClick={submit}
        disabled={busy || parsed.rows.length === 0 || tooMany || errorCount > 0}
        className="bg-brand text-white rounded-xl px-5 py-2.5 font-semibold disabled:opacity-50"
      >
        {busy ? 'Sending…' : `Send ${parsed.rows.length} invite${parsed.rows.length === 1 ? '' : 's'}`}
      </button>

      {/* Preview + per-row validation table */}
      {parsed.rows.length > 0 && (
        <div className="bg-white rounded-2xl shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr>
                <th className="text-left px-4 py-2">#</th>
                <th className="text-left px-4 py-2">Email</th>
                <th className="text-left px-4 py-2">Name</th>
                <th className="text-left px-4 py-2">Role</th>
                <th className="text-left px-4 py-2">Scheduled</th>
                <th className="text-left px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {parsed.rows.slice(0, 50).map((r, i) => {
                const issues = validation[i] ?? [];
                const result = response?.results.find((x) => x.index === i);
                const dup = dupEmailIndexes.has(i);
                const hasError = issues.some((x) => x.kind === 'error') || dup;
                return (
                  <tr
                    key={i}
                    className={`border-t border-surface-sunken ${hasError ? 'bg-red-50/50' : ''}`}
                  >
                    <td className="px-4 py-2 text-ink-subtle">{i + 1}</td>
                    <td className="px-4 py-2">
                      {r.email ? (
                        <span className={hasError ? 'text-red-700' : ''}>{r.email}</span>
                      ) : (
                        <span className="text-red-600">—</span>
                      )}
                      {dup && <div className="text-xs text-amber-700">duplicate in CSV</div>}
                    </td>
                    <td className="px-4 py-2">{r.fullName ?? ''}</td>
                    <td className="px-4 py-2">{r.role ?? 'employee'}</td>
                    <td className="px-4 py-2 text-xs">{r.scheduledFor ?? '—'}</td>
                    <td className="px-4 py-2">
                      {issues.length > 0 ? (
                        <div className="space-y-0.5">
                          {issues.map((x, k) => (
                            <div
                              key={k}
                              className={`text-xs ${x.kind === 'error' ? 'text-red-600' : 'text-amber-700'}`}
                            >
                              {x.field}: {x.message}
                            </div>
                          ))}
                        </div>
                      ) : !result ? (
                        <span className="text-ink-subtle text-xs">ready</span>
                      ) : result.ok ? (
                        <span className="text-green-600 text-xs font-medium">sent</span>
                      ) : (
                        <span className="text-red-600 text-xs">{result.error}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {parsed.rows.length > 50 && (
                <tr>
                  <td colSpan={6} className="text-center text-ink-subtle py-2 text-xs">
                    + {parsed.rows.length - 50} more rows…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {response && (
        <div className="rounded-2xl bg-surface-alt p-4 text-sm">
          <strong>{response.created}</strong> of {response.submitted} sent successfully.
          {response.submitted - response.created > 0 && (
            <> {response.submitted - response.created} failed — see status column above.</>
          )}
        </div>
      )}
    </div>
  );
}

function Pill({
  ok,
  warning,
  error,
  children,
}: {
  ok?: boolean;
  warning?: boolean;
  error?: boolean;
  children: React.ReactNode;
}) {
  const cls = error
    ? 'bg-red-100 text-red-700'
    : warning
      ? 'bg-amber-100 text-amber-700'
      : ok
        ? 'bg-surface-alt text-ink-muted'
        : 'bg-gray-100 text-ink-muted';
  return <span className={`text-xs px-2 py-1 rounded-md ${cls}`}>{children}</span>;
}
