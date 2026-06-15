import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { useApp } from '../context/AppContext';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const SHIFT_TEMPLATES = [
  { id: 'morning', nameKey: 'shift.names.morning', icon: 'weather-sunset', color: '#f59e0b', start: '09:00', end: '17:00' },
  { id: 'evening', nameKey: 'shift.names.evening', icon: 'weather-sunset-down', color: '#6366f1', start: '14:00', end: '22:00' },
  { id: 'night', nameKey: 'shift.names.night', icon: 'weather-night', color: '#0ea5e9', start: '22:00', end: '06:00' },
  { id: 'custom', nameKey: 'addShift.custom', icon: 'calendar-edit', color: '#10b981', start: '10:00', end: '18:00' },
] as const;
type ShiftTemplate = typeof SHIFT_TEMPLATES[number];
const DEFAULT_TEMPLATE: ShiftTemplate = SHIFT_TEMPLATES[0];

const TIME_OPTIONS = ['06:00','07:00','08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00','22:00','23:00','00:00','01:00','02:00','03:00','04:00','05:00'];

function nextDates(count = 7): { iso: string; label: string; sub: string }[] {
  const today = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return {
      iso: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString([], { weekday: 'short' }),
      sub: d.toLocaleDateString([], { day: 'numeric', month: 'short' }),
    };
  });
}

function defaultDate() {
  return nextDates()[0]?.iso ?? new Date().toISOString().slice(0, 10);
}

export function AddShiftModal({ visible, onClose }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { addCustomShift } = useApp();

  const [template, setTemplate] = useState<ShiftTemplate>(DEFAULT_TEMPLATE);
  const [date, setDate] = useState(defaultDate());
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:00');
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);

  const dates = nextDates();
  const s = styles(colors, insets);

  const reset = () => {
    setTemplate(DEFAULT_TEMPLATE);
    setDate(dates[0]?.iso ?? defaultDate());
    setStart('09:00');
    setEnd('17:00');
    setNotes('');
    setSaved(false);
  };

  const handleClose = () => {
    onClose();
    setTimeout(reset, 300);
  };

  const handleSave = async () => {
    await addCustomShift({
      name: t(template.nameKey),
      type: template.id,
      date,
      startTime: start,
      endTime: end,
      notes: notes.trim() || undefined,
    });
    setSaved(true);
    setTimeout(handleClose, 1100);
  };

  const pickTemplate = (t: ShiftTemplate) => {
    setTemplate(t);
    setStart(t.start);
    setEnd(t.end);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.header}>
            <View style={[s.headerIcon, { backgroundColor: template.color + '18' }]}>
              <MaterialCommunityIcons name={template.icon as any} size={22} color={template.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{t('addShift.title')}</Text>
              <Text style={s.subtitle}>{t('addShift.subtitle')}</Text>
            </View>
            <TouchableOpacity style={s.closeBtn} onPress={handleClose}>
              <Feather name="x" size={18} color={colors.foreground} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 480 }} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
            {/* Template picker */}
            <Text style={s.sectionLabel}>{t('addShift.shiftType')}</Text>
            <View style={s.templatesRow}>
              {SHIFT_TEMPLATES.map((option) => {
                const active = template.id === option.id;
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[s.templateChip, active && { borderColor: option.color, backgroundColor: option.color + '10' }]}
                    onPress={() => pickTemplate(option)}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name={option.icon as any} size={16} color={active ? option.color : colors.mutedForeground} />
                    <Text style={[s.templateChipText, active && { color: option.color }]}>{t(option.nameKey)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Date picker */}
            <Text style={s.sectionLabel}>{t('selfService.date')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.datesRow}>
              {dates.map((d) => {
                const active = d.iso === date;
                return (
                  <TouchableOpacity
                    key={d.iso}
                    style={[s.dateCard, active && { borderColor: template.color, backgroundColor: template.color + '10' }]}
                    onPress={() => setDate(d.iso)}
                    activeOpacity={0.85}
                  >
                    <Text style={[s.dateLabel, active && { color: template.color }]}>{d.label}</Text>
                    <Text style={[s.dateSub, active && { color: template.color, fontWeight: '800' }]}>{d.sub}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Times */}
            <Text style={s.sectionLabel}>{t('addShift.time')}</Text>
            <View style={s.timeRow}>
              <View style={s.timeBox}>
                <Text style={s.timeBoxLabel}>{t('addShift.start')}</Text>
                <ScrollView style={s.timeScroller} showsVerticalScrollIndicator={false}>
                  {TIME_OPTIONS.map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[s.timeOption, start === t && { backgroundColor: template.color + '18' }]}
                      onPress={() => setStart(t)}
                    >
                      <Text style={[s.timeOptionText, start === t && { color: template.color, fontWeight: '800' }]}>{t}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
              <View style={s.timeBox}>
                <Text style={s.timeBoxLabel}>{t('addShift.end')}</Text>
                <ScrollView style={s.timeScroller} showsVerticalScrollIndicator={false}>
                  {TIME_OPTIONS.map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[s.timeOption, end === t && { backgroundColor: template.color + '18' }]}
                      onPress={() => setEnd(t)}
                    >
                      <Text style={[s.timeOptionText, end === t && { color: template.color, fontWeight: '800' }]}>{t}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>

            {/* Notes */}
            <Text style={s.sectionLabel}>{t('addShift.notesOptional')}</Text>
            <TextInput
              style={s.notesInput}
              placeholder={t('addShift.notesPlaceholder')}
              placeholderTextColor={colors.mutedForeground}
              value={notes}
              onChangeText={setNotes}
              multiline
            />
          </ScrollView>

          {/* Save */}
          <TouchableOpacity
            style={[s.saveBtn, { backgroundColor: saved ? '#10b981' : template.color }]}
            onPress={handleSave}
            disabled={saved}
            activeOpacity={0.85}
          >
            <Feather name={saved ? 'check' : 'calendar'} size={17} color="#fff" />
            <Text style={s.saveBtnText}>{saved ? t('addShift.scheduled') : t('addShift.schedule')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: Math.max(insets.bottom + 16, 24),
      gap: 14,
    },
    handle: {
      width: 40, height: 4, backgroundColor: colors.border, borderRadius: 2,
      alignSelf: 'center', marginBottom: 4,
    },
    header: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
    },
    headerIcon: {
      width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    },
    title: {
      fontSize: 18, fontWeight: '800', color: colors.foreground,
    },
    subtitle: {
      fontSize: 12, color: colors.mutedForeground, marginTop: 2,
    },
    closeBtn: {
      width: 32, height: 32, borderRadius: 10, backgroundColor: colors.muted,
      alignItems: 'center', justifyContent: 'center',
    },
    sectionLabel: {
      fontSize: 12, fontWeight: '700', color: colors.mutedForeground,
      textTransform: 'uppercase', letterSpacing: 0.6,
      marginTop: 12, marginBottom: 8,
    },
    templatesRow: {
      flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    },
    templateChip: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      borderWidth: 1.5, borderColor: colors.border,
      borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8,
    },
    templateChipText: {
      fontSize: 12, fontWeight: '700', color: colors.foreground,
    },
    datesRow: {
      gap: 8, paddingRight: 16,
    },
    dateCard: {
      borderWidth: 1.5, borderColor: colors.border,
      borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8,
      alignItems: 'center', minWidth: 58,
    },
    dateLabel: {
      fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase',
    },
    dateSub: {
      fontSize: 13, fontWeight: '700', color: colors.foreground, marginTop: 2,
    },
    timeRow: {
      flexDirection: 'row', gap: 10,
    },
    timeBox: {
      flex: 1,
      borderWidth: 1, borderColor: colors.border, borderRadius: 12,
      backgroundColor: colors.background,
      overflow: 'hidden',
    },
    timeBoxLabel: {
      fontSize: 11, fontWeight: '700', color: colors.mutedForeground,
      textTransform: 'uppercase', letterSpacing: 0.6,
      paddingHorizontal: 10, paddingVertical: 6,
      backgroundColor: colors.muted,
    },
    timeScroller: {
      maxHeight: 120,
    },
    timeOption: {
      paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center',
    },
    timeOptionText: {
      fontSize: 14, fontWeight: '600', color: colors.foreground,
    },
    notesInput: {
      borderWidth: 1, borderColor: colors.border, borderRadius: 12,
      backgroundColor: colors.background,
      paddingHorizontal: 12, paddingVertical: 10,
      color: colors.foreground, fontSize: 14,
      minHeight: 60, textAlignVertical: 'top',
      ...Platform.select({ web: { outlineStyle: 'none' as any } }),
    },
    saveBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderRadius: 14, paddingVertical: 14,
    },
    saveBtnText: {
      fontSize: 15, fontWeight: '700', color: '#fff',
    },
  });
