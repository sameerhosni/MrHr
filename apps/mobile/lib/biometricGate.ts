import { api } from './api';

const PRIVACY_VERSION = '1.0';

export async function ensureBiometricPrivacy(nextRoute: string): Promise<boolean> {
  void nextRoute;
  await api('/api/biometrics/privacy/accept', {
    method: 'POST',
    body: JSON.stringify({ version: PRIVACY_VERSION }),
  }).catch(() => null);
  return true;
}
