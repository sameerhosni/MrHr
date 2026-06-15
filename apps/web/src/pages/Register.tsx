import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

type InviteDetails = {
  invite: {
    email: string;
    role: 'employee' | 'manager' | 'admin';
  };
  company: {
    name: string;
    timezone: string;
  } | null;
  inviter: {
    name: string;
  } | null;
};

type OtpStartResponse = {
  channel: 'sms' | 'whatsapp' | 'email';
  destination: string;
  expiresAt: string;
  mockOtp?: string;
};

type AuthResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    companyId: string;
  };
  accessToken: string;
  refreshToken: string;
};

const API_URL = import.meta.env.VITE_API_URL ?? '';

export default function Register() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteDetails, setInviteDetails] = useState<InviteDetails | null>(null);

  // Form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [step, setStep] = useState<'details' | 'otp'>('details');

  // OTP state
  const [otp, setOtp] = useState('');
  const [otpInfo, setOtpInfo] = useState<OtpStartResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing invite token');
      setLoading(false);
      return;
    }

    fetchInviteDetails();
  }, [token]);

  useEffect(() => {
    if (!otpInfo) return;
    const tick = () => {
      const left = Math.max(0, Math.round((new Date(otpInfo.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0 && tickRef.current) clearInterval(tickRef.current);
    };
    tick();
    tickRef.current = setInterval(tick, 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [otpInfo]);

  async function fetchInviteDetails() {
    try {
      const res = await fetch(`${API_URL}/api/invites/${token}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to fetch invite details');
      }
      const data = await res.json();
      setInviteDetails(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function formatPhone(raw: string): string {
    const trimmed = raw.replace(/[\s()-]/g, '');
    if (/^05\d{8}$/.test(trimmed)) return '+966' + trimmed.slice(1);
    if (/^9665\d{8}$/.test(trimmed)) return '+' + trimmed;
    if (/^\+\d{10,15}$/.test(trimmed)) return trimmed;
    return trimmed;
  }

  const fullPhone = formatPhone(phone);
  const phoneValid = /^\+\d{10,15}$/.test(fullPhone);
  const otpValid = /^\d{4,8}$/.test(otp);

  async function sendOtp(e?: React.FormEvent) {
    e?.preventDefault();
    if (!phoneValid) {
      setOtpError('Enter a valid phone number, e.g. +9665XXXXXXXX or 05XXXXXXXX');
      return;
    }
    setOtpLoading(true);
    setOtpError(null);
    try {
      const res = await fetch(`${API_URL}/api/auth/otp/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: fullPhone }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to send OTP');
      }
      const data = await res.json();
      setOtpInfo(data);
      setStep('otp');
      if (data.mockOtp) {
        setOtp(data.mockOtp);
      }
    } catch (e: any) {
      setOtpError(e.message);
    } finally {
      setOtpLoading(false);
    }
  }

  async function verifyAndRegister(e?: React.FormEvent) {
    e?.preventDefault();
    if (!otpValid) {
      setOtpError('OTP must be 4-8 digits');
      return;
    }
    if (!inviteDetails) return;

    setOtpLoading(true);
    setOtpError(null);
    try {
      const res = await fetch(`${API_URL}/api/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: fullPhone,
          otp,
          inviteToken: token,
          name: fullName,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Registration failed');
      }
      const data: AuthResponse = await res.json();

      // Save session
      localStorage.setItem('availo_access', data.accessToken);
      localStorage.setItem('availo_refresh', data.refreshToken);
      localStorage.setItem('availo_user', JSON.stringify(data.user));

      // Redirect to dashboard
      navigate('/');
    } catch (e: any) {
      setOtpError(e.message);
    } finally {
      setOtpLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-full grid place-items-center p-6">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-4 text-center">
          <p>Loading invite details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-full grid place-items-center p-6">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-4">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Invalid Invite</h2>
            <p className="text-sm text-gray-600 mb-4">{error}</p>
            <button
              onClick={() => navigate('/login')}
              className="primaryBtn"
            >
              Go to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!inviteDetails) {
    return null;
  }

  return (
    <div className="min-h-full grid place-items-center p-6">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold text-brand">Complete Your Registration</h1>
          <p className="text-sm text-ink-muted mt-1">
            Join {inviteDetails.company?.name || 'WorkForce'}
          </p>
          {inviteDetails.inviter && (
            <p className="text-xs text-ink-muted mt-1">
              Invited by {inviteDetails.inviter.name}
            </p>
          )}
        </div>

        {step === 'details' ? (
          <form onSubmit={sendOtp} className="space-y-4">
            {/* Email (readonly) */}
            <Field label="Email">
              <input
                type="email"
                value={inviteDetails.invite.email}
                readOnly
                className="input bg-gray-50"
              />
            </Field>

            {/* Role (readonly) */}
            <Field label="Role">
              <input
                type="text"
                value={inviteDetails.invite.role === 'admin' ? 'Admin' : inviteDetails.invite.role === 'manager' ? 'Manager' : 'Team Member'}
                readOnly
                className="input bg-gray-50"
              />
            </Field>

            {/* Full Name */}
            <Field label="Full Name">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="input"
                required
              />
            </Field>

            {/* Phone Number */}
            <Field label="Phone Number">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+9665XXXXXXXX or 05XXXXXXXX"
                className="input font-mono"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                We'll send a verification code to this number
              </p>
            </Field>

            {/* Department */}
            <Field label="Department">
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., Sales, Engineering, HR"
                className="input"
                required
              />
            </Field>

            {otpError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{otpError}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={otpLoading || !fullName || !phoneValid || !department}
              className="primaryBtn"
            >
              {otpLoading ? 'Sending verification code...' : 'Continue'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyAndRegister} className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                We sent a 6-digit code to <strong>{otpInfo?.destination ?? fullPhone}</strong>
              </p>
            </div>

            <Field label="Verification Code">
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

            {otpInfo?.mockOtp && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <p className="text-xs text-amber-700">
                  Dev mock active — OTP will be auto-filled (no Authentica API key set).
                </p>
              </div>
            )}

            {otpError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{otpError}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={otpLoading || !otpValid}
              className="primaryBtn"
            >
              {otpLoading ? 'Verifying...' : 'Verify & Complete Registration'}
            </button>

            <div className="flex justify-between text-xs text-ink-muted">
              <span>{secondsLeft > 0 ? `Expires in ${secondsLeft}s` : 'Code expired'}</span>
              <button
                type="button"
                onClick={() => {
                  setStep('details');
                  setOtp('');
                  setOtpError(null);
                }}
                className="text-brand font-medium"
              >
                Back
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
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
