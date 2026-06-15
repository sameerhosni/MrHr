import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { API_BASE, getAccessTokenWithRefresh } from './api';

/**
 * Download an authed PDF (Bearer token) and open the OS share sheet so the user
 * can save / send it. Returns the local file URI.
 */
export async function downloadAndSharePersonalReport(opts?: { from?: string; to?: string }) {
  const token = await getAccessTokenWithRefresh();
  if (!token) throw new Error('Not authenticated');
  const params = new URLSearchParams();
  if (opts?.from) params.set('from', opts.from);
  if (opts?.to) params.set('to', opts.to);
  const url = `${API_BASE}/api/reports/personal/pdf${params.toString() ? `?${params}` : ''}`;

  const target = (FileSystem.cacheDirectory ?? FileSystem.documentDirectory) + 'availo-personal.pdf';
  const result = await FileSystem.downloadAsync(url, target, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (result.status >= 400) {
    throw new Error(`Failed to download report (HTTP ${result.status})`);
  }

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (sharingAvailable) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'My attendance report',
      UTI: 'com.adobe.pdf',
    });
  }
  return result.uri;
}
