import { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { Button } from '../components/Button';
import { useAuth, type OtpStartResponse } from '../lib/auth';
import { api } from '../lib/api';

const COUNTRY = { code: '+966', flag: '🇸🇦' };
const OTP_LENGTH = 4;
// @ts-ignore process is injected by Expo at build time
const DEV_AUTH_BYPASS_EMAIL = process?.env?.EXPO_PUBLIC_DEV_AUTH_BYPASS_EMAIL as string | undefined;
const SHOW_DEV_AUTH_BYPASS =
  __DEV__ &&
  String(DEV_AUTH_BYPASS_EMAIL ?? '')
    .trim()
    .toLowerCase() !== 'false';

type Step = 'phone' | 'otp';
type CompanySetupStateResponse = {
  company: {
    location?: {
      latitude?: number;
      longitude?: number;
    };
  };
};

export default function LoginOtp() {
  const { t } = useTranslation();
  const startOtp = useAuth((s) => s.startOtp);
  const verifyOtp = useAuth((s) => s.verifyOtp);

  const [step, setStep] = useState<Step>('phone');
  const [localPhone, setLocalPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<OtpStartResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fullPhone = `${COUNTRY.code}${localPhone.replace(/^0+/, '')}`;
  const phoneValid = /^\d{8,12}$/.test(localPhone.replace(/^0+/, ''));
  const otpValid = otp.length === OTP_LENGTH;

  const shouldOpenCompanySetup = async (user: { role?: string }) => {
    if (user.role !== 'admin') return false;
    const companyState = await api<CompanySetupStateResponse>('/api/company/me').catch(() => null);
    const location = companyState?.company?.location;
    return !(typeof location?.latitude === 'number' && typeof location?.longitude === 'number');
  };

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

  async function sendCode() {
    if (!phoneValid) {
      setErr(t('otp.invalidPhone'));
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await startOtp({ phone: fullPhone });
      setInfo(res);
      setStep('otp');
      // In dev mock mode, the API echoes the OTP — auto-fill so QA flies.
      if (SHOW_DEV_AUTH_BYPASS && res.mockOtp) {
        setOtp(res.mockOtp);
        Alert.alert(t('otp.devModeTitle'), t('otp.devModeBody', { code: res.mockOtp }));
      }
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!otpValid) {
      setErr(t('otp.invalidOtp'));
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const user = await verifyOtp({ phone: fullPhone, otp });
      if (await shouldOpenCompanySetup(user)) {
        router.replace({ pathname: '/company-setup', params: { from: 'otp' } });
        return;
      }
      const firstCheckInDone =
        user.milestonesCompleted?.includes('check-in') ||
        user.milestonesCompleted?.includes('first-checkin') ||
        user.milestonesCompleted?.includes('first_check_in') ||
        user.hasCheckedOutOnce;
      if (user.role === 'employee') {
        if (!user.hasBiometric) {
          router.replace('/biometric-setup');
          return;
        }
        router.replace(firstCheckInDone ? '/(tabs)' : '/journey-overview');
        return;
      }
      router.replace(!user.hasBiometric ? '/biometric-setup' : firstCheckInDone ? '/(tabs)' : '/journey-overview');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setOtp('');
    await sendCode();
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.container}>
          <Pressable
            onPress={() => (step === 'otp' ? setStep('phone') : router.back())}
            hitSlop={10}
            style={{ alignSelf: 'flex-start' }}
          >
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>

          {step === 'phone' ? (
            <>
              <Text style={styles.title}>{t('otp.phoneTitle')}</Text>
              <Text style={styles.sub}>{t('otp.phoneSub')}</Text>

              <View style={styles.phoneRow}>
                <View style={styles.country}>
                  <Text style={styles.flag}>{COUNTRY.flag}</Text>
                  <Text style={styles.countryCode}>{COUNTRY.code}</Text>
                </View>
                <TextInput
                  value={localPhone}
                  onChangeText={(v) => setLocalPhone(v.replace(/[^\d]/g, ''))}
                  keyboardType="phone-pad"
                  maxLength={12}
                  placeholder="5XXXXXXXX"
                  placeholderTextColor={colors.inkSubtle}
                  style={styles.phoneInput}
                />
              </View>

              {err && <Text style={styles.err}>{err}</Text>}

              <Button title={t('otp.sendCode')} onPress={sendCode} loading={busy} disabled={!phoneValid} />
              <Pressable onPress={() => router.replace('/login')} style={{ alignItems: 'center', marginTop: spacing.md }}>
                <Text style={{ color: colors.primary, fontWeight: typography.weights.medium }}>
                  {t('otp.useEmailOtp')}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.title}>{t('otp.otpTitle')}</Text>
              <Text style={styles.sub}>{t('otp.otpSub', { dest: info?.destination ?? fullPhone })}</Text>

              <TextInput
                value={otp}
                onChangeText={(v) => setOtp(v.replace(/[^\d]/g, '').slice(0, OTP_LENGTH))}
                autoComplete="off"
                importantForAutofill="noExcludeDescendants"
                textContentType="none"
                keyboardType="number-pad"
                maxLength={OTP_LENGTH}
                placeholder="••••"
                placeholderTextColor={colors.inkSubtle}
                style={styles.otpInput}
                textAlign="center"
                autoFocus
              />

              {err && <Text style={styles.err}>{err}</Text>}

              <Button title={t('otp.verifyAndSignIn')} onPress={verify} loading={busy} disabled={!otpValid} />

              <View style={styles.resendRow}>
                <Text style={styles.resendCountdown}>
                  {secondsLeft > 0
                    ? t('otp.expiresIn', { seconds: secondsLeft })
                    : t('otp.expired')}
                </Text>
                <Pressable onPress={resend} disabled={busy || secondsLeft > 240}>
                  <Text style={[styles.resend, (busy || secondsLeft > 240) && { opacity: 0.4 }]}>
                    {t('otp.resend')}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: { flex: 1, padding: spacing.xl, gap: spacing.md, justifyContent: 'center' },
  title: { fontSize: typography.sizes.xxl, fontWeight: typography.weights.bold, color: colors.ink },
  sub: { fontSize: typography.sizes.md, color: colors.inkMuted, marginBottom: spacing.lg },
  phoneRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  country: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  flag: { fontSize: 18 },
  countryCode: { color: colors.ink, fontWeight: typography.weights.semibold },
  phoneInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: typography.sizes.md,
    letterSpacing: 1,
  },
  otpInput: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 28,
    fontWeight: typography.weights.bold,
    letterSpacing: 12,
    color: colors.primary,
  },
  err: { color: colors.danger, fontSize: typography.sizes.sm },
  resendRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md, alignItems: 'center' },
  resendCountdown: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  resend: { color: colors.primary, fontWeight: typography.weights.semibold },
});
