import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { useApp } from '../../context/AppContext';

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, resetFlow } = useApp();
  const { t } = useTranslation();
  const s = styles(colors, insets);

  const handleSignOut = async () => {
    await resetFlow();
    router.replace('/welcome');
  };

  if (!user) return null;

  const BIOMETRIC_LABELS: Record<string, string> = {
    fingerprint: t('profile.biometricLabels.fingerprint'),
    face_id: t('profile.biometricLabels.face_id'),
    voice: t('profile.biometricLabels.voice'),
  };

  return (
    <View style={s.root}>
      <View style={s.header}>
        <Text style={s.headerTitle}>{t('profile.title')}</Text>
        <Text style={s.headerSub}>{t('profile.subtitle')}</Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.profileCard}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{user.name.charAt(0)}</Text>
          </View>
          <Text style={s.name}>{user.name}</Text>
          <Text style={s.dept}>{user.department}</Text>
          <View style={s.badgeRow}>
            <View style={[s.badge, { backgroundColor: colors.primary + '15' }]}>
              <Text style={[s.badgeText, { color: colors.primary }]}>{user.role.toUpperCase()}</Text>
            </View>
            <View style={[s.badge, { backgroundColor: colors.muted }]}>
              <Text style={s.badgeText}>{user.employeeId}</Text>
            </View>
          </View>
        </View>

        <View style={s.statsRow}>
          <View style={s.statBox}>
            <MaterialCommunityIcons name="star" size={22} color={colors.primary} />
            <Text style={s.statValue}>{user.totalPoints}</Text>
            <Text style={s.statLabel}>{t('profile.totalPoints')}</Text>
          </View>
          <View style={s.statBox}>
            <Feather name="check-circle" size={22} color={colors.success} />
            <Text style={s.statValue}>{user.checkInCount}</Text>
            <Text style={s.statLabel}>{t('profile.checkIns')}</Text>
          </View>
          <View style={s.statBox}>
            <MaterialCommunityIcons name="fingerprint" size={22} color={colors.accent} />
            <Text style={s.statValue}>{user.biometrics.length}</Text>
            <Text style={s.statLabel}>{t('profile.biometrics')}</Text>
          </View>
        </View>

        {user.biometrics.length > 0 && (
          <>
            <Text style={s.sectionLabel}>{t('profile.biometricSecurity')}</Text>
            <View style={s.section}>
              {user.biometrics.map(bio => (
            <View key={bio} style={s.bioRow}>
              <View style={[s.bioIcon, { backgroundColor: colors.primary + '15' }]}>
                <MaterialCommunityIcons
                  name={bio === 'fingerprint' ? 'fingerprint' : bio === 'face_id' ? 'face-recognition' : 'microphone'}
                  size={20}
                  color={colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.bioName}>{BIOMETRIC_LABELS[bio] ?? bio}</Text>
                <Text style={s.bioStatus}>{t('profile.active')}</Text>
              </View>
              <Feather name="check-circle" size={18} color={colors.success} />
            </View>
          ))}
            </View>
          </>
        )}

        <Text style={s.sectionLabel}>{t('profile.accountSettings')}</Text>
        <View style={s.section}>
          {[
            { icon: 'bell', label: t('profile.notifications'), href: '/notifications' },
            { icon: 'globe', label: t('profile.language'), href: '/language' },
            { icon: 'shield', label: t('profile.privacySecurity') },
            { icon: 'help-circle', label: t('profile.helpSupport') },
          ].filter(Boolean).map(item => (
            <TouchableOpacity
              key={item!.label}
              style={s.menuRow}
              onPress={() => {
                if (item!.href) router.push(item!.href as any);
              }}
            >
              <Feather
                name={item!.icon as any}
                size={18}
                color={colors.foreground}
              />
              <Text style={s.menuLabel}>{item!.label}</Text>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={s.menuRow}
            onPress={handleSignOut}
          >
            <Feather
              name="log-out"
              size={18}
              color={colors.destructive}
            />
            <Text style={[s.menuLabel, { color: colors.destructive }]}>{t('profile.signOut')}</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <View style={{ height: Platform.OS === 'web' ? 100 : 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      paddingHorizontal: 20,
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 12, 67) : insets.top + 12,
      paddingBottom: 14,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.foreground,
    },
    headerSub: {
      fontSize: 12,
      color: colors.mutedForeground,
      marginTop: 2,
    },
    content: {
      padding: 16,
      gap: 14,
    },
    profileCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      alignItems: 'center',
      gap: 8,
    },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    avatarText: {
      fontSize: 32,
      fontWeight: '800',
      color: '#fff',
    },
    name: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.foreground,
    },
    dept: {
      fontSize: 14,
      color: colors.mutedForeground,
    },
    badgeRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 4,
    },
    badge: {
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    badgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedForeground,
      letterSpacing: 0.5,
    },
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statBox: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      alignItems: 'center',
      gap: 6,
    },
    statValue: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.foreground,
    },
    statLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.mutedForeground,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    section: {
      backgroundColor: colors.card,
      borderRadius: 18,
      overflow: 'hidden',
    },
    bioRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 12,
    },
    bioIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bioName: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.foreground,
    },
    bioStatus: {
      fontSize: 12,
      color: colors.success,
      marginTop: 2,
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 16,
      gap: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    menuLabel: {
      flex: 1,
      fontSize: 15,
      color: colors.foreground,
    },
  });
