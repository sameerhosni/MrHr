import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppMenu } from '../../components/AppMenu';
import { useColors } from '../../hooks/useColors';

export default function Menu() {
  const colors = useColors();
  const [menuOpen, setMenuOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setMenuOpen(true);
    }, []),
  );

  const handleMenuClose = useCallback(() => {
    setMenuOpen(false);
    router.replace('/(tabs)');
  }, []);

  const handleMenuNavigate = useCallback((path: string) => {
    setMenuOpen(false);
    router.replace(path as any);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppMenu visible={menuOpen} onClose={handleMenuClose} onNavigate={handleMenuNavigate} />
    </View>
  );
}
