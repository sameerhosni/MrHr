import * as FileSystem from 'expo-file-system/legacy';

/**
 * Read an Expo file URI and return its contents as a base64 string —
 * the format Authentica's /verify-by-face and /verify-by-voice expect.
 */
export async function fileUriToBase64(uri: string): Promise<string> {
  return FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
}
