import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { useAhaBus } from '../lib/ahaBus';

/**
 * Aha-moment celebration modal — ported from Replit Pendul `AhaMomentModal.tsx`.
 *
 * - Per-milestone icon, badge label, and motivation text (data-driven map);
 *   falls back gracefully to a generic celebration if the key is unknown.
 * - 30-particle confetti — multi-color, multi-shape (square + circle),
 *   randomised size, rotation, delay, duration.
 * - Spring pop-in + fade for the card.
 * - Countdown chip ticking down from 5s.
 * - Explicit close X (in addition to backdrop tap).
 * - Share + Keep going actions.
 */

const AUTO_DISMISS_MS = 5000;

type Meta = {
  icon: keyof typeof Ionicons.glyphMap;
  badge: string;
  motivation: string;
};

const MILESTONE_META: Record<string, Meta> = {
  account_created: { icon: 'rocket', badge: 'Welcome 🎉', motivation: "Welcome aboard! Let's make every shift count." },
  login_authentica: { icon: 'shield-checkmark', badge: 'Login', motivation: 'Locked in and secure. Time to start earning.' },
  fingerprint_setup: { icon: 'finger-print', badge: 'Biometrics', motivation: 'Your identity is now your key. No more buddy punching!' },
  face_setup: { icon: 'happy', badge: 'Face Verified 😊', motivation: 'Smile — verification just got faster.' },
  voice_setup: { icon: 'mic', badge: 'Voice Locked 🎙️', motivation: 'Your voice is now your password.' },
  full_security_unlocked: { icon: 'shield', badge: 'Enhance Security', motivation: 'Triple-layer security activated. Fingerprint, face, and voice — you are locked in.' },
  first_check_in: { icon: 'walk', badge: 'Check-In', motivation: 'You did it! Your attendance journey starts now.' },
  first_check_out: { icon: 'log-out', badge: 'Check-Out', motivation: "First shift in the books. You're officially on the leaderboard!" },
  three_day_streak: { icon: 'flame-outline', badge: 'Your First Challenge', motivation: 'Three days in a row — habits are forming!' },
  five_day_streak: { icon: 'flame', badge: 'Your First Challenge', motivation: 'Five days strong! You are building a habit champions are made of.' },
  seven_day_streak: { icon: 'flame', badge: 'Your First Challenge', motivation: 'A full week of consistency. You are a Week Warrior!' },
  on_time_week: { icon: 'sunny', badge: 'Perfect Week ☀️', motivation: 'Five for five — flawless on-time execution.' },
  perfect_month: { icon: 'calendar', badge: 'Monthly Master 🏆', motivation: 'A flawless month. Elite-level discipline.' },
  team_player: { icon: 'people', badge: 'Your First Challenge', motivation: 'Building a stronger team, one shift at a time.' },
  points_master: { icon: 'star', badge: 'Your First Challenge', motivation: '2000 points. You set the pace — others follow.' },
  location_setup: { icon: 'location', badge: 'Location Access', motivation: 'You are set up for instant, hassle-free check-ins.' },
  connect_beacon: { icon: 'bluetooth', badge: 'Location Access', motivation: 'Hands-free check-in unlocked. Walk in, you are clocked in.' },
  add_team_members: { icon: 'people-circle', badge: 'Adding Members', motivation: 'Building a stronger team, one teammate at a time.' },
};

const FALLBACK_META: Meta = { icon: 'star', badge: 'Achievement 🌟', motivation: 'You are making great progress — keep it going!' };

/* ─────────────── Confetti ─────────────── */

const CONFETTI_COLORS = ['#F59E0B', '#10B981', '#6366F1', '#EC4899', '#0EA5E9', '#EF4444', '#A855F7'];
const CONFETTI_COUNT = 30;

type Particle = {
  startX: number;
  endX: number;
  delay: number;
  duration: number;
  rotation: number;
  color: string;
  size: number;
  shape: 'square' | 'circle';
};

function makeParticles(width: number): Particle[] {
  return Array.from({ length: CONFETTI_COUNT }).map(() => ({
    startX: Math.random() * width,
    endX: Math.random() * width,
    delay: Math.random() * 400,
    duration: 1800 + Math.random() * 1500,
    rotation: Math.random() * 720 - 360,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)] ?? '#F59E0B',
    size: 6 + Math.random() * 6,
    shape: Math.random() > 0.5 ? 'square' : 'circle',
  }));
}

function Confetti({ active }: { active: boolean }) {
  const { width, height } = Dimensions.get('window');
  const particles = useMemo(() => makeParticles(width), [width, active]);
  const anims = useRef(particles.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!active) {
      anims.forEach((a) => a.setValue(0));
      return;
    }
    Animated.stagger(
      20,
      anims.map((a, i) =>
        Animated.timing(a, {
          toValue: 1,
          duration: particles[i]?.duration ?? 2000,
          delay: particles[i]?.delay ?? 0,
          easing: Easing.out(Easing.quad),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ),
    ).start();
  }, [active, anims, particles]);

  if (!active) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {particles.map((p, i) => {
        const anim = anims[i];
        if (!anim) return null;
        const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-40, height * 0.7] });
        const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [p.startX, p.endX] });
        const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rotation}deg`] });
        const opacity = anim.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: p.size,
              height: p.size,
              borderRadius: p.shape === 'circle' ? p.size / 2 : 2,
              backgroundColor: p.color,
              transform: [{ translateX }, { translateY }, { rotate }],
              opacity,
            }}
          />
        );
      })}
    </View>
  );
}

/* ─────────────── Modal ─────────────── */

export function AhaMomentModal() {
  const { t } = useTranslation();
  const event = useAhaBus((s) => s.current);
  const clear = useAhaBus((s) => s.clear);
  const popScale = useRef(new Animated.Value(0.7)).current;
  const popOpacity = useRef(new Animated.Value(0)).current;
  const [countdown, setCountdown] = useState(Math.floor(AUTO_DISMISS_MS / 1000));

  useEffect(() => {
    if (!event) {
      popScale.setValue(0.7);
      popOpacity.setValue(0);
      setCountdown(Math.floor(AUTO_DISMISS_MS / 1000));
      return;
    }
    Animated.parallel([
      Animated.spring(popScale, { toValue: 1, useNativeDriver: true, friction: 6, tension: 80 }),
      Animated.timing(popOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();

    const tick = setInterval(() => {
      setCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    const dismissTimer = setTimeout(() => dismiss(), AUTO_DISMISS_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(dismissTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.key]);

  function dismiss() {
    Animated.parallel([
      Animated.timing(popOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(popScale, { toValue: 0.85, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      clear();
      popScale.setValue(0.7);
      popOpacity.setValue(0);
    });
  }

  if (!event) return null;

  // Resolve per-milestone meta (icon + badge + motivation)
  const meta = MILESTONE_META[event.key] ?? FALLBACK_META;

  const headline = t(event.headlineKey, event.headlineVars ?? {});
  const body = t(event.bodyKey, event.bodyVars ?? {});
  const milestoneKey = event.key.replace(/-/g, '_');
  const badgeLabel = t(`journey.milestones.${milestoneKey}`, { defaultValue: meta.badge });

  async function onShare() {
    try {
      await Share.share({
        message: `🎉 I just unlocked "${badgeLabel}" on avaiLo WorkForce and earned ${event!.points} points! ${body || meta.motivation}`,
      });
    } catch {}
  }

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <Pressable style={styles.backdrop} onPress={dismiss}>
        <Confetti active />
        <Animated.View
          style={[styles.card, { opacity: popOpacity, transform: [{ scale: popScale }] }]}
          // stop propagation so tapping the card doesn't dismiss
          onStartShouldSetResponder={() => true}
        >
          {/* Top row: countdown + close X */}
          <View style={styles.topRow}>
            <View style={styles.countdownChip}>
              <Ionicons name="time-outline" size={11} color={colors.inkMuted} />
              <Text style={styles.countdownText}>{countdown}s</Text>
            </View>
            <Pressable onPress={dismiss} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={18} color={colors.inkMuted} />
            </Pressable>
          </View>

          {/* Halo'd icon */}
          <View style={styles.iconHalo}>
            <View style={styles.iconCircle}>
              <Ionicons name={meta.icon} size={48} color="#fff" />
            </View>
          </View>

          {/* Caps label + headline */}
          <Text style={styles.label}>{t('aha.label')}</Text>
          <Text style={styles.headline} numberOfLines={2}>
            {headline}
          </Text>

          {/* Big amber points */}
          <View style={styles.pointsRow}>
            <Ionicons name="star" size={18} color="#F59E0B" />
            <Text style={styles.pointsBig}>+{event.points}</Text>
            <Text style={styles.pointsLabel}>{t('aha.pointsLabel')}</Text>
          </View>

          {/* Badge pill */}
          <View style={styles.badgePill}>
            <Ionicons name="trophy" size={14} color="#F59E0B" />
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>

          {/* Motivation body */}
          <Text style={styles.motivation}>{body || meta.motivation}</Text>

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable style={styles.shareBtn} onPress={onShare}>
              <Ionicons name="share-outline" size={15} color="#fff" />
              <Text style={styles.shareBtnText}>{t('aha.share')}</Text>
            </Pressable>
            <Pressable style={styles.continueBtn} onPress={dismiss}>
              <Text style={styles.continueBtnText}>{t('aha.keepGoing')}</Text>
              <Ionicons name="arrow-forward" size={15} color={colors.ink} />
            </Pressable>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#fff',
    borderRadius: 28,
    padding: spacing.xl,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: -8,
  },
  countdownChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countdownText: { fontSize: 11, color: colors.inkMuted, fontWeight: '700' },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconHalo: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F59E0B18',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F59E0B',
    letterSpacing: 1.4,
    marginTop: 4,
  },
  headline: {
    fontSize: 22,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    textAlign: 'center',
  },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  pointsBig: { fontSize: 36, fontWeight: '800', color: '#F59E0B' },
  pointsLabel: { fontSize: 14, color: colors.inkMuted, fontWeight: '600' },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F59E0B15',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#F59E0B30',
  },
  badgeText: { fontSize: 13, fontWeight: '700', color: '#F59E0B' },
  motivation: {
    fontSize: 14,
    color: colors.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 4,
  },
  actions: { flexDirection: 'row', gap: 8, width: '100%', marginTop: 8 },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F59E0B',
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  shareBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  continueBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  continueBtnText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
});
