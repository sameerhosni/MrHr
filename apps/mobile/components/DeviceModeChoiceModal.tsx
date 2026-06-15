import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';

interface Props {
  visible: boolean;
  onClose: () => void;
  onChoosePersonal: () => void;
  onChooseKiosk: () => void;
}

export function DeviceModeChoiceModal({ visible, onClose, onChoosePersonal, onChooseKiosk }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const s = styles(colors, insets);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.handle} />

          <View style={s.headerIcon}>
            <MaterialCommunityIcons name="cellphone-link" size={28} color={colors.primary} />
          </View>
          <Text style={s.title}>{t('deviceMode.title')}</Text>
          <Text style={s.subtitle}>
            {t('deviceMode.subtitle')}
          </Text>

          {/* Option A: Personal device */}
          <TouchableOpacity
            style={[s.option, { borderColor: '#0ea5e930' }]}
            onPress={onChoosePersonal}
            activeOpacity={0.85}
          >
            <View style={[s.optionIcon, { backgroundColor: '#0ea5e918' }]}>
              <MaterialCommunityIcons name="cellphone" size={28} color="#0ea5e9" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={s.optionTitleRow}>
                <Text style={s.optionTitle}>{t('deviceMode.personalTitle')}</Text>
                <View style={[s.miniBadge, { backgroundColor: '#0ea5e918' }]}>
                  <Text style={[s.miniBadgeText, { color: '#0ea5e9' }]}>{t('deviceMode.recommended')}</Text>
                </View>
              </View>
              <Text style={s.optionDesc}>{t('deviceMode.personalDesc')}</Text>
              <View style={s.optionTags}>
                <View style={s.tag}><Feather name="check" size={10} color="#0ea5e9" /><Text style={[s.tagText, { color: '#0ea5e9' }]}>{t('deviceMode.oneTap')}</Text></View>
                <View style={s.tag}><Feather name="check" size={10} color="#0ea5e9" /><Text style={[s.tagText, { color: '#0ea5e9' }]}>{t('deviceMode.worksAnywhere')}</Text></View>
              </View>
            </View>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>

          {/* Option B: Kiosk */}
          <TouchableOpacity
            style={[s.option, { borderColor: '#6366f130' }]}
            onPress={onChooseKiosk}
            activeOpacity={0.85}
          >
            <View style={[s.optionIcon, { backgroundColor: '#6366f118' }]}>
              <MaterialCommunityIcons name="tablet-cellphone" size={28} color="#6366f1" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.optionTitle}>{t('deviceMode.kioskTitle')}</Text>
              <Text style={s.optionDesc}>{t('deviceMode.kioskDesc')}</Text>
              <View style={s.optionTags}>
                <View style={[s.tag, { backgroundColor: '#6366f112' }]}><Feather name="check" size={10} color="#6366f1" /><Text style={[s.tagText, { color: '#6366f1' }]}>{t('deviceMode.alwaysLocation')}</Text></View>
                <View style={[s.tag, { backgroundColor: '#6366f112' }]}><Feather name="check" size={10} color="#6366f1" /><Text style={[s.tagText, { color: '#6366f1' }]}>{t('deviceMode.kioskLock')}</Text></View>
              </View>
            </View>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>

          {/* Cancel */}
          <TouchableOpacity style={s.cancel} onPress={onClose}>
            <Text style={s.cancelText}>{t('common.skip')}</Text>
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
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: Math.max(insets.bottom + 18, 28),
      gap: 12,
    },
    handle: {
      width: 40, height: 4, backgroundColor: colors.border, borderRadius: 2,
      alignSelf: 'center', marginBottom: 4,
    },
    headerIcon: {
      width: 56, height: 56, borderRadius: 16,
      backgroundColor: colors.primary + '15',
      alignItems: 'center', justifyContent: 'center',
      alignSelf: 'center', marginBottom: 4,
    },
    title: {
      fontSize: 20, fontWeight: '800', color: colors.foreground, textAlign: 'center',
    },
    subtitle: {
      fontSize: 13, color: colors.mutedForeground, textAlign: 'center', lineHeight: 19,
      marginBottom: 4,
    },
    option: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      borderWidth: 1.5, borderRadius: 18,
      backgroundColor: colors.background,
      padding: 14,
    },
    optionIcon: {
      width: 56, height: 56, borderRadius: 14,
      alignItems: 'center', justifyContent: 'center',
    },
    optionTitleRow: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
    },
    optionTitle: {
      fontSize: 15, fontWeight: '800', color: colors.foreground,
    },
    optionDesc: {
      fontSize: 12, color: colors.mutedForeground, marginTop: 2, lineHeight: 17,
    },
    optionTags: {
      flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6,
    },
    tag: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: '#0ea5e912',
      borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3,
    },
    tagText: {
      fontSize: 10, fontWeight: '700',
    },
    miniBadge: {
      borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2,
    },
    miniBadgeText: {
      fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5,
    },
    cancel: {
      alignItems: 'center', paddingVertical: 10,
    },
    cancelText: {
      fontSize: 14, fontWeight: '600', color: colors.mutedForeground,
    },
  });
