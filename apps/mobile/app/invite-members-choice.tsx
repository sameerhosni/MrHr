import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, shadow, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { useApp } from '../context/AppContext';

export default function InviteMembersChoice() {
  const { t } = useTranslation();
  const { company } = useApp();
  const companyName = company?.name || 'TechCorp Inc.';

  return (
    <SafeAreaView style={s.safe}>
      <ScreenHeader title={t('invite.choiceTitle')} />
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.hero}>
          <View style={s.heroIcon}>
            <MaterialCommunityIcons name="account-multiple-plus" size={30} color={colors.primary} />
          </View>
          <Text style={s.title}>{t('invite.choiceHeading')}</Text>
          <Text style={s.subtitle}>{t('invite.choiceSub', { companyName })}</Text>
        </View>

        <OptionCard
          icon="person-add-outline"
          title={t('invite.addManually')}
          body={t('invite.addManuallySub')}
          onPress={() => router.push('/invite-members')}
        />
        <OptionCard
          icon="cloud-upload-outline"
          title={t('invite.bulkInvite')}
          body={t('invite.bulkInviteSub')}
          onPress={() => router.push('/invite-members-bulk')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function OptionCard({
  icon,
  title,
  body,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={({ pressed }) => [s.option, pressed && { opacity: 0.92 }]} onPress={onPress}>
      <View style={s.optionIcon}>
        <Ionicons name={icon} size={24} color={colors.primary} />
      </View>
      <View style={s.optionText}>
        <Text style={s.optionTitle}>{title}</Text>
        <Text style={s.optionBody}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.inkSubtle} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadow.card,
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, gap: 3 },
  optionTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  optionBody: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
    lineHeight: 19,
  },
});
