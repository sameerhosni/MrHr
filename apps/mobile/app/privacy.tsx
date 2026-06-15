import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { api, API_BASE } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function Privacy() {
  const { t } = useTranslation();
  const logout = useAuth((s) => s.logout);
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [showDelete, setShowDelete] = useState(false);

  async function exportData() {
    setBusy('export');
    try {
      const token = await AsyncStorage.getItem('availo_access');
      if (!token) throw new Error(t('auth.notAuthenticated'));
      const target =
        (FileSystem.cacheDirectory ?? FileSystem.documentDirectory) + 'availo-my-data.json';
      const result = await FileSystem.downloadAsync(`${API_BASE}/api/privacy/export`, target, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (result.status >= 400) throw new Error(`HTTP ${result.status}`);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.uri, {
          mimeType: 'application/json',
          dialogTitle: t('privacy.exportSuccess'),
        });
      } else {
        Alert.alert(t('privacy.exportSuccess'), result.uri);
      }
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(null);
    }
  }

  async function confirmDelete() {
    if (confirmText.trim() !== 'DELETE') return;
    setBusy('delete');
    try {
      await api('/api/privacy/delete', {
        method: 'POST',
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      Alert.alert(t('privacy.deleteSuccessTitle'), t('privacy.deleteSuccessBody'), [
        {
          text: t('common.ok'),
          onPress: async () => {
            await logout();
            router.replace('/welcome');
          },
        },
      ]);
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('privacy.title')} />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.sub}>{t('privacy.sub')}</Text>

        <Section icon="location-outline" title={t('privacy.residencyTitle')} body={t('privacy.residencyBody')} />

        <Card>
          <Text style={styles.cardTitle}>{t('privacy.retentionTitle')}</Text>
          <Text style={styles.bullet}>• {t('privacy.retentionAttendance')}</Text>
          <Text style={styles.bullet}>• {t('privacy.retentionBiometric')}</Text>
          <Text style={styles.bullet}>• {t('privacy.retentionAudit')}</Text>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>{t('privacy.rightsTitle')}</Text>

          <Pressable
            disabled={busy !== null}
            onPress={exportData}
            style={[styles.row, busy === 'export' && { opacity: 0.5 }]}
          >
            <Ionicons name="download-outline" size={22} color={colors.primary} />
            <Text style={styles.rowLabel}>{t('privacy.rightAccess')}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.inkSubtle} />
          </Pressable>

          <Pressable
            onPress={() => setShowDelete(true)}
            style={[styles.row, { borderBottomWidth: 0 }]}
          >
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
            <Text style={[styles.rowLabel, { color: colors.danger }]}>{t('privacy.rightDelete')}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.inkSubtle} />
          </Pressable>

          {showDelete && (
            <View style={styles.deleteCard}>
              <Text style={styles.deleteWarn}>{t('privacy.deleteWarning')}</Text>
              <Text style={styles.deleteConfirm}>{t('privacy.deleteConfirmBody')}</Text>
              <TextInput
                value={confirmText}
                onChangeText={setConfirmText}
                placeholder="DELETE"
                placeholderTextColor={colors.inkSubtle}
                autoCapitalize="characters"
                style={styles.input}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => {
                    setShowDelete(false);
                    setConfirmText('');
                  }}
                  style={styles.btnGhost}
                >
                  <Text style={styles.btnGhostText}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable
                  onPress={confirmDelete}
                  disabled={confirmText.trim() !== 'DELETE' || busy === 'delete'}
                  style={[
                    styles.btnDanger,
                    (confirmText.trim() !== 'DELETE' || busy === 'delete') && { opacity: 0.4 },
                  ]}
                >
                  <Text style={styles.btnDangerText}>{t('privacy.rightDelete')}</Text>
                </Pressable>
              </View>
            </View>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ icon, title, body }: { icon: any; title: string; body: string }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={icon} size={20} color={colors.primary} />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      <Text style={styles.cardBody}>{body}</Text>
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  sub: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  card: { backgroundColor: '#fff', borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  cardTitle: { fontSize: typography.sizes.md, fontWeight: typography.weights.bold, color: colors.ink },
  cardBody: { fontSize: typography.sizes.sm, color: colors.inkMuted, lineHeight: 20 },
  bullet: { color: colors.ink, fontSize: typography.sizes.sm, lineHeight: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: { flex: 1, fontSize: typography.sizes.md, color: colors.ink },
  deleteCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: spacing.sm,
  },
  deleteWarn: { fontSize: typography.sizes.xs, color: '#991B1B', lineHeight: 18 },
  deleteConfirm: { fontSize: typography.sizes.sm, color: colors.ink },
  input: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: typography.sizes.md,
    fontFamily: 'monospace',
    letterSpacing: 2,
  },
  btnGhost: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  btnGhostText: { color: colors.inkMuted, fontWeight: typography.weights.medium },
  btnDanger: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.danger,
    alignItems: 'center',
  },
  btnDangerText: { color: '#fff', fontWeight: typography.weights.semibold },
});
