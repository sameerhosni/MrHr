import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../hooks/useColors';
import { useAuth, type OtpStartResponse } from '../lib/auth';
import { Alert } from 'react-native';
import { api } from '../lib/api';
import { useTranslation } from 'react-i18next';

type Step = 'email' | 'otp' | 'done' | 'error';

const ACCENT = '#1e40af';
const OTP_LENGTH = 4;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// @ts-ignore process is injected by Expo at build time
const DEV_AUTH_BYPASS_EMAIL = process?.env?.EXPO_PUBLIC_DEV_AUTH_BYPASS_EMAIL as string | undefined;
const SHOW_DEV_AUTH_BYPASS =
  __DEV__ &&
  String(DEV_AUTH_BYPASS_EMAIL ?? '')
    .trim()
    .toLowerCase() !== 'false';
type EmailEligibilityResponse = {
  hasAccount: boolean;
  hasInvite: boolean;
  requiresCompanySetup?: boolean;
  message: string;
};
type CompanySetupStateResponse = {
  company: {
    location?: {
      latitude?: number;
      longitude?: number;
    };
  };
};

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { startOtp, verifyOtp } = useAuth();

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpInfo, setOtpInfo] = useState<OtpStartResponse | null>(null);
  const [emailLockedUntilEdit, setEmailLockedUntilEdit] = useState<string | null>(null);
  const [requiresCompanySetup, setRequiresCompanySetup] = useState(false);

  const otpRef = useRef<TextInput>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const emailValid = EMAIL_RE.test(normalizedEmail);
  const emailEditedAfterOtp = !emailLockedUntilEdit || normalizedEmail !== emailLockedUntilEdit;
  const canSendCode = emailValid && emailEditedAfterOtp && !loading;
  const canReturnToOtp = !!otpInfo && !!emailLockedUntilEdit && normalizedEmail === emailLockedUntilEdit;

  const shouldOpenCompanySetup = async (user: { role?: string }) => {
    if (user.role !== 'admin' || !requiresCompanySetup) return false;
    const companyState = await api<CompanySetupStateResponse>('/api/company/me').catch(() => null);
    const location = companyState?.company?.location;
    return !(typeof location?.latitude === 'number' && typeof location?.longitude === 'number');
  };

  const handleSendOtp = async () => {
    if (!emailValid) {
      setErrorMsg(t('loginEmail.invalidEmail'));
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      let nextRequiresCompanySetup = false;
      try {
        const eligibility = await api<EmailEligibilityResponse>(
          `/api/auth/otp/check-invite?email=${encodeURIComponent(normalizedEmail)}`,
        );
        nextRequiresCompanySetup = !!eligibility.requiresCompanySetup && !eligibility.hasAccount && !eligibility.hasInvite;
      } catch (precheckError: any) {
        const message = String(precheckError?.message ?? '').toLowerCase();
        if (!message.includes('no account') && !message.includes('invitation') && !message.includes('invite')) {
          throw precheckError;
        }
        nextRequiresCompanySetup = true;
      }
      setRequiresCompanySetup(nextRequiresCompanySetup);

      const res = await startOtp({ email: normalizedEmail, channel: 'email' });
      setOtp('');
      setOtpInfo(res);
      setEmailLockedUntilEdit(null);
      setStep('otp');
      // In dev mode, if mockOtp is returned, show it in an alert
      if (SHOW_DEV_AUTH_BYPASS && res.mockOtp) {
        Alert.alert(t('otp.devModeTitle'), t('loginEmail.devOtp', { code: res.mockOtp }));
      }
      setTimeout(() => otpRef.current?.focus(), 300);
    } catch (e: any) {
      const errorMessage = e.message || t('loginEmail.sendFailed');
      setErrorMsg(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < OTP_LENGTH) {
      setErrorMsg(t('loginEmail.invalidOtp', { digits: OTP_LENGTH }));
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const user = await verifyOtp({ email: normalizedEmail, otp });
      if (await shouldOpenCompanySetup(user)) {
        router.replace({ pathname: '/company-setup', params: { from: 'otp' } });
        return;
      }
      const firstCheckInDone =
        user.milestonesCompleted?.includes('check-in') ||
        user.milestonesCompleted?.includes('first-checkin') ||
        user.milestonesCompleted?.includes('first_check_in') ||
        user.hasCheckedOutOnce;

      setStep('done');
      await new Promise<void>((resolve) => setTimeout(resolve, 700));
      if (user.role === 'employee' && !user.hasBiometric) {
        router.replace('/biometric-setup');
        return;
      }
      router.replace(firstCheckInDone ? '/(tabs)' : '/journey-overview');
    } catch (e: any) {
      setErrorMsg(e.message || t('loginEmail.invalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const resetToEmail = () => {
    setErrorMsg('');
    setEmailLockedUntilEdit(normalizedEmail);
    setStep('email');
  };

  const returnToOtp = () => {
    setErrorMsg('');
    setStep('otp');
    setTimeout(() => otpRef.current?.focus(), 300);
  };

  const s = styles(colors, insets);

  const showEmailInput = step === 'email' || (step === 'error' && otp.length === 0);
  const showOtpInput = step === 'otp' || (step === 'error' && otp.length > 0);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={s.root}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.centerContent}>
          <View style={s.logoWrap}>
            {/* Pivot */}
            <View style={s.pendulumPivot} />
            {/* Rod */}
            <View style={s.pendulumRod} />
            {/* Bob */}
            <View style={s.pendulumBob} />
          </View>
          <Text style={s.brand}>{t('welcome.title')}</Text>
          <Text style={s.headline}>
            {showOtpInput || step === 'done'
              ? t('loginEmail.enterOtp')
              : t('loginEmail.signInEmail')}
          </Text>
          <Text style={s.subheadline}>
            {showOtpInput || step === 'done'
              ? t('loginEmail.codeSentTo', { email: normalizedEmail })
              : t('loginEmail.secureEmailSub')}
          </Text>

          <View style={s.securityRow}>
            {[
              { icon: 'shield', label: t('loginEmail.securityEncrypted') },
              { icon: 'eye-off', label: t('loginEmail.securityZeroKnowledge') },
              { icon: 'check-circle', label: t('loginEmail.securityCompliant') },
            ].map(item => (
              <View key={item.label} style={s.securityItem}>
                <Feather name={item.icon as any} size={14} color={colors.success} />
                <Text style={s.securityLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.footer}>
          {showEmailInput && (
            <>
              <TextInput
                style={s.emailInput}
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  setErrorMsg('');
                }}
                placeholder="you@example.com"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => canSendCode && handleSendOtp()}
                autoFocus
              />
              {errorMsg ? <Text style={s.errorText}>{errorMsg}</Text> : null}
              <TouchableOpacity
                style={[s.primaryBtn, !canSendCode && s.btnDisabled]}
                onPress={handleSendOtp}
                activeOpacity={0.85}
                disabled={!canSendCode}
              >
                {loading ? (
                  <Text style={s.primaryBtnText}>{t('loginEmail.sending')}</Text>
                ) : (
                  <>
                    <MaterialCommunityIcons name="email-fast-outline" size={20} color="#fff" />
                    <Text style={s.primaryBtnText}>{t('otp.sendCode')}</Text>
                    <Feather name="arrow-right" size={20} color="#fff" />
                  </>
                )}
              </TouchableOpacity>
              {canReturnToOtp && (
                <TouchableOpacity
                  style={s.secondaryBtn}
                  onPress={returnToOtp}
                  activeOpacity={0.85}
                  disabled={loading}
                >
                  <Feather name="arrow-left" size={18} color={ACCENT} />
                  <Text style={s.secondaryBtnText}>{t('loginEmail.backToOtp')}</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {showOtpInput && (
            <>
              <View style={s.otpRow}>
                <TextInput
                  ref={otpRef}
                  style={s.otpInput}
                  value={otp}
                  onChangeText={v => {
                    setOtp(v.replace(/\D/g, '').slice(0, OTP_LENGTH));
                    if (v.replace(/\D/g, '').length === OTP_LENGTH) setErrorMsg('');
                  }}
                  autoComplete="off"
                  importantForAutofill="noExcludeDescendants"
                  textContentType="none"
                  placeholder={'· · · ·'}
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="number-pad"
                  maxLength={OTP_LENGTH}
                  returnKeyType="done"
                  onSubmitEditing={handleVerifyOtp}
                  autoFocus
                  textAlign="center"
                />
              </View>
              {errorMsg ? <Text style={s.errorText}>{errorMsg}</Text> : null}
              <TouchableOpacity
                style={[s.primaryBtn, (otp.length < OTP_LENGTH || loading) && s.btnDisabled]}
                onPress={handleVerifyOtp}
                activeOpacity={0.85}
                disabled={otp.length < OTP_LENGTH || loading}
              >
                {loading ? (
                  <Text style={s.primaryBtnText}>{t('loginEmail.verifying')}</Text>
                ) : (
                  <>
                    <Feather name="check-circle" size={20} color="#fff" />
                    <Text style={s.primaryBtnText}>{t('loginEmail.signInAuthentica')}</Text>
                    <Feather name="arrow-right" size={20} color="#fff" />
                  </>
                )}
              </TouchableOpacity>
              <View style={s.resendRow}>
                <Text style={s.resendLabel}>{t('loginEmail.didntReceive')}</Text>
                <TouchableOpacity onPress={resetToEmail} disabled={loading}>
                  <Text style={[s.resendLink, loading && { opacity: 0.4 }]}>{t('loginEmail.changeEmail')}</Text>
                </TouchableOpacity>
                <Text style={s.resendDot}>·</Text>
                <TouchableOpacity onPress={handleSendOtp} disabled={loading}>
                  <Text style={[s.resendLink, loading && { opacity: 0.4 }]}>{t('loginEmail.resendCode')}</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {step === 'done' && (
            <View style={[s.statusCard, { backgroundColor: colors.success + '12' }]}>
              <Feather name="check-circle" size={24} color={ACCENT} />
              <View style={{ flex: 1 }}>
                <Text style={[s.statusTitle, { color: ACCENT }]}>{t('loginEmail.identityVerified')}</Text>
                <Text style={s.statusSub}>{t('loginEmail.openingWorkspace')}</Text>
              </View>
            </View>
          )}

          <Text style={s.poweredBy}>{t('loginEmail.poweredBy')}</Text>
        </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = (
  colors: ReturnType<typeof useColors>,
  insets: ReturnType<typeof useSafeAreaInsets>
) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 16, 64) : insets.top + 16,
      paddingHorizontal: 24,
      paddingBottom: Math.max(insets.bottom + 16, 32),
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.muted,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    scrollContent: {
      flexGrow: 1,
    },
    centerContent: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      paddingTop: 24,
    },
    logoWrap: {
      width: 96,
      height: 96,
      borderRadius: 28,
      backgroundColor: ACCENT,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    pendulumPivot: {
      position: 'absolute',
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: '#fff',
      left: 43,
      top: 9,
      zIndex: 3,
    },
    pendulumRod: {
      position: 'absolute',
      width: 3,
      height: 42,
      backgroundColor: 'rgba(255,255,255,0.9)',
      borderRadius: 2,
      left: 52,
      top: 13,
      transform: [{ rotate: '-14deg' }],
    },
    pendulumBob: {
      position: 'absolute',
      width: 21,
      height: 21,
      borderRadius: 10.5,
      backgroundColor: '#fff',
      left: 48,
      top: 44,
      zIndex: 2,
    },
    brand: {
      fontSize: 36,
      fontWeight: '900',
      color: ACCENT,
      letterSpacing: -0.5,
    },
    headline: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.foreground,
      marginTop: -4,
      textAlign: 'center',
    },
    subheadline: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontWeight: '500',
      textAlign: 'center',
    },
    securityRow: {
      flexDirection: 'row',
      gap: 16,
      flexWrap: 'wrap',
      justifyContent: 'center',
      marginTop: 6,
    },
    securityItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    securityLabel: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontWeight: '500',
    },
    footer: {
      gap: 12,
    },
    emailInput: {
      backgroundColor: colors.muted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 17,
      fontWeight: '600',
      color: colors.foreground,
    },
    otpRow: {
      alignItems: 'center',
    },
    otpInput: {
      width: '100%',
      backgroundColor: colors.muted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 18,
      fontSize: 28,
      fontWeight: '800',
      color: colors.foreground,
      letterSpacing: 12,
    },
    errorText: {
      fontSize: 13,
      color: colors.destructive,
      fontWeight: '500',
      textAlign: 'center',
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: ACCENT,
      borderRadius: 16,
      paddingVertical: 18,
    },
    btnDisabled: {
      opacity: 0.4,
    },
    primaryBtnText: {
      flex: 1,
      textAlign: 'center',
      color: '#fff',
      fontSize: 17,
      fontWeight: '800',
    },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: ACCENT,
      borderRadius: 16,
      paddingVertical: 16,
      backgroundColor: colors.background,
    },
    secondaryBtnText: {
      color: ACCENT,
      fontSize: 16,
      fontWeight: '800',
    },
    resendRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    resendLabel: {
      fontSize: 13,
      color: colors.mutedForeground,
    },
    resendDot: {
      fontSize: 13,
      color: colors.mutedForeground,
    },
    resendLink: {
      fontSize: 13,
      fontWeight: '700',
      color: ACCENT,
    },
    statusCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 16,
      padding: 18,
      borderWidth: 1,
      borderColor: '#e2e8f0',
    },
    statusTitle: {
      fontSize: 15,
      fontWeight: '700',
    },
    statusSub: {
      fontSize: 12,
      color: colors.mutedForeground,
      marginTop: 2,
    },
    poweredBy: {
      fontSize: 12,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
  });
