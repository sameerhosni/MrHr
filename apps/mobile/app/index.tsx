import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';

export default function Index() {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  if (!ready) return null;
  return <Redirect href={user ? '/(tabs)' : '/welcome'} />;
}
