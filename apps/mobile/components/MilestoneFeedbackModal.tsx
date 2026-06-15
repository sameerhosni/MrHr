import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useColors } from '../hooks/useColors';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { materialCommunityIconName } from '../lib/icons';
import { useTranslation } from 'react-i18next';

interface Props {
  visible: boolean;
  milestoneId: string | null;
  onDismiss: () => void;
}

const PROMPT_KEYS = ['feedback.promptSmooth', 'feedback.promptEasy', 'feedback.promptExperience'];
const QUICK_FEEDBACK_KEYS = ['feedback.quickEasy', 'feedback.quickTrouble', 'feedback.quickConfusing'];

function milestoneI18nKey(id: string) {
  const keyMap: Record<string, string> = {
    'account-created': 'account_created',
    'location-access': 'location_access',
    'check-in': 'check_in',
    'check-out': 'check_out',
    'enhance-security': 'enhance_security',
    'adding-members': 'adding_members',
    'exchange-points': 'exchange_points',
    'first-challenge': 'first_challenge',
    'team-leader-check': 'team_leader_check',
    'login-authentica': 'login_authentica',
    'fingerprint-setup': 'fingerprint_setup',
    'full-security-unlocked': 'full_security_unlocked',
    'location-setup': 'location_setup',
    'first-checkin': 'first_check_in',
    'add-team-members': 'add_team_members',
    'beacon-device': 'connect_beacon',
    'first-team-report': 'first_team_report',
    'weekly-digest-setup': 'weekly_digest_setup',
  };
  return keyMap[id] ?? id.replace(/-/g, '_');
}

export function MilestoneFeedbackModal({ visible, milestoneId, onDismiss }: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  const { milestones } = useApp();
  const [rating, setRating] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const def = milestones.find((m) => m.id === milestoneId);
  const promptKey = def ? PROMPT_KEYS[milestones.indexOf(def) % PROMPT_KEYS.length] : PROMPT_KEYS[0];
  const prompt = t(promptKey ?? 'feedback.promptSmooth');

  const submitFeedback = async (input: { rating?: number; quickFeedback?: string; skipped?: boolean }) => {
    if (!milestoneId || submitting) return;
    setSubmitting(true);
    try {
      await api('/api/feedback/milestone', {
        method: 'POST',
        body: JSON.stringify({
          milestoneId,
          prompt,
          ...input,
        }),
      });
    } catch (error) {
      console.error('Failed to submit milestone feedback:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const closeAfterThanks = () => {
    setTimeout(() => {
      setRating(0);
      setSubmitted(false);
      onDismiss();
    }, 1200);
  };

  const handleRate = (r: number) => {
    setRating(r);
    setTimeout(() => {
      void submitFeedback({ rating: r }).finally(() => {
        setSubmitted(true);
        closeAfterThanks();
      });
    }, 300);
  };

  const handleQuickFeedback = (quickFeedback: string) => {
    void submitFeedback({ quickFeedback }).finally(() => {
      setSubmitted(true);
      closeAfterThanks();
    });
  };

  const handleSkip = () => {
    void submitFeedback({ skipped: true }).finally(onDismiss);
  };

  const s = styles(colors);

  if (!def) return null;

  const milestoneName = t(`journey.milestones.${milestoneI18nKey(def.id)}`, { defaultValue: def.title });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={s.overlay}>
        <View style={s.card}>
          {!submitted ? (
            <>
              <View style={s.milestoneRow}>
                <View style={s.iconWrap}>
                  <MaterialCommunityIcons name={materialCommunityIconName(def.icon) as any} size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.completedLabel}>{t('feedback.milestoneComplete')}</Text>
                  <Text style={s.milestoneName}>{milestoneName}</Text>
                </View>
                <View style={s.pointsBadge}>
                  <Text style={s.pointsText}>+{def.points}</Text>
                </View>
              </View>

              <Text style={s.prompt}>{prompt}</Text>

              <View style={s.stars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity key={star} onPress={() => handleRate(star)} style={s.starBtn} disabled={submitting}>
                    <MaterialCommunityIcons
                      name={rating >= star ? 'star' : 'star-outline'}
                      size={36}
                      color={rating >= star ? '#f59e0b' : colors.mutedForeground}
                    />
                  </TouchableOpacity>
                ))}
              </View>

              <View style={s.quickFeedback}>
                {QUICK_FEEDBACK_KEYS.map((key) => (
                  <TouchableOpacity key={key} style={s.chip} onPress={() => handleQuickFeedback(t(key))} disabled={submitting}>
                    <Text style={s.chipText}>{t(key)}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={s.skipBtn} onPress={handleSkip} disabled={submitting}>
                <Text style={s.skipText}>{t('feedback.skip')}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={s.thankYou}>
              <Feather name="check-circle" size={44} color={colors.success} />
              <Text style={s.thankYouTitle}>{t('feedback.thanks')}</Text>
              <Text style={s.thankYouSub}>{t('feedback.thanksSub')}</Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'flex-end',
      paddingHorizontal: 0,
    },
    card: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: 24,
      paddingBottom: 40,
      gap: 20,
    },
    milestoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.primary + '10',
      borderRadius: 16,
      padding: 14,
    },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primary + '18',
      alignItems: 'center',
      justifyContent: 'center',
    },
    completedLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    milestoneName: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.foreground,
    },
    pointsBadge: {
      backgroundColor: colors.warning,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    pointsText: {
      fontSize: 13,
      fontWeight: '800',
      color: '#fff',
    },
    prompt: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.foreground,
      textAlign: 'center',
    },
    stars: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 8,
    },
    starBtn: {
      padding: 4,
    },
    quickFeedback: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'center',
    },
    chip: {
      backgroundColor: colors.muted,
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    chipText: {
      fontSize: 13,
      color: colors.foreground,
      fontWeight: '500',
    },
    skipBtn: {
      alignItems: 'center',
      paddingVertical: 4,
    },
    skipText: {
      fontSize: 13,
      color: colors.mutedForeground,
    },
    thankYou: {
      alignItems: 'center',
      gap: 12,
      paddingVertical: 16,
    },
    thankYouTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.foreground,
    },
    thankYouSub: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
  });
