import { useEffect, useRef } from 'react';
import { Animated, I18nManager, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

/**
 * Replit Pendul `WindingJourneyMap.tsx` ported to our SDK + data model.
 * Milestones laid out in a zig-zag along a winding bezier road. Completed
 * sections render in solid blue with a dashed overlay; pending sections
 * use a grey gutter with light dashed center. The active (next) milestone
 * has a pulsing ring + concentric expanding ring.
 */

const CANVAS_W = 340;
const V_SPACING = 108;
const LEFT_X = 98;
const RIGHT_X = 242;
const NODE_R = 20;
const CHECKIN_R = NODE_R;
const START_Y = 48;
const ROAD_BORDER_WIDTH = 40;
const ROAD_WIDTH = 36;
const ROAD_CENTER_WIDTH = 2.5;
const ROAD_OUTLINE_WIDTH = 44;
const ROAD_OUTLINE_COLOR = '#4A7EC0';
const ROAD_BORDER_COLOR = '#C4D9ED';
const ROAD_FILL_COLOR = '#D6E6F5';
const ACTIVE_COLOR = '#1E40AF';
const COMPLETE_COLOR = '#22C55E';
const COMPLETE_BG = '#F0FDF4';
const LABEL_WIDTH = 110;
const LABEL_GAP = 12;

function canvasLeft(left: number, width: number) {
  return I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
    ? CANVAS_W - left - width
    : left;
}

type Milestone = {
  key: string;
  label: string;
  points: number;
  completed: boolean;
};

function buildPathD(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return '';
  const first = pts[0]!;
  let d = `M ${first.x} ${first.y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]!;
    const curr = pts[i]!;
    const midY = (prev.y + curr.y) / 2;
    d += ` C ${prev.x} ${midY} ${curr.x} ${midY} ${curr.x} ${curr.y}`;
  }
  return d;
}

const ICON_BY_KEY: Record<string, keyof typeof Ionicons.glyphMap> = {
  account_created: 'person-circle',
  login: 'shield-checkmark',
  biometrics: 'finger-print',
  location_access: 'location',
  check_in: 'walk',
  check_out: 'log-out',
  dashboard: 'grid',
  enhance_security: 'shield',
  adding_members: 'people-circle',
  exchange_points: 'gift',
  first_challenge: 'trophy',
  team_leader_check: 'checkbox',
  login_authentica: 'shield-checkmark',
  fingerprint_setup: 'finger-print',
  face_setup: 'happy',
  voice_setup: 'mic',
  full_security_unlocked: 'shield',
  first_check_in: 'walk',
  first_checkin: 'walk',
  first_check_out: 'log-out',
  on_time_checkin: 'time',
  on_time_checkout: 'time',
  full_shift_completed: 'checkmark-done-circle',
  three_day_streak: 'flame-outline',
  five_day_streak: 'flame',
  seven_day_streak: 'flame',
  on_time_week: 'sunny',
  perfect_month: 'calendar',
  team_player: 'people',
  points_master: 'star',
  referral_success: 'person-add',
  company_setup_completed: 'business',
  first_employee_invited: 'person-add',
  add_team_members: 'people-circle',
  connect_beacon: 'bluetooth',
  first_team_report: 'bar-chart',
  weekly_digest_setup: 'logo-whatsapp',
  location_setup: 'location',
};

function PulseRing({ color, size }: { color: string; size: number }) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.55, duration: 900, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1, duration: 900, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0, duration: 900, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.55, duration: 900, useNativeDriver: true }),
        ]),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scale, opacity]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2.5,
        borderColor: color,
        opacity,
        transform: [{ scale }],
        zIndex: 0,
      }}
      pointerEvents="none"
    />
  );
}

export function JourneyMapSvg({
  milestones,
  onMilestoneTap,
}: {
  milestones: Milestone[];
  onMilestoneTap?: (m: Milestone) => void;
}) {
  const { t } = useTranslation();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.18, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const positions = milestones.map((_, i) => ({
    x: i % 2 === 0 ? RIGHT_X : LEFT_X,
    y: START_Y + i * V_SPACING,
  }));
  const canvasH = positions.length > 0 ? START_Y + (positions.length - 1) * V_SPACING + 100 : 200;

  const completedCount = milestones.filter((m) => m.completed).length;
  const activeIdx = milestones.findIndex((m) => !m.completed);

  const fullPath = buildPathD(positions);
  const completedPath =
    completedCount > 0
      ? buildPathD(positions.slice(0, Math.min(completedCount + 1, positions.length)))
      : '';

  return (
    <View style={[styles.canvas, { width: CANVAS_W, height: canvasH }]}>
      {/* SVG winding road */}
      <Svg width={CANVAS_W} height={canvasH} style={StyleSheet.absoluteFill}>
        {/* Pending / full road — dark blue outline */}
        <Path
          d={fullPath}
          stroke={ROAD_OUTLINE_COLOR}
          strokeWidth={ROAD_OUTLINE_WIDTH}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={fullPath}
          stroke={ROAD_BORDER_COLOR}
          strokeWidth={ROAD_BORDER_WIDTH}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={fullPath}
          stroke={ROAD_FILL_COLOR}
          strokeWidth={ROAD_WIDTH}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Pending — dashed light center */}
        <Path
          d={fullPath}
          stroke="#FFFFFF"
          strokeWidth={ROAD_CENTER_WIDTH}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="6 10"
        />
        {/* Completed road — same outline, slightly more saturated fill */}
        {completedPath ? (
          <Path
            d={completedPath}
            stroke={ROAD_OUTLINE_COLOR}
            strokeWidth={ROAD_OUTLINE_WIDTH}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {completedPath ? (
          <Path
            d={completedPath}
            stroke={ROAD_BORDER_COLOR}
            strokeWidth={ROAD_BORDER_WIDTH}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {completedPath ? (
          <Path
            d={completedPath}
            stroke="#C8DDF0"
            strokeWidth={ROAD_WIDTH}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={1}
          />
        ) : null}
        {/* Completed — dashed sky overlay */}
        {completedPath ? (
          <Path
            d={completedPath}
            stroke="#FFFFFF"
            strokeWidth={ROAD_CENTER_WIDTH}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 10"
          />
        ) : null}
      </Svg>

      {/* Milestone nodes */}
      {milestones.map((m, i) => {
        const pos = positions[i]!;
        const normalizedKey = m.key.replace(/-/g, '_');
        const isCompleted = m.completed;
        const isActive = i === activeIdx;
        const showNowBadge = isActive && m.key !== 'adding-members';
        const isLocked = !isCompleted && !isActive;
        const isCheckIn = normalizedKey === 'check_in' || normalizedKey === 'first_checkin' || normalizedKey === 'first_check_in';

        const r = isCheckIn ? CHECKIN_R : NODE_R;
        const nodeW = (r + 2) * 2;
        const borderR = r + 2;
        const nodeLeft = canvasLeft(pos.x - r - 2, nodeW);
        const baseColor = isCompleted ? COMPLETE_COLOR : ACTIVE_COLOR;

        const fill = isCompleted ? COMPLETE_BG : isActive ? '#FFFFFF' : '#EFF6FF';
        const iconColor = isCompleted ? '#fff' : isActive ? baseColor : '#94A3B8';
        const borderColor = isActive ? baseColor : isCompleted ? baseColor : '#E2E8F0';

        const iconName = ICON_BY_KEY[normalizedKey] ?? 'star-outline';
        const isRight = i % 2 === 0;
        const isMirrored = I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL;
        const labelLeft = Math.max(
          0,
          Math.min(
            isRight ? pos.x - r - LABEL_WIDTH - LABEL_GAP : pos.x + r + LABEL_GAP,
            CANVAS_W - LABEL_WIDTH,
          ),
        );

        return (
          <View key={m.key}>
            <View
              style={{
                position: 'absolute',
                left: nodeLeft,
                top: pos.y - r - 2,
                width: nodeW,
                height: nodeW,
              }}
            >
              {isActive && (
                <Animated.View
                  style={[
                    styles.pulseInner,
                    {
                      borderColor: baseColor,
                      transform: [{ scale: pulse }],
                      width: nodeW,
                      height: nodeW,
                      borderRadius: borderR,
                    },
                  ]}
                />
              )}
              {isActive && <PulseRing color={baseColor} size={nodeW} />}

              <TouchableOpacity
                style={[
                  styles.node,
                  {
                    width: nodeW,
                    height: nodeW,
                    borderRadius: borderR,
                    backgroundColor: fill,
                    borderColor,
                    borderWidth: isLocked ? 1.5 : 2.5,
                  },
                ]}
                onPress={() => onMilestoneTap?.(m)}
                activeOpacity={isActive || isCompleted ? 0.75 : 1}
                disabled={!isActive && !isCompleted}
              >
                {isCheckIn ? (
                  <View style={styles.checkInIconGroup}>
                    <Ionicons name={isCompleted ? 'walk' : 'location'} size={18} color={isCompleted ? COMPLETE_COLOR : iconColor} />
                    <View
                      style={[
                        styles.clockBadge,
                        {
                          backgroundColor: '#fff',
                          borderWidth: 1.5,
                          borderColor: `${baseColor}60`,
                        },
                      ]}
                    >
                      <Ionicons
                        name={isCompleted ? 'checkmark' : 'time'}
                        size={10}
                        color={baseColor}
                      />
                    </View>
                  </View>
                ) : (
                  <Ionicons name={iconName} size={20} color={isCompleted ? COMPLETE_COLOR : iconColor} />
                )}
              </TouchableOpacity>

              {isCompleted && (
                <View style={[styles.completedDot, { backgroundColor: COMPLETE_COLOR }]}>
                  <Ionicons name="checkmark" size={8} color="#fff" />
                </View>
              )}

              {!isLocked && (
                <View style={[styles.pointsBadge, { backgroundColor: ACTIVE_COLOR }]}>
                  <Text style={styles.pointsBadgeText}>+{m.points}</Text>
                </View>
              )}
              {showNowBadge && (
                <View style={styles.nowBadge}>
                  <Text style={styles.nowBadgeText}>{t('journey.now')}</Text>
                </View>
              )}
            </View>

            <Text
              style={[
                styles.label,
                {
                  left: canvasLeft(labelLeft, LABEL_WIDTH),
                  top: pos.y - 12,
                  color: isCompleted ? COMPLETE_COLOR : isActive ? ACTIVE_COLOR : '#94A3B8',
                  fontWeight: isActive || isCompleted ? '700' : '600',
                  textAlign: isRight !== isMirrored ? 'right' : 'left',
                },
              ]}
              numberOfLines={2}
            >
              {m.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { alignSelf: 'center', position: 'relative' },
  node: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E40AF',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  pulseInner: { position: 'absolute', borderWidth: 2.5 },
  checkInIconGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  clockBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 13,
    height: 13,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  pointsBadge: {
    position: 'absolute',
    top: -9,
    right: -8,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  pointsBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
  label: {
    position: 'absolute',
    width: LABEL_WIDTH,
    fontSize: 10,
    lineHeight: 13,
  },
  nowBadge: {
    position: 'absolute',
    bottom: -10,
    left: 0,
    backgroundColor: ACTIVE_COLOR,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  nowBadgeText: {
    color: '#fff',
    fontSize: 7,
    fontWeight: '900',
  },
});
