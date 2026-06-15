import { Feather, MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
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
import { Location } from '../context/AppContext';
import { api } from '../lib/api';

interface Props {
  visible: boolean;
  detectedLocation: Location | null;
  userRole: 'employee' | 'manager' | 'admin';
  onConfirm: (location: Location) => void;
  onClose: () => void;
}

type FlowState = 'confirm' | 'wrong_retrying' | 'wrong_manual' | 'wrong_employee_message';
type ManualLocationPrediction = {
  placeId: string;
  label: string;
};
type ManualLocationCandidate = ManualLocationPrediction;

const GREEN = '#10b981';
const GREEN_BG = '#10b98112';
const GREEN_BORDER = '#10b98130';

function createPlacesSessionToken() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function RadarPulse() {
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;
  const op1 = useRef(new Animated.Value(0.6)).current;
  const op2 = useRef(new Animated.Value(0.4)).current;
  const op3 = useRef(new Animated.Value(0.2)).current;

  useEffect(() => {
    const makeRingAnim = (scale: Animated.Value, opacity: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(scale, { toValue: 1.8, duration: 1400, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0, duration: 1400, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.6, duration: 0, useNativeDriver: true }),
          ]),
        ])
      );

    const a1 = makeRingAnim(ring1, op1, 0);
    const a2 = makeRingAnim(ring2, op2, 460);
    const a3 = makeRingAnim(ring3, op3, 920);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, []);

  const ringStyle = {
    position: 'absolute' as const,
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: GREEN,
    alignSelf: 'center' as const,
  };

  return (
    <View style={{ width: 80, height: 80, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[ringStyle, { opacity: op1, transform: [{ scale: ring1 }] }]} />
      <Animated.View style={[ringStyle, { opacity: op2, transform: [{ scale: ring2 }] }]} />
      <Animated.View style={[ringStyle, { opacity: op3, transform: [{ scale: ring3 }] }]} />
      <View style={{
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: GREEN + '20',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: GREEN + '50',
        zIndex: 10,
      }}>
        <MaterialIcons name="location-on" size={30} color={GREEN} />
      </View>
    </View>
  );
}

export function LocationConfirmModal({ visible, detectedLocation, onConfirm, onClose }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [flowState, setFlowState] = useState<FlowState>('confirm');
  const [retrying, setRetrying] = useState(false);
  const [manualSearch, setManualSearch] = useState('');
  const [manualSearching, setManualSearching] = useState(false);
  const [manualSelectingPlaceId, setManualSelectingPlaceId] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualCandidates, setManualCandidates] = useState<ManualLocationCandidate[]>([]);
  const manualSearchSeq = useRef(0);
  const manualSessionToken = useRef(createPlacesSessionToken());

  // Pin drop animation
  const pinY = useRef(new Animated.Value(-30)).current;
  const pinO = useRef(new Animated.Value(0)).current;
  const shadowS = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setFlowState('confirm');
      setManualSearch('');
      setManualError(null);
      setManualCandidates([]);
      setManualSearching(false);
      setManualSelectingPlaceId(null);
      manualSessionToken.current = createPlacesSessionToken();
      pinY.setValue(-30);
      pinO.setValue(0);
      shadowS.setValue(0);
      setTimeout(() => {
        Animated.parallel([
          Animated.spring(pinY, { toValue: 0, tension: 180, friction: 7, useNativeDriver: true }),
          Animated.timing(pinO, { toValue: 1, duration: 200, useNativeDriver: true }),
          Animated.spring(shadowS, { toValue: 1, tension: 120, friction: 10, useNativeDriver: true }),
        ]).start();
      }, 350);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || flowState !== 'wrong_manual') return undefined;
    const query = manualSearch.trim();
    setManualError(null);
    if (query.length < 3) {
      setManualSearching(false);
      setManualCandidates([]);
      return undefined;
    }

    const timer = setTimeout(() => {
      void searchManualLocation(query);
    }, 350);

    return () => clearTimeout(timer);
  }, [visible, flowState, manualSearch]);

  const handleWrongLocation = () => {
    setFlowState('wrong_retrying');
  };

  const handleRetry = async () => {
    setRetrying(true);
    await new Promise<void>((resolve) => setTimeout(resolve, 2000));
    setRetrying(false);
    setFlowState('confirm');
  };

  const handleManualSearch = () => {
    setManualError(null);
    setManualCandidates([]);
    setFlowState('wrong_manual');
  };

  const searchManualLocation = async (query: string) => {
    const seq = manualSearchSeq.current + 1;
    manualSearchSeq.current = seq;
    setManualSearching(true);
    setManualError(null);
    setManualCandidates([]);

    try {
      const result = await api<{ predictions: ManualLocationPrediction[] }>('/api/company/places/autocomplete', {
        method: 'POST',
        body: JSON.stringify({
          input: query,
          sessionToken: manualSessionToken.current,
        }),
      });
      if (manualSearchSeq.current !== seq) return;
      if (result.predictions.length === 0) {
        setManualError(t('locationConfirm.manualNoResults'));
        return;
      }
      setManualCandidates(result.predictions);
    } catch {
      if (manualSearchSeq.current !== seq) return;
      setManualError(t('locationConfirm.manualSearchError'));
    } finally {
      if (manualSearchSeq.current === seq) setManualSearching(false);
    }
  };

  const handleSelectLocation = async (candidate: ManualLocationCandidate) => {
    setManualSelectingPlaceId(candidate.placeId);
    setManualError(null);
    try {
      const result = await api<{ place: { id: string; label: string; latitude: number; longitude: number } }>('/api/company/places/details', {
        method: 'POST',
        body: JSON.stringify({
          placeId: candidate.placeId,
          sessionToken: manualSessionToken.current,
        }),
      });
      const label = result.place.label || candidate.label || manualSearch.trim() || t('locationConfirm.manualLocation');
      const [name] = label.split(',');
      onConfirm({
        id: result.place.id || `manual-${Date.now()}`,
        name: name?.trim() || t('locationConfirm.manualLocation'),
        address: label,
        latitude: result.place.latitude,
        longitude: result.place.longitude,
        radiusMeters: detectedLocation?.radiusMeters,
      });
      manualSessionToken.current = createPlacesSessionToken();
      setFlowState('confirm');
    } catch {
      setManualError(t('locationConfirm.manualSearchError'));
    } finally {
      setManualSelectingPlaceId(null);
    }
  };

  const handleConfirmDetected = () => {
    if (detectedLocation) {
      onConfirm(detectedLocation);
    }
  };

  const handleClose = () => {
    setFlowState('confirm');
    onClose();
  };

  const s = styles(colors, insets);
  const isManualSearch = flowState === 'wrong_manual';

  const coordsText = detectedLocation
    ? `${detectedLocation.latitude.toFixed(4)}° N, ${Math.abs(detectedLocation.longitude).toFixed(4)}° W`
    : null;

  return (
    <Modal
      visible={visible}
      transparent={!isManualSearch}
      animationType="slide"
      onRequestClose={handleClose}
      presentationStyle={isManualSearch ? 'fullScreen' : 'overFullScreen'}
    >
      <View style={isManualSearch ? s.fullOverlay : s.overlay}>
        <View style={isManualSearch ? s.fullSheet : s.sheet}>
          {flowState === 'confirm' && (
            <>
              <View style={s.handle} />

              {/* ── MAP TILE HERO ── */}
              <View style={s.mapTile}>
                {/* Grid lines horizontal */}
                <View style={[StyleSheet.absoluteFillObject, { justifyContent: 'space-evenly' }]}>
                  <View style={s.gridLineH} />
                  <View style={s.gridLineH} />
                </View>
                {/* Grid lines vertical */}
                <View style={[StyleSheet.absoluteFillObject, { flexDirection: 'row', justifyContent: 'space-evenly' }]}>
                  <View style={s.gridLineV} />
                  <View style={s.gridLineV} />
                  <View style={s.gridLineV} />
                  <View style={s.gridLineV} />
                </View>

                {/* Accuracy rings */}
                <View style={[StyleSheet.absoluteFillObject, s.centerAbs]}>
                  <View style={s.ringOuter} />
                </View>
                <View style={[StyleSheet.absoluteFillObject, s.centerAbs]}>
                  <View style={s.ringMid} />
                </View>
                <View style={[StyleSheet.absoluteFillObject, s.centerAbs]}>
                  <View style={s.ringInner} />
                </View>

                {/* Radar pulse + animated pin */}
                <View style={s.centerAbs2}>
                  <RadarPulse />
                  <Animated.View style={[s.pinWrapper, { transform: [{ translateY: pinY }], opacity: pinO }]}>
                    <MaterialIcons name="location-on" size={56} color={GREEN} />
                  </Animated.View>
                </View>

                {/* Bottom status bar */}
                <View style={s.tileStatusBar}>
                  {coordsText && (
                    <View style={s.tileCoordsBadge}>
                      <MaterialCommunityIcons name="crosshairs-gps" size={11} color={GREEN} />
                      <Text style={s.tileCoordsText}>{coordsText}</Text>
                    </View>
                  )}
                  <View style={s.tileSignalBadge}>
                    {[6, 9, 12, 15, 18].map((h, i) => (
                      <View key={i} style={[s.signalBar, { height: h }]} />
                    ))}
                    <Text style={s.tileSignalText}>{t('locationConfirm.gps')}</Text>
                  </View>
                </View>
              </View>

              {/* ── LOCATION INFO ── */}
              <View style={s.locInfoBlock}>
                <Text style={s.locDetectedLabel}>{t('locationConfirm.detectedLabel')}</Text>
                <Text style={s.locName}>{detectedLocation?.name ?? t('locationConfirm.unknownLocation')}</Text>
                <Text style={s.locAddress}>{detectedLocation?.address ?? ''}</Text>
              </View>

              {/* Accuracy chip */}
              <View style={s.accuracyChipRow}>
                <View style={s.accuracyChip}>
                  <View style={s.accuracyGreenDot} />
                  <Text style={s.accuracyChipText}>{t('locationConfirm.highAccuracy')}</Text>
                </View>
              </View>

              <TouchableOpacity style={[s.primaryBtn, { backgroundColor: GREEN }]} onPress={handleConfirmDetected}>
                <Feather name="check" size={20} color="#fff" />
                <Text style={s.primaryBtnText}>{t('locationConfirm.yesCorrect')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.secondaryBtn} onPress={handleWrongLocation}>
                <Feather name="x" size={20} color={colors.destructive} />
                <Text style={s.secondaryBtnText}>{t('locationConfirm.noWrong')}</Text>
              </TouchableOpacity>
            </>
          )}

          {flowState === 'wrong_retrying' && (
            <>
              <View style={s.handle} />
              <Text style={s.title}>{t('locationConfirm.fixLocation')}</Text>
              <Text style={s.subtitle}>{t('locationConfirm.chooseProceed')}</Text>
              <TouchableOpacity
                style={[s.optionCard, retrying && { opacity: 0.6 }]}
                onPress={handleRetry}
                disabled={retrying}
              >
                <View style={[s.optionIcon, { backgroundColor: colors.primary + '20' }]}>
                  {retrying ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <Feather name="refresh-cw" size={22} color={colors.primary} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.optionTitle}>{t('locationConfirm.retryDetection')}</Text>
                  <Text style={s.optionDesc}>{t('locationConfirm.retryDetectionDesc')}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
              <TouchableOpacity style={s.optionCard} onPress={handleManualSearch}>
                <View style={[s.optionIcon, { backgroundColor: colors.accent + '20' }]}>
                  <Feather name="search" size={22} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.optionTitle}>{t('locationConfirm.selectManually')}</Text>
                  <Text style={s.optionDesc}>{t('locationConfirm.selectManuallyDesc')}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
              <TouchableOpacity style={s.cancelBtn} onPress={handleClose}>
                <Text style={s.cancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
            </>
          )}

          {flowState === 'wrong_manual' && (
            <>
              <View style={s.handle} />
              <Text style={s.title}>{t('locationConfirm.selectLocation')}</Text>
              <Text style={s.subtitle}>{t('locationConfirm.selectLocationDesc')}</Text>
              <View style={s.searchBox}>
                <Feather name="search" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={s.searchInput}
                  placeholder={t('locationConfirm.searchLocations')}
                  placeholderTextColor={colors.mutedForeground}
                  value={manualSearch}
                  onChangeText={setManualSearch}
                  returnKeyType="search"
                  onSubmitEditing={() => {
                    const query = manualSearch.trim();
                    if (query.length >= 3) void searchManualLocation(query);
                  }}
                  autoFocus
                />
                {manualSearching && <ActivityIndicator size="small" color={colors.primary} />}
              </View>
              {manualError && <Text style={s.manualError}>{manualError}</Text>}
              {manualSearch.trim().length > 0 && manualSearch.trim().length < 3 && (
                <Text style={s.searchHint}>{t('locationConfirm.searchHint')}</Text>
              )}
              <ScrollView style={[s.candidateList, isManualSearch && s.fullCandidateList]} keyboardShouldPersistTaps="handled">
                {manualCandidates.map((candidate) => (
                  <TouchableOpacity
                    key={candidate.placeId}
                    style={s.locationRow}
                    onPress={() => void handleSelectLocation(candidate)}
                    disabled={manualSelectingPlaceId !== null}
                    activeOpacity={0.84}
                  >
                    <Feather name="map-pin" size={16} color={colors.primary} />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={s.locationName} numberOfLines={2}>{candidate.label}</Text>
                    </View>
                    {manualSelectingPlaceId === candidate.placeId ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={s.googleAttribution}>Powered by Google</Text>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setFlowState('wrong_retrying')}>
                <Text style={s.cancelText}>{t('common.back')}</Text>
              </TouchableOpacity>
            </>
          )}

          {flowState === 'wrong_employee_message' && (
            <>
              <View style={s.handle} />
              <View style={s.iconRow}>
                <View style={[s.locationIcon, { backgroundColor: colors.warning + '20' }]}>
                  <Feather name="info" size={32} color={colors.warning} />
                </View>
              </View>
              <Text style={s.title}>{t('locationConfirm.contactManager')}</Text>
              <Text style={s.messageText}>
                {t('locationConfirm.contactManagerBody')}
              </Text>
              <View style={s.contactCard}>
                <Feather name="user" size={16} color={colors.mutedForeground} />
                <Text style={s.contactText}>{t('locationConfirm.contactManagerHint')}</Text>
              </View>
              <TouchableOpacity style={s.primaryBtn} onPress={handleConfirmDetected}>
                <Text style={s.primaryBtnText}>{t('locationConfirm.useCurrentAnyway')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.cancelBtn} onPress={handleClose}>
                <Text style={s.cancelText}>{t('locationConfirm.cancelCheckIn')}</Text>
              </TouchableOpacity>
            </>
          )}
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
      padding: 24,
      paddingBottom: Math.max(insets.bottom + 16, 32),
      gap: 12,
    },
    fullOverlay: {
      flex: 1,
      backgroundColor: colors.card,
      justifyContent: 'flex-start',
    },
    fullSheet: {
      flex: 1,
      backgroundColor: colors.card,
      padding: 24,
      paddingTop: Math.max(insets.top + 16, 32),
      paddingBottom: Math.max(insets.bottom + 16, 32),
      gap: 12,
    },
    handle: {
      width: 40,
      height: 4,
      backgroundColor: colors.border,
      borderRadius: 2,
      alignSelf: 'center',
      marginBottom: 4,
    },
    // ── Map tile hero ──
    mapTile: {
      height: 190,
      borderRadius: 20,
      overflow: 'hidden',
      backgroundColor: '#022c22',
      alignItems: 'center',
      justifyContent: 'center',
    },
    gridLineH: {
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.06)',
    },
    gridLineV: {
      width: 1,
      backgroundColor: 'rgba(255,255,255,0.06)',
    },
    centerAbs: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerAbs2: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    ringOuter: {
      width: 160,
      height: 160,
      borderRadius: 80,
      borderWidth: 1,
      borderColor: GREEN + '22',
      backgroundColor: GREEN + '06',
    },
    ringMid: {
      width: 100,
      height: 100,
      borderRadius: 50,
      borderWidth: 1,
      borderColor: GREEN + '33',
      backgroundColor: GREEN + '0a',
    },
    ringInner: {
      width: 52,
      height: 52,
      borderRadius: 26,
      borderWidth: 1.5,
      borderColor: GREEN + '55',
      backgroundColor: GREEN + '15',
    },
    pinWrapper: {
      position: 'absolute',
      alignItems: 'center',
    },
    tileStatusBar: {
      position: 'absolute',
      bottom: 10,
      left: 12,
      right: 12,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    tileCoordsBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(0,0,0,0.55)',
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },
    tileCoordsText: {
      fontSize: 10,
      color: GREEN,
      fontWeight: '700',
      letterSpacing: 0.3,
    },
    tileSignalBadge: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 2,
      backgroundColor: 'rgba(0,0,0,0.55)',
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },
    signalBar: {
      width: 4,
      borderRadius: 2,
      backgroundColor: GREEN,
    },
    tileSignalText: {
      fontSize: 10,
      color: GREEN,
      fontWeight: '700',
      marginLeft: 4,
    },
    // ── Location info block ──
    locInfoBlock: {
      alignItems: 'center',
      gap: 3,
    },
    locDetectedLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: GREEN,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
    },
    locName: {
      fontSize: 24,
      fontWeight: '800',
      color: colors.foreground,
      textAlign: 'center',
      letterSpacing: -0.3,
    },
    locAddress: {
      fontSize: 13,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
    // ── Accuracy chip ──
    accuracyChipRow: {
      alignItems: 'center',
    },
    accuracyChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: GREEN + '14',
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    accuracyGreenDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: GREEN,
    },
    accuracyChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: GREEN,
    },
    iconRow: {
      alignItems: 'center',
      marginVertical: 8,
    },
    locationIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.primary + '15',
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.foreground,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
    locationCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 14,
      padding: 14,
      borderWidth: 1.5,
      gap: 10,
    },
    locationPinBg: {
      width: 38,
      height: 38,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    accuracyDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    locationName: {
      fontSize: 15,
      fontWeight: '700',
    },
    locationAddress: {
      fontSize: 12,
      color: colors.mutedForeground,
      marginTop: 2,
    },
    question: {
      fontSize: 15,
      color: colors.foreground,
      textAlign: 'center',
      fontWeight: '500',
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 16,
    },
    primaryBtnText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '700',
    },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.destructive + '12',
      borderRadius: 14,
      paddingVertical: 16,
      borderWidth: 1,
      borderColor: colors.destructive + '30',
    },
    secondaryBtnText: {
      color: colors.destructive,
      fontSize: 16,
      fontWeight: '600',
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.muted,
      borderRadius: 14,
      padding: 16,
      gap: 12,
    },
    optionIcon: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.foreground,
    },
    optionDesc: {
      fontSize: 13,
      color: colors.mutedForeground,
      marginTop: 2,
    },
    cancelBtn: {
      alignItems: 'center',
      paddingVertical: 14,
    },
    cancelText: {
      fontSize: 15,
      color: colors.mutedForeground,
      fontWeight: '500',
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.muted,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: 15,
      color: colors.foreground,
    },
    manualError: {
      color: colors.destructive,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    searchHint: {
      color: colors.mutedForeground,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    candidateList: {
      maxHeight: 260,
    },
    fullCandidateList: {
      flex: 1,
      maxHeight: undefined,
    },
    locationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    googleAttribution: {
      fontSize: 11,
      color: colors.mutedForeground,
      textAlign: 'center',
      fontWeight: '700',
    },
    messageText: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
      lineHeight: 22,
    },
    contactCard: {
      flexDirection: 'row',
      gap: 10,
      backgroundColor: colors.muted,
      borderRadius: 12,
      padding: 14,
      alignItems: 'flex-start',
    },
    contactText: {
      flex: 1,
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 20,
    },
  });
