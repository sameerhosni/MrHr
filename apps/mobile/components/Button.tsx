import { Pressable, Text, StyleSheet, ActivityIndicator, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { colors, radius, typography } from '../lib/theme';

type Variant = 'primary' | 'secondary' | 'ghost';

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  style,
  textStyle,
}: {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const styles = getStyles(variant);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.base, style, pressed && { opacity: 0.9 }, (disabled || loading) && { opacity: 0.6 }]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : colors.primary} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon}
          <Text style={[styles.text, textStyle]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

function getStyles(variant: Variant) {
  const isPrimary = variant === 'primary';
  const isGhost = variant === 'ghost';
  return StyleSheet.create({
    base: {
      paddingVertical: 14,
      paddingHorizontal: 20,
      borderRadius: radius.xl,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isPrimary ? colors.primary : isGhost ? 'transparent' : colors.primaryLight,
      borderWidth: isGhost ? 1 : 0,
      borderColor: colors.border,
    },
    text: {
      color: isPrimary ? '#fff' : colors.primary,
      fontWeight: typography.weights.semibold,
      fontSize: typography.sizes.md,
    },
  });
}
