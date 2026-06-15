import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, RefreshCw, Check, Shield, CalendarRange } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../stores/auth.js';

type CompanyCode = { code: string; name: string };

type CompanyDoc = {
  _id: string;
  name: string;
  timezone: string;
  workWeek: number[];
  settings: { earlyCheckoutThresholdMinutes: number; defaultLocale: 'ar' | 'en' };
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Common timezones — mostly KSA + GCC; full list bloats the dropdown.
const TIMEZONES = [
  'Asia/Riyadh',
  'Asia/Kuwait',
  'Asia/Bahrain',
  'Asia/Qatar',
  'Asia/Dubai',
  'Asia/Muscat',
  'Asia/Baghdad',
  'Asia/Aden',
  'Africa/Cairo',
  'UTC',
];

/**
 * BRD §FR-B.04 — Company Code management.
 * Admin can view and regenerate the 6-character joining code. Regeneration
 * requires explicit confirmation since it invalidates everyone's pending links.
 */
export default function Settings() {
  const user = useAuth((s) => s.user);
  const isAdmin = user?.role === 'admin';
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['company-code'],
    queryFn: () => api<CompanyCode>('/api/company/code'),
  });

  const [copied, setCopied] = useState(false);
  const [regenStep, setRegenStep] = useState<'idle' | 'confirm'>('idle');
  const [regenError, setRegenError] = useState<string | null>(null);

  const regen = useMutation({
    mutationFn: () => api<{ code: string }>('/api/company/code/regenerate', { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company-code'] });
      setRegenStep('idle');
      setRegenError(null);
    },
    onError: (e: any) => setRegenError(e.message),
  });

  async function copy() {
    if (!data?.code) return;
    try {
      await navigator.clipboard.writeText(data.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-ink-muted">Company-level configuration.</p>
      </div>

      <section className="bg-white rounded-2xl shadow p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield size={18} className="text-brand" />
          <h2 className="font-semibold text-lg">Company joining code</h2>
        </div>
        <p className="text-sm text-ink-muted">
          Employees can join {data?.name ?? 'your company'} during sign-up by entering this 6-character
          code. Share it via WhatsApp, email, or print it on onboarding documents.
        </p>

        <div className="flex items-center gap-3">
          <code className="flex-1 bg-surface-alt rounded-xl px-4 py-3 font-mono text-2xl tracking-[0.3em] text-center">
            {isLoading ? '••••••' : data?.code ?? '—'}
          </code>
          <button
            onClick={copy}
            disabled={!data?.code}
            className="rounded-xl border border-surface-sunken px-4 py-3 text-sm font-medium flex items-center gap-2 disabled:opacity-50"
          >
            {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {isAdmin && (
          <div className="border-t border-surface-sunken pt-4">
            {regenStep === 'idle' ? (
              <button
                onClick={() => setRegenStep('confirm')}
                className="text-sm font-medium text-brand inline-flex items-center gap-2"
              >
                <RefreshCw size={14} /> Regenerate code
              </button>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-3">
                <p className="text-sm text-amber-900">
                  ⚠ Regenerating invalidates the current code immediately. Anyone who hasn't joined yet will
                  need the new code. This action is audit-logged.
                </p>
                {regenError && <p className="text-sm text-red-600">{regenError}</p>}
                <div className="flex gap-2">
                  <button
                    onClick={() => regen.mutate()}
                    disabled={regen.isPending}
                    className="bg-amber-600 text-white rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
                  >
                    {regen.isPending ? 'Regenerating…' : 'Yes, regenerate'}
                  </button>
                  <button
                    onClick={() => {
                      setRegenStep('idle');
                      setRegenError(null);
                    }}
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-muted"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {!isAdmin && (
          <p className="text-xs text-ink-subtle">
            Only admins can regenerate the joining code.
          </p>
        )}
      </section>

      <ScheduleSection canEdit={isAdmin || user?.role === 'manager'} />
    </div>
  );
}

/**
 * BRD §FR-B.03 — Company timezone & work week.
 * Default: Sun–Thu (KSA) and Asia/Riyadh.
 */
function ScheduleSection({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const { data: company } = useQuery({
    queryKey: ['company-me'],
    queryFn: () => api<{ company: CompanyDoc }>('/api/company/me').then((r) => r.company),
  });

  const [timezone, setTimezone] = useState<string>('Asia/Riyadh');
  const [workWeek, setWorkWeek] = useState<number[]>([0, 1, 2, 3, 4]);
  const [earlyMins, setEarlyMins] = useState<number>(30);
  const [savedFlash, setSavedFlash] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    setTimezone(company.timezone);
    setWorkWeek(company.workWeek ?? [0, 1, 2, 3, 4]);
    setEarlyMins(company.settings?.earlyCheckoutThresholdMinutes ?? 30);
  }, [company]);

  const save = useMutation({
    mutationFn: () =>
      api<{ company: CompanyDoc }>('/api/company/schedule', {
        method: 'PUT',
        body: JSON.stringify({
          timezone,
          workWeek: [...workWeek].sort((a, b) => a - b),
          earlyCheckoutThresholdMinutes: earlyMins,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company-me'] });
      setSavedFlash(true);
      setErr(null);
      setTimeout(() => setSavedFlash(false), 1500);
    },
    onError: (e: any) => setErr(e.message),
  });

  function toggleDay(day: number) {
    if (!canEdit) return;
    setWorkWeek((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  return (
    <section className="bg-white rounded-2xl shadow p-6 space-y-4">
      <div className="flex items-center gap-2">
        <CalendarRange size={18} className="text-brand" />
        <h2 className="font-semibold text-lg">Schedule & timezone</h2>
      </div>
      <p className="text-sm text-ink-muted">
        Sets the work week, default timezone, and the early-checkout threshold for the whole company.
      </p>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Timezone</label>
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            disabled={!canEdit}
            className="input"
          >
            {[...new Set([timezone, ...TIMEZONES])].map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Early-checkout threshold (minutes)</label>
          <input
            type="number"
            min={0}
            max={120}
            value={earlyMins}
            onChange={(e) => setEarlyMins(Math.max(0, Math.min(120, Number(e.target.value))))}
            disabled={!canEdit}
            className="input"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Work week</label>
        <div className="flex flex-wrap gap-2">
          {DAY_LABELS.map((label, idx) => {
            const on = workWeek.includes(idx);
            return (
              <button
                key={label}
                type="button"
                onClick={() => toggleDay(idx)}
                disabled={!canEdit}
                className={`px-4 py-2 rounded-xl text-sm font-medium border transition ${
                  on
                    ? 'bg-brand text-white border-brand'
                    : 'bg-white text-ink-muted border-surface-sunken hover:bg-surface-alt'
                } ${!canEdit ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-ink-subtle">
          KSA standard is Sun–Thu. Click a day to toggle it on or off.
        </p>
      </div>

      {err && <p className="text-sm text-red-600">{err}</p>}

      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() => save.mutate()}
          disabled={!canEdit || save.isPending || workWeek.length === 0}
          className="bg-brand text-white rounded-xl px-5 py-2 font-semibold text-sm disabled:opacity-50"
        >
          {save.isPending ? 'Saving…' : 'Save changes'}
        </button>
        {savedFlash && (
          <span className="text-sm text-green-600 inline-flex items-center gap-1">
            <Check size={14} /> Saved
          </span>
        )}
      </div>
    </section>
  );
}
