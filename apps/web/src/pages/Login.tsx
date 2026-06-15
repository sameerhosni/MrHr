import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../stores/auth.js';
import type { AuthResponse } from '@availo/shared';

type Step = 'email' | 'otp';

type OtpStartResponse = {
  channel: 'sms' | 'whatsapp' | 'email';
  destination: string;
  expiresAt: string;
  mockOtp?: string;
};

export default function Login() {
  const setSession = useAuth((s) => s.setSession);

  return (
    <div className="min-h-full grid place-items-center p-6">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-brand">Availo Manager</h1>
          <p className="text-sm text-ink-muted">Sign in to your workspace</p>
        </div>

        <OtpForm setSession={setSession} />
      </div>
    </div>
  );
}

function OtpForm({ setSession }: { setSession: ReturnType<typeof useAuth.getState>['setSession'] }) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [info, setInfo] = useState<OtpStartResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
  const otpValid = /^\d{4,8}$/.test(otp);

  useEffect(() => {
    if (!info) return;
    const tick = () => {
      const left = Math.max(0, Math.round((new Date(info.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0 && tickRef.current) clearInterval(tickRef.current);
    };
    tick();
    tickRef.current = setInterval(tick, 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [info]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    if (!emailValid) {
      setErr('Enter a valid email address');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await api<OtpStartResponse>('/api/auth/otp/start', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, channel: 'email' }),
      });
      setInfo(res);
      setStep('otp');
      if (res.mockOtp) {
        setOtp(res.mockOtp);
      }
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    if (!otpValid) {
      setErr('OTP must be 4-8 digits');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await api<AuthResponse>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, otp }),
      });
      setSession(res.user, res.accessToken, res.refreshToken);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (step === 'email') {
    return (
      <form onSubmit={sendCode} className="space-y-4">
        <Field label="Email">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="input"
            required
          />
        </Field>
        {info?.mockOtp && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Dev mock active — OTP will be auto-filled (no Authentica API key set).
          </p>
        )}
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={busy || !emailValid} className="primaryBtn">
          {busy ? 'Sending…' : 'Send code'}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={verify} className="space-y-4">
      <p className="text-sm text-ink-muted">
        We sent a code to <strong>{info?.destination ?? normalizedEmail}</strong>
      </p>
      <Field label="Verification code">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/[^\d]/g, ''))}
          className="input text-center text-2xl tracking-widest font-bold"
          required
          autoFocus
        />
      </Field>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button disabled={busy || !otpValid} className="primaryBtn">
        {busy ? 'Verifying…' : 'Verify & sign in'}
      </button>
      <div className="flex justify-between text-xs text-ink-muted">
        <span>{secondsLeft > 0 ? `Expires in ${secondsLeft}s` : 'Code expired'}</span>
        <button
          type="button"
          onClick={() => {
            setStep('email');
            setOtp('');
          }}
          className="text-brand font-medium"
        >
          Change email
        </button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium block">{label}</label>
      {children}
    </div>
  );
}
