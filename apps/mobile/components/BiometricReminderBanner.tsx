import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { useApp } from '../context/AppContext';

const BIOMETRIC_TYPES = ['fingerprint', 'face-recognition', 'voice-recognition'] as const;
type BiometricType = (typeof BIOMETRIC_TYPES)[number];

const METHOD_META: Record<BiometricType, { labelKey: string; icon: string; route: string }> = {
  fingerprint: { labelKey: 'profile.biometricLabels.fingerprint', icon: 'fingerprint', route: '/biometric-setup' },
  'face-recognition': { labelKey: 'profile.biometricLabels.face_id', icon: 'face-recognition', route: '/face-setup' },
  'voice-recognition': { labelKey: 'profile.biometricLabels.voice', icon: 'microphone', route: '/voice-setup' },
};

export function BiometricReminderBanner() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { user, shouldShowBiometricReminder, dismissBiometricReminder } = useApp();
  const slideAnim = useRef(new Animated.Value(40)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (shouldShowBiometricReminder) {
      slideAnim.setValue(40);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 320, useNativeDriver: true }),
      ]).start();
    }
  }, [shouldShowBiometricReminder, slideAnim, opacityAnim]);

  if (!user) return null;

  const enrolled = (m: BiometricType) => user.biometrics.includes(m);
  const enrolledCount = BIOMETRIC_TYPES.filter(enrolled).length;

  const handleSetup = (route: string) => {
    dismissBiometricReminder();
    router.push(route as any);
  };

  return (
    <Modal
      visible={shouldShowBiometricReminder}
      transparent
      animationType="fade"
      onRequestClose={dismissBiometricReminder}
      statusBarTranslucent
    >
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismissBiometricReminder} />
        <Animated.View
          testID="biometric-reminder-popup"
          style={[
            s.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom + 12, 18),
              transform: [{ translateY: slideAnim }],
              opacity: opacityAnim,
            },
          ]}
        >
          <View style={s.grabber} />

          <View style={s.headerRow}>
            <View style={[s.iconBubble, { backgroundColor: colors.primary + '18' }]}>
              <MaterialCommunityIcons name="shield-plus" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.title, { color: colors.foreground }]}>{t('shift.boostTitle')}</Text>
              <Text style={[s.sub, { color: colors.mutedForeground }]}>
                {t('biometricReminder.progress', { count: enrolledCount, total: 3 })}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityLabel={t('biometricReminder.dismiss')}
              hitSlop={10}
              onPress={dismissBiometricReminder}
              style={s.closeBtn}
            >
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <View style={s.list}>
            {BIOMETRIC_TYPES.map(m => {
              const meta = METHOD_META[m];
              const done = enrolled(m);
              return (
                <View key={m} style={[s.row, { borderColor: colors.border }]}>
                  <View style={[s.checkBox, { backgroundColor: done ? '#10b981' : colors.muted, borderColor: done ? '#10b981' : colors.border }]}>
                    {done ? (
                      <Feather name="check" size={14} color="#fff" />
                    ) : (
                      <MaterialCommunityIcons name={meta.icon as any} size={14} color={colors.mutedForeground} />
                    )}
                  </View>
                  <Text style={[s.rowLabel, { color: done ? colors.mutedForeground : colors.foreground, textDecorationLine: done ? 'line-through' : 'none' }]}>
                    {t(meta.labelKey)}
                  </Text>
                  {done ? (
                    <Text style={[s.doneTag, { color: '#10b981' }]}>{t('biometricReminder.enabled')}</Text>
                  ) : (
                    <TouchableOpacity
                      testID={`bioreminder-setup-${m}`}
                      style={[s.setupBtn, { backgroundColor: colors.primary }]}
                      onPress={() => handleSetup(meta.route)}
                    >
                      <Text style={s.setupBtnText}>{t('biometricReminder.setUp')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>

          <TouchableOpacity onPress={dismissBiometricReminder} style={s.remindLaterRow}>
            <Feather name="clock" size={13} color={colors.mutedForeground} />
            <Text style={[s.remindLaterText, { color: colors.mutedForeground }]}>{t('biometricReminder.remindTomorrow')}</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 12,
  },
  grabber: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.18)',
    marginBottom: 6,
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconBubble: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  closeBtn: { padding: 2 },
  list: { gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 12,
    gap: 10,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 13, fontWeight: '600' },
  doneTag: { fontSize: 12, fontWeight: '700' },
  setupBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  setupBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  remindLaterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 2 },
  remindLaterText: { fontSize: 12 },
});
