import { useState } from 'react';
import { downloadApi } from '../lib/api.js';
import { TeamFilter } from '../components/TeamFilter.js';

const BASE = import.meta.env.VITE_API_URL ?? '';

function isoToday() {
  return new Date().toISOString().slice(0, 10);
}
function isoMinusDays(d: number) {
  const t = new Date();
  t.setDate(t.getDate() - d);
  return t.toISOString().slice(0, 10);
}

async function downloadAuthed(url: string, defaultName: string) {
  const res = await downloadApi(url);
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
  }
  const blob = await res.blob();
  // Try to read filename from Content-Disposition
  const cd = res.headers.get('Content-Disposition') ?? '';
  const m = /filename="([^"]+)"/.exec(cd);
  const filename = m?.[1] ?? defaultName;

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Reports() {
  const [from, setFrom] = useState(isoMinusDays(30));
  const [to, setTo] = useState(isoToday());
  const [locale, setLocale] = useState<'en' | 'ar'>('en');
  const [teamId, setTeamId] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function downloadMudad() {
    setErr(null);
    setBusy('mudad');
    try {
      await downloadAuthed(
        `${BASE}/api/reports/mudad?from=${from}&to=${to}&locale=${locale}${teamId ? `&teamId=${teamId}` : ''}`,
        `availo-mudad-${from}-to-${to}-${locale}.csv`,
      );
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function downloadPersonal() {
    setErr(null);
    setBusy('personal');
    try {
      await downloadAuthed(
        `${BASE}/api/reports/personal/pdf?from=${from}&to=${to}${teamId ? `&teamId=${teamId}` : ''}`,
        `availo-personal-${from}-to-${to}.pdf`,
      );
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold">Reports & Exports</h1>
        <p className="text-sm text-ink-muted">Generate company-wide or team-specific reports.</p>
      </div>

      <div className="bg-white rounded-2xl shadow p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Field label="From">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-xl border border-surface-sunken px-3 py-2"
            />
          </Field>
          <Field label="To">
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-xl border border-surface-sunken px-3 py-2"
            />
          </Field>
          <Field label="Headers language">
            <div className="flex rounded-xl border border-surface-sunken overflow-hidden">
              {(['en', 'ar'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLocale(l)}
                  className={`flex-1 py-2 text-sm font-medium ${locale === l ? 'bg-brand text-white' : 'bg-white text-ink-muted'}`}
                >
                  {l === 'en' ? 'English' : 'العربية'}
                </button>
              ))}
            </div>
          </Field>
          <TeamFilter value={teamId} onChange={setTeamId} />
        </div>

        {err && <div className="text-sm text-red-600">{err}</div>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <ReportCard
          title="Mudad-ready CSV"
          subtitle="Monthly attendance export aligned to the Mudad / WPS payroll input format. ISO 8601 timestamps, employee name, role, shift, on-time and early-checkout flags."
          cta={busy === 'mudad' ? 'Preparing…' : 'Download CSV'}
          onClick={downloadMudad}
          disabled={busy !== null}
        />
        <ReportCard
          title="Personal Attendance PDF"
          subtitle="Personal report with summary stats and per-shift details — useful for visa renewals, payroll disputes, or audit requests."
          cta={busy === 'personal' ? 'Generating…' : 'Download PDF'}
          onClick={downloadPersonal}
          disabled={busy !== null}
        />
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-muted block mb-1">{label}</label>
      {children}
    </div>
  );
}

function ReportCard({
  title,
  subtitle,
  cta,
  onClick,
  disabled,
}: {
  title: string;
  subtitle: string;
  cta: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl shadow p-5 flex flex-col gap-3">
      <h2 className="font-semibold text-lg">{title}</h2>
      <p className="text-sm text-ink-muted leading-relaxed">{subtitle}</p>
      <button
        onClick={onClick}
        disabled={disabled}
        className="mt-auto bg-brand text-white rounded-xl px-4 py-2 font-semibold disabled:opacity-50"
      >
        {cta}
      </button>
    </div>
  );
}
