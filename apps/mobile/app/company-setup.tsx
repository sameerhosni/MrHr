import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import MapView, { Circle, Marker, PROVIDER_GOOGLE, type LatLng, type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApp } from '../context/AppContext';

const RADIUS_MIN = 50;
const RADIUS_MAX = 500;
const RADIUS_POINTS = [50, 100, 150, 200, 300, 500];
const DEFAULT_RADIUS = 150;
const DETECTED_COORDS = { latitude: 24.6877, longitude: 46.6857 };
const DEFAULT_MAP_DELTA = { latitudeDelta: 0.01, longitudeDelta: 0.01 };
const MIN_MAP_DELTA = 0.001;
const MAX_MAP_DELTA = 0.08;
const MAP_HINT_VISIBLE_MS = 2400;
const MAP_HINT_FADE_MS = 450;

function formatAddress(address: Location.LocationGeocodedAddress | null | undefined) {
  if (!address) return null;
  const parts = [
    address.name,
    address.street,
    address.district,
    address.city,
    address.region,
    address.country,
  ]
    .map((part) => part?.trim())
    .filter(Boolean);
  return Array.from(new Set(parts)).join(', ') || null;
}

function RadiusControl({
  value,
  onChange,
  onSlidingChange,
  labels,
}: {
  value: number;
  onChange: (v: number) => void;
  onSlidingChange: (sliding: boolean) => void;
  labels: { title: string; sub: string };
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [trackPageX, setTrackPageX] = useState(0);
  const trackRef = useRef<View>(null);
  const trackMetricsRef = useRef({ x: 0, width: 0 });
  const selectedIndex = Math.max(0, RADIUS_POINTS.indexOf(value));
  const pct = selectedIndex / (RADIUS_POINTS.length - 1);

  const measureTrack = (afterMeasure?: () => void) => {
    trackRef.current?.measureInWindow((x, _y, width) => {
      trackMetricsRef.current = { x, width };
      setTrackPageX(x);
      setTrackWidth(width);
      afterMeasure?.();
    });
  };

  const updateFromPageX = (pageX: number) => {
    const width = trackMetricsRef.current.width || trackWidth;
    const x = trackMetricsRef.current.x || trackPageX;
    if (width <= 0) return;
    const clampedX = Math.max(0, Math.min(width, pageX - x));
    const index = Math.round((clampedX / width) * (RADIUS_POINTS.length - 1));
    onChange(RADIUS_POINTS[index] ?? DEFAULT_RADIUS);
  };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        const pageX = event.nativeEvent.pageX;
        onSlidingChange(true);
        measureTrack(() => updateFromPageX(pageX));
      },
      onPanResponderMove: (event, gestureState) => updateFromPageX(event.nativeEvent?.pageX ?? gestureState.moveX),
      onPanResponderRelease: () => onSlidingChange(false),
      onPanResponderTerminate: () => onSlidingChange(false),
    }),
  ).current;

  return (
    <View style={radiusStyles.wrap}>
      <View style={radiusStyles.header}>
        <View>
          <Text style={radiusStyles.title}>{labels.title}</Text>
          <Text style={radiusStyles.sub}>{labels.sub}</Text>
        </View>
        <View style={radiusStyles.valuePill}>
          <Text style={radiusStyles.valueText}>{value}m</Text>
        </View>
      </View>

      <View
        ref={trackRef}
        style={radiusStyles.sliderTouch}
        onLayout={(event) => {
          setTrackWidth(event.nativeEvent.layout.width);
          requestAnimationFrame(() => measureTrack());
        }}
        {...responder.panHandlers}
      >
        <View style={radiusStyles.sliderTrack}>
          <View style={[radiusStyles.sliderFill, { width: `${pct * 100}%` }]} />
        </View>
        <View style={[radiusStyles.sliderThumb, { left: `${pct * 100}%` }]} />
      </View>
    </View>
  );
}

export default function CompanySetupScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ from?: string }>();
  const user = useAuth((s) => s.user);
  const { company, refreshCompany, refreshMilestones } = useApp();

  const [companyName, setCompanyName] = useState('');
  const [coords, setCoords] = useState(DETECTED_COORDS);
  const [address, setAddress] = useState(t('companySetup.detectingCurrent'));
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(true);
  const [radiusSliding, setRadiusSliding] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [companyNameErr, setCompanyNameErr] = useState<string | null>(null);
  const [checkingCompanyName, setCheckingCompanyName] = useState(false);
  const [mapDelta, setMapDelta] = useState(DEFAULT_MAP_DELTA);
  const [mapGestureActive, setMapGestureActive] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [showMapHint, setShowMapHint] = useState(true);
  const reverseGeocodeSeq = useRef(0);
  const companyNameCheckSeq = useRef(0);
  const mapHintOpacity = useRef(new Animated.Value(1)).current;
  const mapRef = useRef<MapView>(null);
  const expandedMapRef = useRef<MapView>(null);

  useEffect(() => {
    if (!company) return;
    const existingLocation = company.hasOfficeLocation ? company.locations[0] : null;
    if (existingLocation) {
      setCompanyName(company.name);
      const nextCoords = {
        latitude: existingLocation.latitude,
        longitude: existingLocation.longitude,
      };
      setCoords(nextCoords);
      setRadius(existingLocation.radiusMeters ?? DEFAULT_RADIUS);
      setAddress(existingLocation.address || existingLocation.name || `${nextCoords.latitude.toFixed(5)}, ${nextCoords.longitude.toFixed(5)}`);
      setDetecting(false);
    }
  }, [company]);

  useEffect(() => {
    if (company?.hasOfficeLocation) {
      setDetecting(false);
      return undefined;
    }

    let cancelled = false;
    async function detectLocation() {
      setDetecting(true);
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) {
          setAddress(t('companySetup.permissionDeniedDefault'));
          return;
        }
        const current =
          (await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }).catch(() => null)) ??
          (await Location.getLastKnownPositionAsync({
            maxAge: 5 * 60 * 1000,
            requiredAccuracy: 10000,
          }).catch(() => null));
        if (!cancelled && current) {
          const nextCoords = {
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
          };
          setCoords(nextCoords);
          const [firstAddress] = await Location.reverseGeocodeAsync(nextCoords).catch(() => []);
          if (!cancelled) {
            setAddress(formatAddress(firstAddress) ?? `${nextCoords.latitude.toFixed(5)}, ${nextCoords.longitude.toFixed(5)}`);
          }
        } else if (!cancelled) {
          setAddress(t('companySetup.detectFailedDefault'));
        }
      } finally {
        if (!cancelled) setDetecting(false);
      }
    }
    void detectLocation();
    return () => {
      cancelled = true;
    };
  }, [company]);

  useEffect(() => {
    const trimmed = companyName.trim();
    companyNameCheckSeq.current += 1;
    const seq = companyNameCheckSeq.current;

    if (!trimmed) {
      setCheckingCompanyName(false);
      setCompanyNameErr(null);
      return undefined;
    }

    if (trimmed.length < 2) {
      setCheckingCompanyName(false);
      setCompanyNameErr(t('companySetup.enterCompanyName'));
      return undefined;
    }

    setCompanyNameErr(null);
    const timer = setTimeout(() => {
      void checkCompanyName(trimmed, seq);
    }, 450);

    return () => clearTimeout(timer);
  }, [companyName, t]);

  const hideMapHint = (duration = 160) => {
    if (!showMapHint) return;
    mapHintOpacity.stopAnimation();
    Animated.timing(mapHintOpacity, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }).start(() => setShowMapHint(false));
  };

  useEffect(() => {
    const timer = setTimeout(() => hideMapHint(MAP_HINT_FADE_MS), MAP_HINT_VISIBLE_MS);
    return () => {
      clearTimeout(timer);
      mapHintOpacity.stopAnimation();
    };
  }, []);

  const mapRegion: Region = {
    latitude: coords.latitude,
    longitude: coords.longitude,
    latitudeDelta: mapDelta.latitudeDelta,
    longitudeDelta: mapDelta.longitudeDelta,
  };

  useEffect(() => {
    mapRef.current?.animateToRegion(mapRegion, 250);
    expandedMapRef.current?.animateToRegion(mapRegion, 250);
  }, [coords.latitude, coords.longitude]);

  const animateMapsToRegion = (region: Region, duration = 180) => {
    mapRef.current?.animateToRegion(region, duration);
    expandedMapRef.current?.animateToRegion(region, duration);
  };

  const adjustMapZoom = (direction: 'in' | 'out') => {
    const factor = direction === 'in' ? 0.5 : 2;
    const nextDelta = {
      latitudeDelta: Math.max(MIN_MAP_DELTA, Math.min(MAX_MAP_DELTA, mapDelta.latitudeDelta * factor)),
      longitudeDelta: Math.max(MIN_MAP_DELTA, Math.min(MAX_MAP_DELTA, mapDelta.longitudeDelta * factor)),
    };
    const nextRegion = {
      latitude: coords.latitude,
      longitude: coords.longitude,
      ...nextDelta,
    };
    setMapDelta(nextDelta);
    animateMapsToRegion(nextRegion);
  };

  const renderZoomControls = (expanded = false) => (
    <View style={[s.zoomControls, expanded && s.expandedZoomControls]}>
      <TouchableOpacity
        testID="cs-map-zoom-in"
        style={s.zoomBtn}
        onPress={() => adjustMapZoom('in')}
        activeOpacity={0.85}
      >
        <Feather name="plus" size={18} color={colors.foreground} />
      </TouchableOpacity>
      <View style={s.zoomDivider} />
      <TouchableOpacity
        testID="cs-map-zoom-out"
        style={s.zoomBtn}
        onPress={() => adjustMapZoom('out')}
        activeOpacity={0.85}
      >
        <Feather name="minus" size={18} color={colors.foreground} />
      </TouchableOpacity>
    </View>
  );

  const updateSelectedLocation = async (nextCoords: LatLng) => {
    const seq = reverseGeocodeSeq.current + 1;
    reverseGeocodeSeq.current = seq;
    setCoords(nextCoords);
    setAddress(`${nextCoords.latitude.toFixed(5)}, ${nextCoords.longitude.toFixed(5)}`);
    setErr(null);

    const [firstAddress] = await Location.reverseGeocodeAsync(nextCoords).catch(() => []);
    if (reverseGeocodeSeq.current !== seq) return;
    setAddress(formatAddress(firstAddress) ?? `${nextCoords.latitude.toFixed(5)}, ${nextCoords.longitude.toFixed(5)}`);
  };

  const renderOfficeMap = (map: React.RefObject<MapView | null>, expanded = false) => (
    <MapView
      ref={map}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      googleRenderer={Platform.OS === 'android' ? 'LEGACY' : undefined}
      style={StyleSheet.absoluteFill}
      initialRegion={mapRegion}
      onPress={(event) => {
        hideMapHint();
        void updateSelectedLocation(event.nativeEvent.coordinate).then(() => {
          if (expanded) setMapExpanded(false);
        });
      }}
      onPanDrag={() => {
        hideMapHint();
        setMapGestureActive(true);
      }}
      onTouchStart={() => {
        hideMapHint();
        setMapGestureActive(true);
      }}
      onTouchEnd={() => setMapGestureActive(false)}
      onTouchCancel={() => setMapGestureActive(false)}
      onRegionChangeComplete={(region) => {
        setMapGestureActive(false);
        setMapDelta({
          latitudeDelta: region.latitudeDelta,
          longitudeDelta: region.longitudeDelta,
        });
      }}
      zoomEnabled
      scrollEnabled
      pitchEnabled
      rotateEnabled
      showsUserLocation
      showsMyLocationButton
    >
      <Circle
        center={coords}
        radius={radius}
        fillColor="rgba(37,99,235,0.14)"
        strokeColor="rgba(37,99,235,0.45)"
        strokeWidth={2}
      />
      <Marker
        coordinate={coords}
        draggable
        onDragStart={() => {
          hideMapHint();
          setMapGestureActive(true);
        }}
        onDragEnd={(event) => {
          setMapGestureActive(false);
          void updateSelectedLocation(event.nativeEvent.coordinate).then(() => {
            if (expanded) setMapExpanded(false);
          });
        }}
      />
    </MapView>
  );

  const handleConfirm = async () => {
    if (saving) return;
    const trimmedCompany = companyName.trim();
    if (!trimmedCompany) {
      setErr(t('companySetup.enterCompanyName'));
      return;
    }
    if (!user) {
      setErr(t('companySetup.sessionExpired'));
      return;
    }
    const currentSeq = companyNameCheckSeq.current + 1;
    companyNameCheckSeq.current = currentSeq;
    const nameAvailable = await checkCompanyName(trimmedCompany, currentSeq);
    if (!nameAvailable) return;

    setSaving(true);
    setErr(null);
    try {
      await api('/api/company/location', {
        method: 'POST',
        body: JSON.stringify({
          companyName: trimmedCompany,
          label: trimmedCompany,
          latitude: coords.latitude,
          longitude: coords.longitude,
          radiusMeters: radius,
        }),
      });
      await refreshCompany();
      await refreshMilestones();
      router.replace({
        pathname: '/biometric-setup',
        params: { from: 'company-setup', companyFrom: params.from ?? '' },
      });
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409) {
        setCompanyNameErr(t('companySetup.companyNameTaken'));
      } else {
        setErr(e?.message ?? t('companySetup.saveError'));
      }
    } finally {
      setSaving(false);
    }
  };

  const checkCompanyName = async (name: string, seq: number) => {
    setCheckingCompanyName(true);
    try {
      const res = await api<{ available: boolean }>(
        `/api/company/name-availability?name=${encodeURIComponent(name)}`,
      );
      if (companyNameCheckSeq.current !== seq) return false;
      setCompanyNameErr(res.available ? null : t('companySetup.companyNameTaken'));
      return res.available;
    } catch (e: any) {
      if (companyNameCheckSeq.current === seq) {
        setCompanyNameErr(e?.message ?? t('companySetup.nameCheckError'));
      }
      return false;
    } finally {
      if (companyNameCheckSeq.current === seq) setCheckingCompanyName(false);
    }
  };

  const s = styles(colors, insets);
  const hideBackButton = params.from === 'otp';
  const companyLocations = company?.hasOfficeLocation ? company.locations : [];
  const showApprovedLocations = companyLocations.length > 1;
  const companyCode = company?.code || t('companySetup.companyCodeGenerating');

  return (
    <View style={s.root}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!radiusSliding && !mapGestureActive}
      >
        <View style={s.headerRow}>
          {hideBackButton ? (
            <View style={s.backBtnSpacer} />
          ) : (
            <TouchableOpacity onPress={() => router.back()} style={s.backBtn} testID="cs-back">
              <Feather name="arrow-left" size={20} color={colors.foreground} />
            </TouchableOpacity>
          )}
          <Text style={s.stepLabel}>{t('companySetup.step')}</Text>
          <View style={{ width: 38 }} />
        </View>

        <Text style={s.title}>{t('companySetup.title')}</Text>
        <Text style={s.subtitle}>{t('companySetup.subtitle')}</Text>

        <Text style={s.fieldLabel}>{t('companySetup.companyName')}</Text>
        <TextInput
          testID="cs-company-name"
          style={[s.input, companyNameErr ? s.inputError : null]}
          value={companyName}
          onChangeText={(value) => {
            setCompanyName(value);
            setErr(null);
          }}
          placeholder={t('companySetup.companyPlaceholder')}
          placeholderTextColor={colors.mutedForeground}
          autoCorrect={false}
        />
        {checkingCompanyName ? (
          <Text style={s.validationText}>{t('companySetup.checkingCompanyName')}</Text>
        ) : companyNameErr ? (
          <Text style={s.fieldErrorText}>{companyNameErr}</Text>
        ) : null}

        <Text style={s.fieldLabel}>{t('companySetup.companyCode')}</Text>
        <View style={s.codeField} testID="cs-company-code">
          <Text style={s.codeText}>{companyCode}</Text>
          <View style={s.codeBadge}>
            <Feather name="lock" size={12} color="#1d4ed8" />
            <Text style={s.codeBadgeText}>{t('companySetup.autoGenerated')}</Text>
          </View>
        </View>
        <View style={s.infoMessage}>
          <Feather name="info" size={16} color="#2563eb" />
          <Text style={s.infoMessageText}>{t('companySetup.companyCodeInfo')}</Text>
        </View>

        <Text style={s.fieldLabel}>{t('companySetup.officeLocation')}</Text>
        <View style={s.mapCard} testID="cs-map-card">
          {renderOfficeMap(mapRef)}
          <View style={s.autoBadge}>
            <Text style={s.autoBadgeText}>{detecting ? t('companySetup.detecting') : t('companySetup.mapPinSelected')}</Text>
            <Feather name="check" size={12} color="#fff" />
          </View>
          <TouchableOpacity
            testID="cs-map-expand"
            style={s.expandMapBtn}
            onPress={() => setMapExpanded(true)}
            activeOpacity={0.85}
          >
            <Feather name="maximize-2" size={16} color="#fff" />
            <Text style={s.expandMapText}>{t('companySetup.expandMap')}</Text>
          </TouchableOpacity>
          {showMapHint ? (
            <Animated.View pointerEvents="none" style={[s.mapHint, { opacity: mapHintOpacity }]}>
              <Text style={s.mapHintText}>{t('companySetup.mapHint')}</Text>
            </Animated.View>
          ) : null}
          {renderZoomControls()}
        </View>

        <View style={s.addressBanner}>
          <View style={s.addressIcon}>
            <Feather name="map-pin" size={16} color="#2563eb" />
          </View>
          <View style={s.addressBody}>
            <Text style={s.addressText}>
              <Text style={s.addressBold}>{address}</Text>
              <Text style={s.addressMuted}> {t('companySetup.zoneNote')}</Text>
            </Text>
            <Text style={s.coordsText}>{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</Text>
          </View>
        </View>

        {showApprovedLocations ? (
          <View style={s.locationsCard}>
            <View style={s.locationsHeader}>
              <View>
                <Text style={s.locationsTitle}>{t('companySetup.approvedLocationsTitle')}</Text>
                <Text style={s.locationsSub}>{t('companySetup.approvedLocationsSub')}</Text>
              </View>
              <View style={s.locationsCountPill}>
                <Text style={s.locationsCountText}>{companyLocations.length}</Text>
              </View>
            </View>

            {companyLocations.map((location, index) => {
              const locationRadius = location.radiusMeters ?? DEFAULT_RADIUS;
              return (
                <View
                  key={location.id || `${location.latitude}-${location.longitude}-${index}`}
                  style={[s.locationRow, index < companyLocations.length - 1 && s.locationRowBorder]}
                >
                  <View style={s.locationIcon}>
                    <Feather name={index === 0 ? 'briefcase' : 'map-pin'} size={15} color="#2563eb" />
                  </View>
                  <View style={s.locationBody}>
                    <View style={s.locationTitleRow}>
                      <Text style={s.locationName} numberOfLines={1}>
                        {location.name || location.address || t('companySetup.officeLocation')}
                      </Text>
                      <View style={s.locationBadge}>
                        <Text style={s.locationBadgeText}>
                          {index === 0 ? t('companySetup.primaryLocationBadge') : t('companySetup.approvedLocationBadge')}
                        </Text>
                      </View>
                    </View>
                    <Text style={s.locationMeta} numberOfLines={1}>
                      {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)} ·{' '}
                      {t('companySetup.locationRadiusLabel', { radius: locationRadius })}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        <RadiusControl
          value={radius}
          onChange={setRadius}
          onSlidingChange={setRadiusSliding}
          labels={{ title: t('companySetup.radiusTitle'), sub: t('companySetup.radiusSub') }}
        />

        {err && <Text style={s.errorText}>{err}</Text>}

        <TouchableOpacity
          testID="cs-confirm"
          style={[s.confirmBtn, (saving || checkingCompanyName || !!companyNameErr) && { opacity: 0.7 }]}
          onPress={handleConfirm}
          disabled={saving || checkingCompanyName || !!companyNameErr}
          activeOpacity={0.85}
        >
          <Text style={s.confirmBtnText}>{saving ? t('companySetup.settingUp') : t('companySetup.thisIsMyOffice')}</Text>
          <Feather name="check" size={18} color="#fff" />
        </TouchableOpacity>

      </ScrollView>

      <Modal visible={mapExpanded} animationType="slide" onRequestClose={() => setMapExpanded(false)}>
        <View style={s.expandedMapRoot}>
          {renderOfficeMap(expandedMapRef, true)}
          {renderZoomControls(true)}
          <View style={s.expandedMapTopBar}>
            <TouchableOpacity
              testID="cs-map-close"
              style={s.expandedIconBtn}
              onPress={() => setMapExpanded(false)}
              activeOpacity={0.85}
            >
              <Feather name="x" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <View style={s.expandedTitleWrap}>
              <Text style={s.expandedTitle}>{t('companySetup.officeLocation')}</Text>
              <Text style={s.expandedSubtitle}>{t('companySetup.mapHint')}</Text>
            </View>
          </View>

          <View style={s.expandedMapBottom}>
            <View style={s.expandedAddressCard}>
              <Feather name="map-pin" size={18} color="#2563eb" />
              <View style={{ flex: 1 }}>
                <Text style={s.expandedAddressText} numberOfLines={2}>{address}</Text>
                <Text style={s.expandedCoordsText}>{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</Text>
              </View>
            </View>
            <TouchableOpacity
              testID="cs-map-use-location"
              style={s.useLocationBtn}
              onPress={() => setMapExpanded(false)}
              activeOpacity={0.85}
            >
              <Text style={s.useLocationText}>{t('companySetup.useSelectedLocation')}</Text>
              <Feather name="check" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const radiusStyles = StyleSheet.create({
  wrap: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  valuePill: {
    minWidth: 68,
    alignItems: 'center',
    backgroundColor: '#dbeafe',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  valueText: { color: '#1d4ed8', fontSize: 15, fontWeight: '900' },
  sliderTouch: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  sliderTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
  },
  sliderFill: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#2563eb',
  },
  sliderThumb: {
    position: 'absolute',
    top: 7,
    width: 22,
    height: 22,
    marginLeft: -11,
    borderRadius: 11,
    backgroundColor: '#2563eb',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 16, 64) : insets.top + 16,
    },
    content: {
      paddingHorizontal: 20,
      paddingBottom: Math.max(insets.bottom + 24, 40),
      gap: 12,
    },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backBtnSpacer: {
      width: 38,
      height: 38,
    },
    stepLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: '#2563eb',
      letterSpacing: 1.4,
    },
    title: { fontSize: 27, fontWeight: '900', color: colors.foreground, marginTop: 8 },
    subtitle: { fontSize: 14, color: colors.mutedForeground, lineHeight: 20, marginTop: -4 },
    fieldLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.foreground,
      marginTop: 8,
    },
    input: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      color: colors.foreground,
      fontSize: 15,
      fontWeight: '600',
    },
    inputError: {
      borderColor: colors.destructive,
    },
    codeField: {
      minHeight: 50,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      backgroundColor: colors.muted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    codeText: {
      flex: 1,
      minWidth: 0,
      color: colors.foreground,
      fontSize: 16,
      fontWeight: '900',
      letterSpacing: 1.1,
    },
    codeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#dbeafe',
      borderRadius: 999,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    codeBadgeText: {
      color: '#1d4ed8',
      fontSize: 11,
      fontWeight: '900',
    },
    infoMessage: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 9,
      backgroundColor: '#dbeafe55',
      borderWidth: 1,
      borderColor: '#bfdbfe',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    infoMessageText: {
      flex: 1,
      color: colors.foreground,
      fontSize: 12,
      fontWeight: '600',
      lineHeight: 17,
    },
    validationText: {
      marginTop: -6,
      color: colors.mutedForeground,
      fontSize: 12,
      fontWeight: '600',
    },
    fieldErrorText: {
      marginTop: -6,
      color: colors.destructive,
      fontSize: 12,
      fontWeight: '700',
    },
    mapCard: {
      height: 200,
      borderRadius: 18,
      backgroundColor: '#dbeafe',
      position: 'relative',
      overflow: 'hidden',
    },
    autoBadge: {
      position: 'absolute',
      bottom: 12,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#1f2937',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    autoBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    expandMapBtn: {
      position: 'absolute',
      top: 12,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: '#1f2937',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 999,
    },
    expandMapText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '800',
    },
    mapHint: {
      position: 'absolute',
      top: 12,
      left: 12,
      right: 112,
      backgroundColor: 'rgba(15,23,42,0.78)',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    mapHintText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '700',
      textAlign: 'center',
    },
    zoomControls: {
      position: 'absolute',
      top: 64,
      left: 12,
      width: 38,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: 'rgba(255,255,255,0.96)',
      borderWidth: 1,
      borderColor: 'rgba(15,23,42,0.12)',
      shadowColor: '#000',
      shadowOpacity: 0.14,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 4,
      zIndex: 5,
    },
    expandedZoomControls: {
      top: Math.max(insets.top + 72, 96),
    },
    zoomBtn: {
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
    },
    zoomDivider: {
      height: 1,
      backgroundColor: 'rgba(15,23,42,0.12)',
    },
    addressBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: '#dbeafe55',
      borderLeftWidth: 3,
      borderLeftColor: '#2563eb',
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 10,
    },
    addressIcon: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: '#dbeafe',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    addressBody: { flex: 1 },
    addressText: { fontSize: 13, lineHeight: 19 },
    addressBold: { fontWeight: '800', color: '#2563eb' },
    addressMuted: { color: colors.mutedForeground, fontWeight: '500' },
    coordsText: {
      marginTop: 4,
      color: colors.mutedForeground,
      fontSize: 11,
      fontWeight: '700',
    },
    locationsCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      gap: 4,
    },
    locationsHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 4,
    },
    locationsTitle: {
      color: colors.foreground,
      fontSize: 14,
      fontWeight: '900',
    },
    locationsSub: {
      color: colors.mutedForeground,
      fontSize: 12,
      fontWeight: '600',
      lineHeight: 17,
      marginTop: 2,
    },
    locationsCountPill: {
      minWidth: 32,
      height: 28,
      borderRadius: 999,
      backgroundColor: '#dbeafe',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 10,
    },
    locationsCountText: {
      color: '#1d4ed8',
      fontSize: 13,
      fontWeight: '900',
    },
    locationRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      paddingVertical: 10,
    },
    locationRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    locationIcon: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: '#dbeafe',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    locationBody: { flex: 1, minWidth: 0 },
    locationTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    locationName: {
      flex: 1,
      minWidth: 0,
      color: colors.foreground,
      fontSize: 13,
      fontWeight: '900',
    },
    locationBadge: {
      borderRadius: 999,
      backgroundColor: colors.muted,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    locationBadgeText: {
      color: colors.mutedForeground,
      fontSize: 10,
      fontWeight: '900',
    },
    locationMeta: {
      marginTop: 4,
      color: colors.mutedForeground,
      fontSize: 11,
      fontWeight: '700',
    },
    errorText: {
      color: colors.destructive,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    confirmBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#2563eb',
      paddingVertical: 16,
      borderRadius: 14,
      marginTop: 6,
    },
    confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
    expandedMapRoot: {
      flex: 1,
      backgroundColor: colors.background,
    },
    expandedMapTopBar: {
      position: 'absolute',
      top: Math.max(insets.top + 12, 24),
      left: 16,
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    expandedIconBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 4,
    },
    expandedTitleWrap: {
      flex: 1,
      backgroundColor: 'rgba(255,255,255,0.94)',
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    expandedTitle: {
      color: colors.foreground,
      fontSize: 15,
      fontWeight: '900',
    },
    expandedSubtitle: {
      color: colors.mutedForeground,
      fontSize: 12,
      fontWeight: '600',
      marginTop: 2,
    },
    expandedMapBottom: {
      position: 'absolute',
      left: 16,
      right: 16,
      bottom: Math.max(insets.bottom + 16, 24),
      gap: 10,
    },
    expandedAddressCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: 'rgba(255,255,255,0.96)',
      borderRadius: 14,
      padding: 12,
      shadowColor: '#000',
      shadowOpacity: 0.12,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 4,
    },
    expandedAddressText: {
      color: colors.foreground,
      fontSize: 13,
      fontWeight: '800',
      lineHeight: 18,
    },
    expandedCoordsText: {
      color: colors.mutedForeground,
      fontSize: 11,
      fontWeight: '700',
      marginTop: 3,
    },
    useLocationBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#2563eb',
      borderRadius: 14,
      paddingVertical: 15,
    },
    useLocationText: {
      color: '#fff',
      fontSize: 15,
      fontWeight: '900',
    },
  });
