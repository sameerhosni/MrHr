import { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { api, API_BASE, getAccessTokenWithRefresh } from '../lib/api';
import { parseInvitesCsv } from '../lib/csv';
import { useMilestoneBus } from '../lib/milestoneBus';

type RowResult = {
  index: number;
  ok: boolean;
  inviteId?: string;
  token?: string;
  warning?: string;
  error?: string;
};

type BulkResponse = {
  submitted: number;
  created: number;
  results: RowResult[];
  milestone?: any;
};

const TEMPLATE_FILE_NAME = 'availo-invites-template.csv';

export default function BulkInviteMembers() {
  const { t } = useTranslation();
  const [csvText, setCsvText] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [selectedFile, setSelectedFile] = useState('');
  const [results, setResults] = useState<RowResult[]>([]);
  const qc = useQueryClient();
  const enqueue = useMilestoneBus((state) => state.enqueue);

  const parsed = useMemo(() => parseInvitesCsv(csvText), [csvText]);
  const rows = parsed.rows;

  async function downloadTemplate() {
    setDownloading(true);
    try {
      const token = await getAccessTokenWithRefresh();
      if (!token) throw new Error(t('auth.notAuthenticated'));
      const target = (FileSystem.cacheDirectory ?? FileSystem.documentDirectory) + TEMPLATE_FILE_NAME;
      const result = await FileSystem.downloadAsync(`${API_BASE}/api/invites/template.csv`, target, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (result.status >= 400) throw new Error(`HTTP ${result.status}`);

      let savedUri = result.uri;
      if (Platform.OS === 'android') {
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (permission.granted) {
          const base64 = await FileSystem.readAsStringAsync(result.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          savedUri = await FileSystem.StorageAccessFramework.createFileAsync(
            permission.directoryUri,
            TEMPLATE_FILE_NAME,
            'text/csv',
          );
          await FileSystem.writeAsStringAsync(savedUri, base64, {
            encoding: FileSystem.EncodingType.Base64,
          });
        }
      }

      if (savedUri === result.uri && FileSystem.documentDirectory) {
        savedUri = FileSystem.documentDirectory + TEMPLATE_FILE_NAME;
        await FileSystem.deleteAsync(savedUri, { idempotent: true });
        await FileSystem.copyAsync({ from: result.uri, to: savedUri });
      }

      Alert.alert(t('invite.templateDownloaded'), t('invite.templateDownloadedBody', { path: savedUri }));
    } catch (error: any) {
      Alert.alert(t('common.error'), error.message);
    } finally {
      setDownloading(false);
    }
  }

  async function pickCsvFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'text/plain'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.uri) return;
      const contents = await FileSystem.readAsStringAsync(asset.uri);
      setCsvText(contents);
      setSelectedFile(asset.name ?? t('invite.csvSelected'));
      setResults([]);
    } catch (error: any) {
      Alert.alert(t('common.error'), error.message);
    }
  }

  const mut = useMutation({
    mutationFn: () =>
      api<BulkResponse>('/api/invites/bulk', {
        method: 'POST',
        body: JSON.stringify({ rows }),
    }),
    onSuccess: (response) => {
      setResults(response.results);
      setCsvText('');
      setSelectedFile('');
      enqueue(response.milestone);
      qc.invalidateQueries({ queryKey: ['invites'] });
      Alert.alert(t('invite.bulkSentTitle'), t('invite.bulkSentBody', { count: response.created, total: response.submitted }));
    },
    onError: (error: any) => Alert.alert(t('common.error'), error.message),
  });

  return (
    <SafeAreaView style={s.safe}>
      <ScreenHeader title={t('invite.bulkInvite')} />
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
        <View style={s.card}>
          <View style={s.cardHeader}>
            <View style={s.iconWrap}>
              <MaterialCommunityIcons name="file-delimited-outline" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>{t('invite.bulkTemplateTitle')}</Text>
              <Text style={s.cardBody}>{t('invite.bulkTemplateBody')}</Text>
            </View>
          </View>
          <Button
            title={t('invite.downloadTemplate')}
            variant="secondary"
            loading={downloading}
            onPress={downloadTemplate}
            icon={<Ionicons name="download-outline" size={18} color={colors.primary} />}
          />
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>{t('invite.uploadCsv')}</Text>
          <Text style={s.cardBody}>{t('invite.uploadCsvBody')}</Text>
          <Button
            title={selectedFile || t('invite.chooseCsv')}
            variant="secondary"
            onPress={pickCsvFile}
            icon={<Ionicons name="cloud-upload-outline" size={18} color={colors.primary} />}
          />
        </View>

        <View style={s.card}>
          <View style={s.previewHeader}>
            <Text style={s.cardTitle}>{t('invite.preview')}</Text>
            <Text style={s.countPill}>{rows.length}</Text>
          </View>
          {rows.slice(0, 5).map((row, index) => (
            <View key={`${row.email ?? row.phone ?? index}-${index}`} style={s.previewRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.previewName}>{row.fullName || row.email || row.phone || t('invite.unknownRecipient')}</Text>
                <Text style={s.previewMeta}>
                  {row.role || 'employee'}{row.department ? ` · ${row.department}` : ''}
                </Text>
              </View>
              <Text style={s.previewContact}>{row.email || row.phone}</Text>
            </View>
          ))}
          {rows.length === 0 ? <Text style={s.empty}>{t('invite.previewEmpty')}</Text> : null}
          {rows.length > 5 ? <Text style={s.empty}>{t('invite.moreRows', { count: rows.length - 5 })}</Text> : null}
        </View>

        <Button
          title={t('invite.sendBulkInvites', { count: rows.length })}
          onPress={() => mut.mutate()}
          loading={mut.isPending}
          disabled={rows.length === 0 || mut.isPending}
          icon={<Ionicons name="paper-plane-outline" size={18} color="#fff" />}
        />

        {results.length > 0 ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>{t('invite.results')}</Text>
            {results.map((result) => (
              <View key={result.index} style={s.resultRow}>
                <Ionicons
                  name={result.ok ? 'checkmark-circle' : 'alert-circle'}
                  size={18}
                  color={result.ok ? colors.success : colors.danger}
                />
                <Text style={s.resultText}>
                  {t('invite.rowNumber', { number: result.index + 1 })}: {result.ok ? t('invite.sent') : result.error}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl * 2,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  cardHeader: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  cardBody: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
    lineHeight: 20,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countPill: {
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
    color: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  previewName: {
    color: colors.ink,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
  },
  previewMeta: {
    color: colors.inkMuted,
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },
  previewContact: {
    color: colors.inkMuted,
    fontSize: typography.sizes.xs,
    maxWidth: 132,
    textAlign: 'right',
  },
  empty: {
    color: colors.inkMuted,
    fontSize: typography.sizes.sm,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
  },
  resultText: {
    flex: 1,
    color: colors.ink,
    fontSize: typography.sizes.sm,
  },
});
