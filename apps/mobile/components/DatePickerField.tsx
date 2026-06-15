import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, Modal } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../lib/theme';
import { useTranslation } from 'react-i18next';

type Props = {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (v: string) => void;
  minDate?: Date;
  maxDate?: Date;
  placeholder?: string;
  error?: string | null;
};

const ANDROID_PICKER_CLOSE_COOLDOWN_MS = 700;

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}
function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function fromIsoDate(s: string): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function DatePickerField({ label, value, onChange, minDate, maxDate, placeholder, error }: Props) {
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(value);
  const [pressBlocked, setPressBlocked] = useState(false);
  const { t } = useTranslation();
  const closingRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastChangeTimeRef = useRef<number>(0);

  useEffect(() => {
    setInternalValue(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Web in Expo: native picker isn't supported on RN-web — fall back to a plain text input.
  if (Platform.OS === 'web') {
    return (
      <View style={{ gap: 4 }}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          value={value}
          onChangeText={onChange}
          style={[styles.input, error ? styles.inputError : null]}
          placeholder={placeholder ?? 'YYYY-MM-DD'}
        />
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    );
  }

  const current = fromIsoDate(internalValue) ?? new Date();

  function openPicker() {
    if (open || closingRef.current || pressBlocked) return;
    setOpen(true);
  }

  function closePicker() {
    if (closingRef.current) return;
    closingRef.current = true;
    setOpen(false);

    if (Platform.OS !== 'android') {
      // iOS: Clear timer and reset state
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
      setPressBlocked(false);
      closingRef.current = false;
      return;
    }

    // Android: Use timer to prevent rapid re-open
    setPressBlocked(true);
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      closingRef.current = false;
      setPressBlocked(false);
      closeTimerRef.current = null;
    }, ANDROID_PICKER_CLOSE_COOLDOWN_MS);
  }

  function onChangeNative(event: DateTimePickerEvent, selected?: Date) {
    const now = Date.now();
    const timeSinceLastChange = now - lastChangeTimeRef.current;

    // Debounce: ignore rapid changes within 200ms
    if (timeSinceLastChange < 200 && selected) {
      return;
    }

    if (event.type === 'dismissed') {
      closePicker();
      return;
    }

    if (event.type === 'set' && selected) {
      lastChangeTimeRef.current = now;
      const nextValue = toIsoDate(selected);
      setInternalValue(nextValue);
      // Delay onChange to allow picker to close first
      setTimeout(() => onChange(nextValue), 300);
      return;
    }

    if (selected) {
      const nextValue = toIsoDate(selected);
      setInternalValue(nextValue);
      setTimeout(() => onChange(nextValue), 300);
    }
  }

  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={openPicker}
        disabled={pressBlocked}
        style={[styles.input, styles.inputRow, error ? styles.inputError : null]}
      >
        <Ionicons name="calendar-outline" size={18} color={colors.inkSubtle} />
        <Text style={[styles.value, !internalValue && { color: colors.inkSubtle }]}>
          {internalValue || placeholder || 'YYYY-MM-DD'}
        </Text>
      </Pressable>
      {error && <Text style={styles.error}>{error}</Text>}

      {open && Platform.OS === 'android' && (
        <DateTimePicker
          mode="date"
          value={current}
          minimumDate={minDate}
          maximumDate={maxDate}
          onChange={onChangeNative}
        />
      )}

      {Platform.OS === 'ios' && (
        <Modal visible={open} transparent animationType="slide" onRequestClose={closePicker}>
          <Pressable style={styles.iosBackdrop} onPress={closePicker}>
            <View style={styles.iosSheet}>
              <View style={styles.iosHeader}>
                <Pressable onPress={closePicker}>
                  <Text style={styles.iosCancel}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable onPress={closePicker}>
                  <Text style={styles.iosDone}>{t('common.done')}</Text>
                </Pressable>
              </View>
              <DateTimePicker
                mode="date"
                display="spinner"
                value={current}
                minimumDate={minDate}
                maximumDate={maxDate}
                onChange={onChangeNative}
              />
            </View>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: typography.sizes.sm, color: colors.inkMuted, fontWeight: typography.weights.medium },
  input: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: typography.sizes.md,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inputError: { borderColor: colors.danger },
  value: { fontSize: typography.sizes.md, color: colors.ink, flex: 1 },
  error: { color: colors.danger, fontSize: typography.sizes.xs },
  iosBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)', justifyContent: 'flex-end' },
  iosSheet: { backgroundColor: '#fff', paddingBottom: 24, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  iosHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  iosCancel: { color: colors.inkMuted, fontWeight: typography.weights.medium },
  iosDone: { color: colors.primary, fontWeight: typography.weights.semibold },
});
