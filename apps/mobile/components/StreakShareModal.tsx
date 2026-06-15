import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { LinearGradient } from 'expo-linear-gradient';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { STREAK_BADGE_LABELS, STREAK_BADGE_THRESHOLDS } from '../context/AppContext';

interface Props {
  visible: boolean;
  userName: string;
  streak: number;
  onDismiss: () => void;
  onSimulateNextDay?: () => void;
}

function nearestBadge(streak: number) {
  let earned = 0;
  for (const t of STREAK_BADGE_THRESHOLDS) {
    if (streak >= t) earned = t;
  }
  return earned;
}

function buildShareText(name: string, streak: number) {
  const earned = nearestBadge(streak);
  const label = earned > 0 ? STREAK_BADGE_LABELS[earned]?.title ?? `${streak}-Day Streak` : `${streak}-Day Streak`;
  return `🔥 ${name.split(' ')[0]} just hit a ${streak}-day check-in streak with WorkForce — earning the ${label} badge! Building habits, one check-in at a time. #WorkForceStreak`;
}

export function StreakShareModal({ visible, userName, streak, onDismiss, onSimulateNextDay }: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  const scale = useRef(new Animated.Value(0.92)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const cardRef = useRef<View>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 7, tension: 80, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
      ]).start();
    } else {
      scale.setValue(0.92);
      opacity.setValue(0);
      setToast(null);
      setDownloading(false);
    }
  }, [visible, scale, opacity]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2000);
  };

  const earned = nearestBadge(streak);
  const badgeLabel = earned > 0 ? STREAK_BADGE_LABELS[earned] : null;
  const shareText = buildShareText(userName, streak);

  const handleCopy = async () => {
    try {
      const clipboard = (globalThis as any).navigator?.clipboard;
      if (Platform.OS === 'web' && clipboard) {
        await clipboard.writeText(shareText);
      }
      showToast(t('streakShare.copied'));
    } catch {
      showToast(t('streakShare.copyFailed'));
    }
  };

  const captureCardPng = async () => {
    if (!cardRef.current) throw new Error('Share card is not ready');
    const uri = await captureRef(cardRef, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
    });
    const target = `${FileSystem.cacheDirectory}workforce-streak-${Date.now()}.png`;
    await FileSystem.copyAsync({ from: uri, to: target });
    return target;
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      if (Platform.OS === 'web') {
        showToast(t('streakShare.mobileOnly'));
        return;
      }

      const uri = await captureCardPng();
      const permission = await MediaLibrary.requestPermissionsAsync();
      if (permission.granted) {
        await MediaLibrary.saveToLibraryAsync(uri);
        showToast(t('streakShare.savedPhotos'));
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Save streak PNG',
          UTI: 'public.png',
        });
        showToast(t('streakShare.readyToSave'));
        return;
      }

      showToast(t('streakShare.photoRequired'));
    } catch (error) {
      console.error('[streak-share] download failed', error);
      showToast(t('streakShare.downloadFailed'));
    } finally {
      setDownloading(false);
    }
  };

  const handleWhatsApp = async () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    const browserWindow = (globalThis as any).window;
    if (Platform.OS === 'web' && browserWindow) {
      browserWindow.open(url, '_blank');
      showToast(t('streakShare.openingWhatsApp'));
      return;
    }
    try {
      await Share.share({ message: shareText });
    } catch {}
  };

  const handleLinkedIn = () => {
    const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://workforce.app')}&summary=${encodeURIComponent(shareText)}`;
    const browserWindow = (globalThis as any).window;
    if (Platform.OS === 'web' && browserWindow) {
      browserWindow.open(linkedinUrl, '_blank');
      showToast(t('streakShare.openingLinkedIn'));
    } else {
      Share.share({ message: shareText });
    }
  };

  if (!visible) return null;

  const s = styles(colors);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss} hardwareAccelerated>
      <View style={s.overlay}>
        <Pressable style={s.backdropDismiss} onPress={onDismiss} />
        <Animated.View
          style={[
            s.sheet,
            { backgroundColor: colors.card, opacity, transform: [{ scale }] },
          ]}
          testID="streak-share-modal"
        >
          <View style={s.headerRow}>
            <Text style={[s.headerTitle, { color: colors.foreground }]}>{t('streakShare.shareStreak')}</Text>
            <TouchableOpacity hitSlop={10} onPress={onDismiss}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {/* Shareable card preview */}
          <View ref={cardRef} collapsable={false} style={s.cardWrap} testID="streak-share-card">
            <LinearGradient
              colors={['#1e40af', '#2563eb', '#3b82f6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={s.card}
            >
              <Text style={s.brand}>WORKFORCE</Text>
              <Text style={s.streakNumber}>{streak}</Text>
              <Text style={s.streakLabel}>{t('streakShare.dayStreak')}</Text>
              {badgeLabel && (
                <View style={s.badgeRow}>
                  <Text style={s.badgeText}>{badgeLabel.title} {badgeLabel.emoji}</Text>
                </View>
              )}
              <Text style={s.cardName}>{userName}</Text>
              <Text style={s.cardFooter}>{t('streakShare.poweredBy')}</Text>
            </LinearGradient>
          </View>

          <View style={s.actionsGrid}>
            <TouchableOpacity testID="streak-share-copy" style={[s.actionBtn, { borderColor: colors.border }]} onPress={handleCopy}>
              <Feather name="copy" size={18} color={colors.primary} />
              <Text style={[s.actionLabel, { color: colors.foreground }]}>{t('streakShare.copy')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="streak-share-download"
              style={[s.actionBtn, { borderColor: colors.border }, downloading && s.actionDisabled]}
              onPress={handleDownload}
              disabled={downloading}
            >
              <Feather name="download" size={18} color={colors.primary} />
              <Text style={[s.actionLabel, { color: colors.foreground }]}>{downloading ? t('streakShare.saving') : t('streakShare.downloadPng')}</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="streak-share-whatsapp" style={[s.actionBtn, { borderColor: colors.border, backgroundColor: '#25d36622' }]} onPress={handleWhatsApp}>
              <MaterialCommunityIcons name="whatsapp" size={20} color="#25D366" />
              <Text style={[s.actionLabel, { color: colors.foreground }]}>WhatsApp</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="streak-share-linkedin" style={[s.actionBtn, { borderColor: colors.border, backgroundColor: '#0a66c222' }]} onPress={handleLinkedIn}>
              <MaterialCommunityIcons name="linkedin" size={20} color="#0A66C2" />
              <Text style={[s.actionLabel, { color: colors.foreground }]}>LinkedIn</Text>
            </TouchableOpacity>
          </View>

          {toast && (
            <View style={s.toast}>
              <Feather name="check-circle" size={14} color="#10b981" />
              <Text style={s.toastText}>{toast}</Text>
            </View>
          )}

          {onSimulateNextDay && (
            <TouchableOpacity
              testID="streak-simulate-next-day"
              onPress={() => { onSimulateNextDay(); showToast(t('streakShare.nextDayToast')); }}
              style={s.devRow}
            >
              <Feather name="fast-forward" size={13} color={colors.mutedForeground} />
              <Text style={[s.devText, { color: colors.mutedForeground }]}>{t('streakShare.simulateNextDay')}</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 16,
    },
    backdropDismiss: {
      ...StyleSheet.absoluteFillObject,
    },
    sheet: {
      width: '100%',
      maxWidth: 420,
      borderRadius: 24,
      padding: 18,
      gap: 14,
    },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle: { fontSize: 17, fontWeight: '800' },
    cardWrap: { borderRadius: 20, overflow: 'hidden' },
    card: {
      paddingVertical: 28,
      paddingHorizontal: 18,
      alignItems: 'center',
      gap: 4,
    },
    brand: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '800', letterSpacing: 3, marginBottom: 4 },
    streakNumber: { color: '#fff', fontSize: 92, fontWeight: '900', lineHeight: 100 },
    streakLabel: { color: 'rgba(255,255,255,0.95)', fontSize: 16, fontWeight: '800', letterSpacing: 1.5 },
    badgeRow: {
      marginTop: 10,
      backgroundColor: 'rgba(255,255,255,0.15)',
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 20,
    },
    badgeText: { color: '#fde047', fontWeight: '800', fontSize: 13 },
    cardName: { color: '#fff', fontSize: 16, fontWeight: '700', marginTop: 16 },
    cardFooter: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 2 },
    actionsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    actionBtn: {
      flexBasis: '48%',
      flexGrow: 1,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    actionLabel: { fontSize: 13, fontWeight: '700' },
    actionDisabled: { opacity: 0.55 },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'center',
      backgroundColor: 'rgba(16,185,129,0.12)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
    },
    toastText: { fontSize: 12, fontWeight: '600', color: '#047857' },
    devRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingTop: 6,
    },
    devText: { fontSize: 11, fontStyle: 'italic' },
  });
