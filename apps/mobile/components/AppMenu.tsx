import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import React, { useRef } from 'react';
import { Animated, GestureResponderEvent, PanResponder, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../hooks/useColors';
import { useApp } from '../context/AppContext';
import { MILESTONE_DEFS, getMilestoneStatus } from '../constants/milestones';
import { materialCommunityIconName } from '../lib/icons';

interface Props {
  visible: boolean;
  onClose: () => void;
  onNavigate?: (path: string) => void;
}

export function AppMenu({ visible, onClose, onNavigate }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { user, company, resetFlow, completedMilestones, milestones } = useApp();
  const slideAnim = useRef(new Animated.Value(400)).current;
  const scrollRef = useRef<ScrollView>(null);
  const dragY = useRef(new Animated.Value(0)).current;

  // PanResponder for pull-down-to-close gesture on handle
  const handlePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only respond to vertical gestures going down
        return gestureState.dy > 5;
      },
      onPanResponderMove: (_, gestureState) => {
        // Only allow dragging down (positive dy)
        if (gestureState.dy > 0) {
          dragY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        // If dragged down more than 100px, close the menu
        if (gestureState.dy > 100) {
          handleClose();
        } else {
          // Snap back
          Animated.spring(dragY, {
            toValue: 0,
            useNativeDriver: true,
            tension: 200,
            friction: 8,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        // Snap back if gesture is interrupted
        Animated.spring(dragY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 200,
          friction: 8,
        }).start();
      },
    })
  ).current;

  // Helper to translate milestone titles using existing journey translations
  const getMilestoneTitle = (milestone: { id: string; title?: string }): string => {
    const milestoneId = milestone.id;
    // Mapping for milestones that don't have direct key matches
    const keyMap: Record<string, string> = {
      'location-access': 'location_access',
      'check-in': 'check_in',
      'check-out': 'check_out',
      'adding-members': 'adding_members',
      'exchange-points': 'exchange_points',
      'first-challenge': 'first_challenge',
      'team-leader-check': 'team_leader_check',
      'beacon-device': 'connect_beacon',
      'dashboard': 'dashboard',
      'enhance-security': 'enhance_security',
      'team-leaderboard': 'team_leaderboard',
    };

    const key = keyMap[milestoneId] ?? milestoneId.replace(/-/g, '_');
    const translationKey = `journey.milestones.${key}`;
    const translated = t(translationKey) as string;

    // Fallback to the original title if translation returns the key itself
    if (translated === translationKey) {
      return milestone.title ?? milestoneId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    }
    return translated;
  };

  const onShow = () => {
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start();
  };

  const handleClose = () => {
    // Reset drag animation
    dragY.setValue(0);
    Animated.timing(slideAnim, {
      toValue: 400,
      duration: 240,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  const navigate = (path: string) => {
    const normalizedPath = path === '/invite-members' ? '/invite-members-choice' : path;
    dragY.setValue(0);
    Animated.timing(slideAnim, {
      toValue: 400,
      duration: 240,
      useNativeDriver: true,
    }).start(() => onNavigate?.(normalizedPath));
  };

  const s = styles(colors, insets);
  const menuMilestones = milestones.length > 0
    ? milestones
    : MILESTONE_DEFS.map((m) => {
        const status = getMilestoneStatus(m, completedMilestones);
        return {
          ...m,
          status,
          completed: status === 'completed',
          completedAt: completedMilestones[m.id] ?? null,
        };
      });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
      onShow={onShow}
    >
      <View style={s.backdrop}>
        <TouchableOpacity style={s.backdropTouch} onPress={handleClose} activeOpacity={1} />
        <Animated.View style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}>
          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.sheetContent}
            onContentSizeChange={() => {
              if (visible) scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
          >
            {/* Handle */}
            <Animated.View
              style={[s.handle, { transform: [{ translateY: dragY }] }]}
              {...handlePanResponder.panHandlers}
            />

            {/* User profile row */}
            <View style={s.profileRow}>
            <View style={s.avatar}>
              <Text style={s.avatarInitials}>
                {user?.name?.split(' ').map(w => w[0]).join('').slice(0, 2) ?? 'WF'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.profileName}>{user?.name ?? 'Employee'}</Text>
              <Text style={s.profileSub}>{user?.employeeId ?? ''} · {user?.department ?? ''}</Text>
            </View>
            <TouchableOpacity style={s.editBtn} onPress={() => navigate('/(tabs)/profile')}>
              <Feather name="edit-2" size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {/* Navigation section */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>{t('appMenu.navigation')}</Text>
            {[
              {
                icon: 'home',
                label: t('appMenu.home'),
                sub: t('appMenu.homeSub'),
                path: '/(tabs)',
                color: colors.accent,
                type: 'feather' as const,
              },
              {
                icon: 'account',
                label: t('appMenu.profile'),
                sub: t('appMenu.profileSub'),
                path: '/(tabs)/profile',
                color: colors.success,
                type: 'material' as const,
              },
              {
                icon: 'trophy',
                label: t('appMenu.leaderboard'),
                sub: t('appMenu.leaderboardSub'),
                path: '/leaderboard',
                color: '#f59e0b',
                type: 'material' as const,
              },
              {
                icon: 'map-marker-path',
                label: t('appMenu.journeyMap'),
                sub: t('appMenu.journeyMapSub'),
                path: '/journey-map',
                color: colors.warning,
                type: 'material' as const,
              },
            ].map(item => (
              <TouchableOpacity
                key={item.label}
                style={s.menuItem}
                onPress={() => item.path && navigate(item.path)}
                activeOpacity={0.7}
              >
                <View style={[s.menuItemIcon, { backgroundColor: item.color + '15' }]}>
                  {item.type === 'feather' ? (
                    <Feather name={item.icon as any} size={20} color={item.color} />
                  ) : (
                    <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.menuItemTitle}>{item.label}</Text>
                  <Text style={s.menuItemSub}>{item.sub}</Text>
                </View>
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
            ))}
          </View>

          {/* Milestones section */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>{t('appMenu.milestones')}</Text>
            <View style={s.milestonesCard}>
              {menuMilestones.map((m, idx) => {
                const status = m.status;
                const isCompleted = status === 'completed';
                const isLocked = status === 'locked';
                const isActive = status === 'active';
                const showNowBadge = isActive && m.id !== 'adding-members' && m.id !== 'dashboard';
                const color = isCompleted ? colors.success : isActive ? colors.primary : colors.mutedForeground;
                const tappable = !isLocked && !!m.route;
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      s.milestoneRow,
                      idx < menuMilestones.length - 1 && s.milestoneRowBorder,
                      isLocked && { opacity: 0.55 },
                    ]}
                    onPress={() => tappable && navigate(m.route!)}
                    disabled={!tappable}
                    activeOpacity={0.7}
                  >
                    <View style={[s.milestoneIcon, { backgroundColor: color + '15' }]}>
                      <MaterialCommunityIcons
                        name={isCompleted ? 'check-circle' : materialCommunityIconName(m.icon) as any}
                        size={16}
                        color={color}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          s.milestoneLabel,
                          isCompleted && { color: colors.mutedForeground, textDecorationLine: 'line-through' },
                        ]}
                      >
                        {getMilestoneTitle(m)}
                      </Text>
                      <Text style={s.milestoneSub} numberOfLines={1}>
                        {isLocked
                          ? t('appMenu.milestoneLocked')
                          : isActive
                          ? t('appMenu.milestoneActive')
                          : t('appMenu.milestoneCompleted', { points: m.points })}
                      </Text>
                    </View>
                    {showNowBadge && (
                      <View style={s.activePulse}>
                        <Text style={s.activePulseText}>{t('appMenu.milestoneNow')}</Text>
                      </View>
                    )}
                    {tappable && !isActive && (
                      <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
                    )}
                    {isLocked && <Feather name="lock" size={12} color={colors.mutedForeground} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Company section */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>{t('appMenu.company')}</Text>
            <TouchableOpacity
              style={s.menuItem}
              onPress={() => navigate('/(tabs)/company')}
              activeOpacity={0.7}
            >
              <View style={[s.menuItemIcon, { backgroundColor: colors.primary + '15' }]}>
                <MaterialCommunityIcons name="office-building" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuItemTitle}>{t('appMenu.companySetup')}</Text>
                <Text style={s.menuItemSub}>{company?.name ?? 'TechCorp Inc.'}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {/* Sign out */}
          <View style={s.section}>
            <TouchableOpacity
              style={[s.menuItem, s.signOutItem]}
              onPress={async () => {
                handleClose();
                setTimeout(async () => {
                  await resetFlow();
                  router.replace('/login');
                }, 260);
              }}
              activeOpacity={0.7}
            >
              <View style={[s.menuItemIcon, { backgroundColor: colors.destructive + '15' }]}>
                <Feather name="log-out" size={20} color={colors.destructive} />
              </View>
              <Text style={[s.menuItemTitle, { color: colors.destructive }]}>{t('appMenu.signOut')}</Text>
            </TouchableOpacity>
          </View>

            <View style={{ height: Math.max(insets.bottom, 16) }} />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'flex-end',
    },
    backdropTouch: {
      flex: 1,
    },
    sheet: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      paddingHorizontal: 20,
      paddingTop: 12,
      maxHeight: '92%',
      overflow: 'hidden',
    },
    sheetContent: {
      paddingBottom: 4,
    },
    handle: {
      width: 36,
      height: 4,
      backgroundColor: colors.border,
      borderRadius: 2,
      alignSelf: 'center',
      marginBottom: 20,
    },
    profileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 14,
      marginBottom: 18,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitials: {
      fontSize: 18,
      fontWeight: '900',
      color: '#fff',
    },
    profileName: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.foreground,
    },
    profileSub: {
      fontSize: 12,
      color: colors.mutedForeground,
      marginTop: 2,
    },
    editBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.primary + '12',
      alignItems: 'center',
      justifyContent: 'center',
    },
    section: {
      marginBottom: 14,
      gap: 6,
    },
    sectionTitle: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedForeground,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginLeft: 4,
      marginBottom: 4,
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 14,
    },
    menuItemIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuItemTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.foreground,
    },
    menuItemSub: {
      fontSize: 12,
      color: colors.mutedForeground,
      marginTop: 1,
    },
    signOutItem: {
      backgroundColor: colors.destructive + '08',
    },
    milestonesCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      overflow: 'hidden',
    },
    milestoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
    milestoneRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    milestoneIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    milestoneLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.foreground,
    },
    milestoneSub: {
      fontSize: 11,
      color: colors.mutedForeground,
      marginTop: 1,
    },
    activePulse: {
      backgroundColor: colors.primary,
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    activePulseText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#fff',
      letterSpacing: 0.5,
    },
  });
