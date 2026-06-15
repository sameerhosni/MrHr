import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useEffect } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';

const ACCENT = '#1e40af';
const ACCENT_SOFT = '#dbeafe';

export default function WelcomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulse1 = useRef(new Animated.Value(1)).current;
  const pulse2 = useRef(new Animated.Value(0.85)).current;
  const swingAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const bgPulse = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulse1, { toValue: 0.92, duration: 600, useNativeDriver: true }),
          Animated.timing(pulse2, { toValue: 1, duration: 600, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(pulse1, { toValue: 1, duration: 500, useNativeDriver: true }),
          Animated.timing(pulse2, { toValue: 0.85, duration: 500, useNativeDriver: true }),
        ]),
      ])
    );
    bgPulse.start();

    const swing = Animated.loop(
      Animated.sequence([
        Animated.timing(swingAnim, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(swingAnim, { toValue: -1, duration: 1100, useNativeDriver: true }),
      ])
    );
    swing.start();

    return () => { bgPulse.stop(); swing.stop(); };
  }, []);

  const handlePressIn = () =>
    Animated.spring(scaleAnim, { toValue: 0.96, useNativeDriver: true }).start();
  const handlePressOut = () =>
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

  const swingRotation = swingAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-18deg', '18deg'],
  });

  const s = styles(colors, insets);

  return (
    <View style={s.root}>
      <View style={s.topSection}>
        <View style={s.logoWrap}>
          <Animated.View style={[s.logoPulse1, { opacity: pulse1 }]} />
          <Animated.View style={[s.logoPulse2, { opacity: pulse2 }]} />
          {/* Fixed pivot point */}
          <View style={s.pendulumPivot} />
          {/* Swinging arm (rod + bob) — rotates around pivot */}
          <Animated.View
            style={[
              { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
              { transform: [{ translateY: -35 }, { rotate: swingRotation }, { translateY: 35 }] },
            ]}
          >
            <View style={s.pendulumRod} />
            <View style={s.pendulumBob} />
          </Animated.View>
        </View>
        <Text style={s.appName}>{t('welcome.title')}</Text>
        <Text style={s.tagline}>{t('welcome.subtitle')}</Text>
      </View>

      <View style={s.illustrationSection}>
        <View style={s.circle1} />
        <View style={s.circle2} />
        <View style={s.circle3} />
        <View style={s.featureGrid}>
          {[
            { icon: 'map-marker-check-outline', label: t('welcome.pillarLocation') },
            { icon: 'fingerprint', label: t('welcome.pillarIdentity') },
            { icon: 'trophy-outline', label: t('welcome.pillarPoints') },
            { icon: 'map-outline', label: t('welcome.pillarProgress') },
          ].map(f => (
            <View key={f.icon} style={s.featureItem}>
              <View style={s.featureIconBg}>
                <MaterialCommunityIcons name={f.icon as any} size={24} color={ACCENT} />
              </View>
              <Text style={s.featureLabel}>{f.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={s.bottomSection}>
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <TouchableOpacity
            style={s.getStartedBtn}
            onPress={() => router.push('/login')}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            activeOpacity={1}
          >
            <MaterialCommunityIcons name="arrow-right-circle-outline" size={20} color="#fff" />
            <Text style={s.getStartedText}>{t('welcome.cta')}</Text>
            <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
          </TouchableOpacity>
        </Animated.View>
        <TouchableOpacity style={s.demoBtn} onPress={() => router.push('/demo')}>
          <MaterialCommunityIcons name="play-circle-outline" size={16} color={ACCENT} />
          <Text style={s.demoBtnText}>{t('welcome.demo')}</Text>
        </TouchableOpacity>
        <Text style={s.terms}>
          {t('welcome.terms')}
        </Text>
      </View>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: '#ffffff',
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top, 48) : insets.top,
      paddingBottom: Math.max(insets.bottom, 24),
      paddingHorizontal: 24,
    },
    topSection: {
      alignItems: 'center',
      paddingTop: 32,
      gap: 10,
    },
    logoWrap: {
      width: 100,
      height: 100,
      borderRadius: 28,
      backgroundColor: ACCENT,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
      overflow: 'hidden',
    },
    logoPulse1: {
      position: 'absolute',
      width: 100,
      height: 100,
      borderRadius: 28,
      backgroundColor: '#1d4ed8',
    },
    logoPulse2: {
      position: 'absolute',
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: '#3b82f6',
      bottom: 10,
    },
    pendulumPivot: {
      position: 'absolute',
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: '#fff',
      left: 45,
      top: 10,
      zIndex: 3,
    },
    pendulumRod: {
      position: 'absolute',
      width: 3,
      height: 44,
      backgroundColor: 'rgba(255,255,255,0.9)',
      borderRadius: 2,
      left: 48.5,
      top: 15,
    },
    pendulumBob: {
      position: 'absolute',
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: '#fff',
      left: 39,
      top: 59,
    },
    appName: {
      fontSize: 40,
      fontWeight: '900',
      color: ACCENT,
      letterSpacing: -1,
    },
    tagline: {
      fontSize: 16,
      color: colors.mutedForeground,
      fontWeight: '500',
    },
    illustrationSection: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      position: 'relative',
    },
    circle1: {
      position: 'absolute',
      width: 220,
      height: 220,
      borderRadius: 110,
      backgroundColor: ACCENT + '08',
    },
    circle2: {
      position: 'absolute',
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: ACCENT + '0d',
    },
    circle3: {
      position: 'absolute',
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: ACCENT + '12',
    },
    featureGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 14,
      justifyContent: 'center',
      maxWidth: 340,
    },
    featureItem: {
      width: '44%',
      backgroundColor: '#f8fafc',
      borderRadius: 16,
      padding: 16,
      alignItems: 'center',
      gap: 8,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
      borderWidth: 1,
      borderColor: '#e2e8f0',
    },
    featureIconBg: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: ACCENT + '12',
      alignItems: 'center',
      justifyContent: 'center',
    },
    featureLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.foreground,
      textAlign: 'center',
    },
    bottomSection: {
      gap: 14,
      paddingBottom: 8,
    },
    getStartedBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: ACCENT,
      borderRadius: 16,
      paddingVertical: 18,
    },
    getStartedText: {
      color: '#fff',
      fontSize: 17,
      fontWeight: '800',
      flex: 1,
      textAlign: 'center',
    },
    demoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      marginTop: -4,
    },
    demoBtnText: { fontSize: 13, fontWeight: '700', color: ACCENT },
    terms: {
      fontSize: 12,
      color: colors.mutedForeground,
      textAlign: 'center',
      lineHeight: 18,
    },
  });
