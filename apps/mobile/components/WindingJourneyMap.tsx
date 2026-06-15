import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import React, { useRef, useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, Animated, I18nManager } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { Milestone } from '../context/AppContext';
import { materialCommunityIconName } from '../lib/icons';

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
const ROAD_OUTLINE_COLOR = '#4a7ec0';
const ROAD_BORDER_COLOR = '#c4d9ed';
const ROAD_FILL_COLOR = '#d6e6f5';
const ACTIVE_COLOR = '#1e40af';
const COMPLETE_COLOR = '#22c55e';
const COMPLETE_BG = '#f0fdf4';

function canvasLeft(left: number, width: number) {
  return I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
    ? CANVAS_W - left - width
    : left;
}

function buildPathD(pts: Array<{ x: number; y: number }>) {
  if (pts.length < 2) return '';
  const first = pts[0];
  if (!first) return '';
  let d = `M ${first.x} ${first.y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    if (!prev || !curr) continue;
    const midY = (prev.y + curr.y) / 2;
    d += ` C ${prev.x} ${midY} ${curr.x} ${midY} ${curr.x} ${curr.y}`;
  }
  return d;
}

function milestoneI18nKey(id: string) {
  const keyMap: Record<string, string> = {
    'account-created': 'account_created',
    'location-access': 'location_access',
    'check-in': 'check_in',
    'check-out': 'check_out',
    'enhance-security': 'enhance_security',
    'adding-members': 'adding_members',
    'exchange-points': 'exchange_points',
    'first-challenge': 'first_challenge',
    'team-leader-check': 'team_leader_check',
    'login-authentica': 'login_authentica',
    'fingerprint-setup': 'fingerprint_setup',
    'full-security-unlocked': 'full_security_unlocked',
    'location-setup': 'location_setup',
    'first-checkin': 'first_check_in',
    'add-team-members': 'add_team_members',
    'beacon-device': 'connect_beacon',
    'first-team-report': 'first_team_report',
    'weekly-digest-setup': 'weekly_digest_setup',
  };
  return keyMap[id] ?? id.replace(/-/g, '_');
}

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
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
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

interface Props {
  milestones: Milestone[];
  onMilestoneTap?: (milestone: Milestone) => void;
  bottomPadding?: number;
  header?: React.ReactNode;
  readOnly?: boolean;
}

export function WindingJourneyMap({ milestones, onMilestoneTap, bottomPadding = 120, header, readOnly = false }: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Calculate positions based on dynamic milestones
  const POSITIONS = useMemo(() => {
    return milestones.map((_, i) => ({
      x: i % 2 === 0 ? RIGHT_X : LEFT_X,
      y: START_Y + i * V_SPACING,
    }));
  }, [milestones]);

  const CANVAS_H = START_Y + Math.max(0, milestones.length - 1) * V_SPACING + 100;

  const completedCount = milestones.filter(m => m.completed).length;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.18, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  const fullPath = buildPathD(POSITIONS);
  const completedPath =
    completedCount > 0
      ? buildPathD(POSITIONS.slice(0, Math.min(completedCount + 1, POSITIONS.length)))
      : '';

  const s = styles(colors);

  return (
    <ScrollView
      style={s.mapScroll}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      overScrollMode="always"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: bottomPadding }}
    >
      {header ? <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 }}>{header}</View> : null}
      <View style={{ width: CANVAS_W, alignSelf: 'center', position: 'relative', height: CANVAS_H }}>
        {/* SVG road */}
        <Svg width={CANVAS_W} height={CANVAS_H} style={StyleSheet.absoluteFill}>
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
          <Path
            d={fullPath}
            stroke="#ffffff"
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
              stroke="#c8ddf0"
              strokeWidth={ROAD_WIDTH}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={1}
            />
          ) : null}
          {completedPath ? (
            <Path
              d={completedPath}
              stroke="#ffffff"
              strokeWidth={ROAD_CENTER_WIDTH}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="6 10"
            />
          ) : null}
        </Svg>

        {/* Milestone nodes */}
        {milestones.map((def, i) => {
          const pos = POSITIONS[i];
          if (!pos) return null;
          const isCompleted = def.completed;
          const isActive = def.status === 'active';
          const showNowBadge = isActive && def.id !== 'adding-members';
          const isLocked = def.status === 'locked';
          const isOptional = def.optional;
          const isCheckIn = def.id === 'check-in' || def.id === 'first-checkin';
          const canTapNode = !readOnly && (isActive || (isCompleted && def.repeatable));

          const r = isCheckIn ? CHECKIN_R : NODE_R;
          const nodeW = (r + 2) * 2;
          const borderR = r + 2;
          const nodeLeft = canvasLeft(pos.x - r - 2, nodeW);
          const nodeBaseColor = isCompleted ? COMPLETE_COLOR : ACTIVE_COLOR;

          const nodeColor = isCompleted ? COMPLETE_BG : isActive ? '#ffffff' : '#eff6ff';
          const iconColor = isCompleted ? COMPLETE_COLOR : isActive ? ACTIVE_COLOR : '#94a3b8';
          const borderColor = isActive
            ? nodeBaseColor
            : isCompleted
              ? nodeBaseColor
              : isOptional
                ? '#cbd5e1'
                : '#e2e8f0';

          return (
            <View
              key={def.id}
              style={{
                position: 'absolute',
                left: nodeLeft,
                top: pos.y - r - 2,
                width: nodeW,
                height: nodeW,
              }}
            >
              {/* Pulse ring for active */}
              {isActive && (
                <Animated.View
                  style={[
                    s.pulseRing,
                    {
                      borderColor: nodeBaseColor,
                      transform: [{ scale: pulseAnim }],
                      width: nodeW,
                      height: nodeW,
                      borderRadius: borderR,
                    },
                  ]}
                />
              )}
              {isActive && <PulseRing color={nodeBaseColor} size={nodeW} />}

              <TouchableOpacity
                style={[
                  s.node,
                  {
                    width: nodeW,
                    height: nodeW,
                    borderRadius: borderR,
                    backgroundColor: nodeColor,
                    borderColor,
                    borderWidth: isLocked ? 1.5 : 2.5,
                    borderStyle: isOptional && isLocked ? 'dashed' : 'solid',
                  },
                ]}
                onPress={() => canTapNode && onMilestoneTap?.(def)}
                activeOpacity={canTapNode ? 0.75 : 1}
                disabled={!canTapNode}
              >
                {isCheckIn ? (
                  // Expressive check-in icon: walking person entering + clock-check badge
                  <View style={s.checkInIconGroup}>
                    <MaterialCommunityIcons name={isCompleted ? 'account-check' : 'map-marker-check'} size={18} color={iconColor} />
                    <View
                      style={[
                        s.clockBadge,
                        {
                          backgroundColor: '#fff',
                          borderWidth: 1.5,
                          borderColor: nodeBaseColor + '60',
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={isCompleted ? 'check-bold' : 'clock-fast'}
                        size={10}
                        color={nodeBaseColor}
                      />
                    </View>
                  </View>
                ) : isCompleted ? (
                  <MaterialCommunityIcons name={materialCommunityIconName(def.icon) as any} size={20} color={iconColor} />
                ) : isLocked ? (
                  <MaterialCommunityIcons name={materialCommunityIconName(def.icon) as any} size={20} color={iconColor} />
                ) : (
                  <MaterialCommunityIcons name={materialCommunityIconName(def.icon) as any} size={20} color={iconColor} />
                )}
              </TouchableOpacity>

              {/* Completed check dot */}
              {isCompleted && (
                <View style={[s.completedDot, { backgroundColor: COMPLETE_COLOR }]}>
                  <Feather name="check" size={8} color="#fff" />
                </View>
              )}

              {/* Points badge */}
              {!isLocked && (
                <View style={[s.pointsBadge, { backgroundColor: ACTIVE_COLOR }]}>
                  <Text style={s.pointsBadgeText}>+{def.points}</Text>
                </View>
              )}
              {showNowBadge && (
                <View style={s.nowBadge}>
                  <Text style={s.nowBadgeText}>{t('journey.now')}</Text>
                </View>
              )}

              {/* Optional indicator */}
              {isOptional && !isCompleted && (
                <View style={s.optionalDot}>
                  <Text style={s.optionalDotText}>{t('journey.optionalShort')}</Text>
                </View>
              )}

              {/* Repeatable: small open-arrow badge on completed nodes */}
              {isCompleted && def.repeatable && (
                <View style={[s.repeatableBadge, { backgroundColor: nodeBaseColor }]}>
                  <Feather name="arrow-right" size={8} color="#fff" />
                </View>
              )}
            </View>
          );
        })}

        {/* Labels below nodes */}
        {milestones.map((def, i) => {
          const pos = POSITIONS[i];
          if (!pos) return null;
          const isRight = i % 2 === 0;
          const isCompleted = def.completed;
          const isActive = def.status === 'active';
          const isLocked = def.status === 'locked';
          const isOptional = def.optional;
          const isCheckIn = def.id === 'check-in' || def.id === 'first-checkin';
          const titleKey = milestoneI18nKey(def.id);
          const translatedTitle = t(`journey.milestones.${titleKey}`, { defaultValue: def.title });
          const r = isCheckIn ? CHECKIN_R : NODE_R;
          const isMirrored = I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL;

          const nodeBaseColor = isCompleted ? COMPLETE_COLOR : ACTIVE_COLOR;

          const labelWidth = 110;
          const labelLeft = Math.max(0, Math.min(
            isRight ? pos.x - r - labelWidth - 12 : pos.x + r + 12,
            CANVAS_W - labelWidth,
          ));

          return (
            <TouchableOpacity
              key={`label-${def.id}`}
              style={{
                position: 'absolute',
                left: canvasLeft(labelLeft, labelWidth),
                top: pos.y - 12,
                width: labelWidth,
                alignItems: isRight !== isMirrored ? 'flex-end' : 'flex-start',
              }}
              onPress={() => !readOnly && isActive && onMilestoneTap?.(def)}
              activeOpacity={!readOnly && isActive ? 0.6 : 1}
              disabled={readOnly || !isActive}
            >
              <Text
                style={[
                  s.nodeLabel,
                  isCompleted && { color: nodeBaseColor },
                  isLocked && { color: '#94a3b8' },
                  isActive && { color: ACTIVE_COLOR, fontWeight: '800' },
                ]}
                numberOfLines={2}
              >
                {translatedTitle}
              </Text>

              {isOptional && isLocked ? (
                <Text style={s.optionalLabel}>{t('journey.optional')}</Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = (colors: ReturnType<typeof import('../hooks/useColors').useColors>) =>
  StyleSheet.create({
    mapScroll: {
      flex: 1,
    },
    node: {
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#1e40af',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.14,
      shadowRadius: 6,
      elevation: 4,
    },
    pulseRing: {
      position: 'absolute',
      borderWidth: 2.5,
      backgroundColor: 'transparent',
    },
    completedDot: {
      position: 'absolute',
      top: -2,
      right: -2,
      width: 13,
      height: 13,
      borderRadius: 7,
      borderWidth: 2,
      borderColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center',
    },
    pointsBadge: {
      position: 'absolute',
      top: -9,
      right: -8,
      borderRadius: 10,
      paddingHorizontal: 5,
      paddingVertical: 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 3,
    },
    pointsBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#fff',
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
    optionalDot: {
      position: 'absolute',
      bottom: -2,
      right: -10,
      backgroundColor: '#94a3b8',
      borderRadius: 6,
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    optionalDotText: {
      fontSize: 8,
      fontWeight: '700',
      color: '#fff',
      textTransform: 'uppercase',
    },
    repeatableBadge: {
      position: 'absolute',
      bottom: -4,
      right: -4,
      width: 16,
      height: 16,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: '#fff',
    },
    nodeLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: '#334155',
      lineHeight: 13,
    },
    checkInIconGroup: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    clockBadge: {
      position: 'absolute',
      bottom: -3,
      right: -4,
      width: 13,
      height: 13,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionalLabel: {
      fontSize: 10,
      color: '#94a3b8',
      fontWeight: '600',
      marginTop: 2,
      fontStyle: 'italic',
    },
  });
