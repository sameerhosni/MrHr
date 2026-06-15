import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApp } from '../context/AppContext';

type Reward = {
  id: string;
  title: string;
  pointsCost: number;
};

const FALLBACK_REWARDS: Reward[] = [
  { id: 'coffee-voucher', title: 'Coffee Voucher', pointsCost: 100 },
  { id: 'lunch-voucher', title: 'Lunch Voucher', pointsCost: 250 },
  { id: 'gift-card', title: 'Gift Card', pointsCost: 500 },
];

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function ExchangePointsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const authUser = useAuth((s) => s.user);
  const { user, completeMilestone, refreshMilestones } = useApp();
  const balance = user?.balancePoints ?? user?.totalPoints ?? authUser?.balancePoints ?? authUser?.totalPoints ?? 0;
  const [selectedRewardId, setSelectedRewardId] = useState('');
  const [email, setEmail] = useState(authUser?.email ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['rewards', 'catalog'],
    queryFn: () => api<{ rewards: Reward[] }>('/api/rewards/catalog'),
  });

  const rewards = data?.rewards?.length ? data.rewards : FALLBACK_REWARDS;
  const selectedReward = useMemo(
    () => rewards.find((reward) => reward.id === selectedRewardId) ?? null,
    [rewards, selectedRewardId],
  );
  const canSubmit = !!selectedReward && isValidEmail(email) && balance >= selectedReward.pointsCost && !submitting;

  const submit = async () => {
    if (!selectedReward) {
      setError(t('exchangePoints.selectRewardError'));
      return;
    }
    if (!isValidEmail(email)) {
      setError(t('exchangePoints.emailError'));
      return;
    }
    if (balance < selectedReward.pointsCost) {
      setError(t('exchangePoints.pointsError'));
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await api('/api/rewards/redemptions', {
        method: 'POST',
        body: JSON.stringify({
          rewardId: selectedReward.id,
          email: email.trim(),
        }),
      });
      await completeMilestone('exchange-points').catch(() => null);
      await refreshMilestones().catch(() => null);
      setSubmitted(true);
    } catch (err: any) {
      setError(err instanceof ApiError ? err.message : err?.message ?? t('exchangePoints.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  const s = styles(colors, insets);

  return (
    <View style={s.root}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('exchangePoints.title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.balanceCard}>
          <Text style={s.balanceLabel}>{t('exchangePoints.balanceLabel')}</Text>
          <View style={s.balanceRow}>
            <MaterialCommunityIcons name="star-circle" size={34} color="#f59e0b" />
            <Text style={s.balanceValue}>{balance.toLocaleString()}</Text>
          </View>
        </View>

        {submitted ? (
          <View style={s.successCard}>
            <View style={s.successIcon}>
              <Feather name="check" size={32} color="#fff" />
            </View>
            <Text style={s.successTitle}>{t('exchangePoints.successTitle')}</Text>
            <Text style={s.successBody}>{t('exchangePoints.successBody')}</Text>
            <TouchableOpacity style={s.primaryBtn} onPress={() => router.replace('/(tabs)')} activeOpacity={0.85}>
              <Text style={s.primaryBtnText}>{t('common.done')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>{t('exchangePoints.rewardsTitle')}</Text>
              {isLoading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
            </View>

            <View style={s.rewardList}>
              {rewards.map((reward) => {
                const selected = reward.id === selectedRewardId;
                const disabled = balance < reward.pointsCost;
                return (
                  <TouchableOpacity
                    key={reward.id}
                    style={[s.rewardCard, selected && s.rewardCardSelected, disabled && s.rewardCardDisabled]}
                    onPress={() => {
                      setSelectedRewardId(reward.id);
                      setError('');
                    }}
                    activeOpacity={0.85}
                  >
                    <View style={s.rewardIcon}>
                      <MaterialCommunityIcons name="gift-outline" size={22} color={selected ? colors.primary : colors.mutedForeground} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rewardTitle}>{reward.title}</Text>
                      <Text style={s.rewardCost}>{t('exchangePoints.pointsCost', { points: reward.pointsCost })}</Text>
                    </View>
                    <View style={[s.radio, selected && s.radioSelected]}>
                      {selected ? <View style={s.radioDot} /> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={s.fieldLabel}>{t('exchangePoints.emailLabel')}</Text>
            <TextInput
              style={s.input}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setError('');
              }}
              placeholder={t('exchangePoints.emailPlaceholder')}
              placeholderTextColor={colors.mutedForeground}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {error ? <Text style={s.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[s.primaryBtn, !canSubmit && s.disabledBtn]}
              onPress={submit}
              disabled={!canSubmit}
              activeOpacity={0.85}
            >
              <Text style={s.primaryBtnText}>
                {submitting ? t('exchangePoints.submitting') : t('exchangePoints.submit')}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: insets.top + 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingBottom: 12,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      color: colors.foreground,
      fontSize: 18,
      fontWeight: '900',
    },
    content: {
      padding: 18,
      paddingBottom: Math.max(insets.bottom + 28, 40),
      gap: 16,
    },
    balanceCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      gap: 10,
    },
    balanceLabel: {
      color: colors.mutedForeground,
      fontSize: 13,
      fontWeight: '700',
    },
    balanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    balanceValue: {
      color: colors.foreground,
      fontSize: 34,
      fontWeight: '900',
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      color: colors.foreground,
      fontSize: 16,
      fontWeight: '900',
    },
    rewardList: { gap: 10 },
    rewardCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 14,
    },
    rewardCardSelected: {
      borderColor: colors.primary,
      backgroundColor: '#dbeafe55',
    },
    rewardCardDisabled: {
      opacity: 0.58,
    },
    rewardIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rewardTitle: {
      color: colors.foreground,
      fontSize: 14,
      fontWeight: '900',
    },
    rewardCost: {
      marginTop: 3,
      color: colors.mutedForeground,
      fontSize: 12,
      fontWeight: '700',
    },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioSelected: {
      borderColor: colors.primary,
    },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    fieldLabel: {
      color: colors.foreground,
      fontSize: 13,
      fontWeight: '800',
    },
    input: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      color: colors.foreground,
      fontSize: 15,
      fontWeight: '600',
    },
    errorText: {
      color: colors.destructive,
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'center',
    },
    primaryBtn: {
      minHeight: 52,
      borderRadius: 14,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    primaryBtnText: {
      color: '#fff',
      fontSize: 15,
      fontWeight: '900',
      textAlign: 'center',
    },
    disabledBtn: {
      opacity: 0.5,
    },
    successCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 22,
      alignItems: 'center',
      gap: 12,
    },
    successIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: '#22c55e',
      alignItems: 'center',
      justifyContent: 'center',
    },
    successTitle: {
      color: colors.foreground,
      fontSize: 18,
      fontWeight: '900',
      textAlign: 'center',
    },
    successBody: {
      color: colors.mutedForeground,
      fontSize: 14,
      lineHeight: 20,
      textAlign: 'center',
    },
  });
