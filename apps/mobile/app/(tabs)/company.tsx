import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { colors, radius, spacing, typography } from '../../lib/theme';

type CompanyResponse = {
  company: {
    _id: string;
    name: string;
    code?: string;
    timezone?: string;
    workWeek?: number[];
    location?: {
      label?: string;
      latitude?: number;
      longitude?: number;
      radiusMeters?: number;
    };
    approvedLocations?: Array<{
      _id?: string;
      label?: string;
      latitude?: number;
      longitude?: number;
      radiusMeters?: number;
    }>;
    settings?: {
      allowRemoteCheckIn?: boolean;
      requireBiometric?: boolean;
      earlyCheckoutThresholdMinutes?: number;
      defaultLocale?: string;
    };
  };
};

export default function CompanyScreen() {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['company', 'me'],
    queryFn: () => api<CompanyResponse>('/api/company/me'),
  });
  const company = data?.company;
  const location = company?.location;
  const locations = [
    location && typeof location.latitude === 'number' && typeof location.longitude === 'number'
      ? {
          id: 'primary-location',
          label: location.label ?? t('locationConfirm.mainOffice'),
          latitude: location.latitude,
          longitude: location.longitude,
          radiusMeters: location.radiusMeters ?? 150,
          primary: true,
        }
      : null,
    ...(company?.approvedLocations ?? [])
      .filter((item) => typeof item.latitude === 'number' && typeof item.longitude === 'number')
      .map((item, index) => ({
        id: item._id ?? `approved-${index}`,
        label: item.label ?? t('companySetup.approvedLocationBadge'),
        latitude: item.latitude!,
        longitude: item.longitude!,
        radiusMeters: item.radiusMeters ?? 150,
        primary: false,
      })),
  ].filter(Boolean) as Array<{
    id: string;
    label: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
    primary: boolean;
  }>;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={colors.ink} />
          </Pressable>
          <Text style={styles.headerTitle}>{t('appMenu.companySetup')}</Text>
        </View>

        {isLoading ? (
          <Text style={styles.muted}>{t('common.loading')}</Text>
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.error}>{error instanceof Error ? error.message : t('common.error')}</Text>
            <Button title={t('common.retry')} variant="secondary" onPress={() => refetch()} />
          </View>
        ) : (
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <MaterialCommunityIcons name="office-building" size={28} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.companyName}>{company?.name ?? t('appMenu.company')}</Text>
                <Text style={styles.muted}>{company?.code ? `${t('register.code')}: ${company.code}` : t('appMenu.company')}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('companySetup.approvedLocationsTitle')}</Text>
                <Text style={styles.countPill}>{locations.length}</Text>
              </View>
              {locations.length > 0 ? (
                locations.map((item, index) => (
                  <View
                    key={item.id}
                    style={[styles.locationRow, index < locations.length - 1 && styles.locationRowBorder]}
                  >
                    <View style={styles.locationIcon}>
                      <MaterialCommunityIcons
                        name={item.primary ? 'office-building-marker' : 'map-marker-radius'}
                        size={22}
                        color={colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.locationTitleRow}>
                        <Text style={styles.locationName} numberOfLines={1}>{item.label}</Text>
                        <Text style={styles.locationBadge}>
                          {item.primary ? t('companySetup.primaryLocationBadge') : t('companySetup.approvedLocationBadge')}
                        </Text>
                      </View>
                      <Text style={styles.locationMeta} numberOfLines={1}>
                        {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)} · {item.radiusMeters}m
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.muted}>{t('location.noneDetected')}</Text>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  headerTitle: { color: colors.ink, fontSize: typography.sizes.lg, fontWeight: typography.weights.semibold },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  companyName: { color: colors.ink, fontSize: typography.sizes.xl, fontWeight: typography.weights.bold },
  muted: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  card: {
    gap: spacing.md,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  sectionTitle: { color: colors.ink, fontSize: typography.sizes.md, fontWeight: typography.weights.semibold },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  countPill: {
    minWidth: 30,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: colors.primaryLight,
    color: colors.primary,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    textAlign: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  locationRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.md,
  },
  locationIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  locationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  locationName: {
    flex: 1,
    color: colors.ink,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
  locationBadge: {
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    color: colors.inkMuted,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  locationMeta: {
    marginTop: 3,
    color: colors.inkMuted,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  detailLabel: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  detailValue: { flex: 1, color: colors.ink, fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, textAlign: 'right' },
  error: { color: colors.danger, fontSize: typography.sizes.sm },
});
