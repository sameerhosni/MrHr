import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, Modal, TouchableOpacity } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colors, radius, spacing, typography } from '../lib/theme';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

const ANDROID_PICKER_CLOSE_COOLDOWN_MS = 700;

export function DatePicker({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  error,
}: {
  label: string;
  value: string;
  onChange: (date: string) => void;
  placeholder?: string;
  error?: string;
}) {
  const [show, setShow] = useState(false);
  const [tempDate, setTempDate] = useState<Date | null>(null);
  const [pressBlocked, setPressBlocked] = useState(false);
  const { t } = useTranslation();
  const closingRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const parseDate = (dateString: string): Date | null => {
    if (!dateString) return null;
    const parts = dateString.split('-');
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
    return new Date(year, month - 1, day);
  };

  const handleChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (selectedDate) {
      setTempDate(selectedDate);
    }
  };

  const handlePress = () => {
    if (show || closingRef.current || pressBlocked) return;
    setShow(true);
    setTempDate(parseDate(value));
  };

  const handleDone = () => {
    if (tempDate) {
      onChange(formatDate(tempDate));
    }
    setShow(false);
    setTempDate(null);
  };

  const handleClose = () => {
    setShow(false);
    setTempDate(null);
    if (Platform.OS !== 'android') return;

    closingRef.current = true;
    setPressBlocked(true);
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      closingRef.current = false;
      setPressBlocked(false);
      closeTimerRef.current = null;
    }, ANDROID_PICKER_CLOSE_COOLDOWN_MS);
  };

  const displayValue = value || placeholder;
  const parsedDate = parseDate(value);

  // iOS: Always render modal when show is true
  // Android: Render picker inline when show is true
  return (
    <>
      <View style={styles.container}>
        <Text style={styles.label}>{label}</Text>
        <Pressable onPress={handlePress} disabled={pressBlocked} style={error ? [styles.input, styles.inputError] : styles.input}>
          <Text style={[styles.text, !value && styles.placeholder]}>{displayValue}</Text>
        </Pressable>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      {show && Platform.OS === 'ios' && (
        <Modal
          visible={show}
          transparent
          animationType="slide"
          onRequestClose={handleClose}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={handleClose}
            style={styles.modalOverlay}
          >
            <TouchableOpacity activeOpacity={1} style={styles.modalContent}>
              <SafeAreaView edges={['bottom']}>
                <View style={styles.modalHeader}>
                  <TouchableOpacity onPress={handleClose} style={styles.modalButton}>
                    <Text style={styles.modalButtonText}>{t('common.cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleDone} style={styles.modalButton}>
                    <Text style={[styles.modalButtonText, styles.modalButtonDone]}>{t('common.done')}</Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={tempDate || parsedDate || new Date()}
                  mode="date"
                  display="default"
                  onChange={handleChange}
                  style={styles.picker}
                />
              </SafeAreaView>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {show && Platform.OS !== 'ios' && (
        <DateTimePicker
          value={parsedDate || new Date()}
          mode="date"
          display="default"
          onChange={(e, date) => {
            if (closingRef.current) return;
            handleClose();
            if (date) {
              const nextValue = formatDate(date);
              setTimeout(() => onChange(nextValue), 0);
            }
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  label: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
    fontWeight: typography.weights.medium,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: typography.sizes.md,
    minHeight: 48,
  },
  inputError: {
    borderColor: colors.danger,
  },
  text: {
    fontSize: typography.sizes.md,
    color: colors.ink,
  },
  placeholder: {
    color: colors.inkSubtle,
  },
  error: {
    fontSize: typography.sizes.xs,
    color: colors.danger,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  modalButtonText: {
    fontSize: typography.sizes.md,
    color: colors.primary,
    fontWeight: typography.weights.medium,
  },
  modalButtonDone: {
    fontWeight: typography.weights.semibold,
  },
  picker: {
    width: '100%',
  },
});
