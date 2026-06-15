import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import * as ExpoLocation from 'expo-location';
import { api } from '../lib/api';
import type { AuthUser } from '@availo/shared';
import { useAuth } from '../lib/auth';
import { MILESTONE_DEFS, getMilestoneStatus } from '../constants/milestones';

// Milestone types matching API response
export interface Milestone {
  id: string;
  section: string;
  title: string;
  description: string;
  icon: string;
  points: number;
  route: string | null;
  prereqs: string[];
  autoCompleted?: boolean;
  optional: boolean;
  repeatable: boolean;
  status: 'completed' | 'active' | 'locked';
  completed: boolean;
  completedAt: string | null;
}

export interface JourneyResponse {
  track: 'admin' | 'employee';
  milestones: Milestone[];
  balancePoints: number;
  totalPoints: number;
  streakDays: number;
  badge: string;
}

const LEGACY_MILESTONE_ALIASES: Record<string, string> = {
  'login-authentica': 'login',
  'fingerprint-setup': 'biometrics',
  'location-setup': 'location-access',
  'first-checkin': 'check-in',
  'first-checkout': 'check-out',
  'add-team-members': 'adding-members',
  'beacon-device': 'location-access',
  'full-security-unlocked': 'enhance-security',
  'first-challenge': 'exchange-points',
};

const FIRST_CHALLENGE_SOURCE_IDS = new Set([
  'three-day-streak',
  'five-day-streak',
  'ten-day-streak',
  'twenty-day-streak',
  'thirty-day-streak',
  'team-player',
  'points-master',
]);

type JourneyStateFlags = {
  hasCheckedInOnce?: boolean;
  hasCheckedOutOnce?: boolean;
};

export function canonicalizeJourney(
  data: JourneyResponse,
  stateFlags?: JourneyStateFlags | null,
): { milestones: Milestone[]; completedMap: Record<string, string> } {
  const completedMap: Record<string, string> = {};

  for (const milestone of data.milestones) {
    if (!milestone.completed || !milestone.completedAt) continue;
    const canonicalId = LEGACY_MILESTONE_ALIASES[milestone.id] ?? milestone.id;
    completedMap[canonicalId] = milestone.completedAt;
    if (FIRST_CHALLENGE_SOURCE_IDS.has(canonicalId)) {
      completedMap['exchange-points'] = milestone.completedAt;
    }
  }

  const fallbackCompletedAt = new Date().toISOString();
  if (stateFlags?.hasCheckedInOnce && !completedMap['check-in']) {
    completedMap['check-in'] = fallbackCompletedAt;
  }
  if (stateFlags?.hasCheckedOutOnce) {
    if (!completedMap['check-out']) {
      completedMap['check-out'] = fallbackCompletedAt;
    }
  }

  const apiMilestoneIds = new Set(data.milestones.map((milestone) => LEGACY_MILESTONE_ALIASES[milestone.id] ?? milestone.id));
  const visibleDefs = apiMilestoneIds.size > 0
    ? MILESTONE_DEFS.filter((def) => apiMilestoneIds.has(def.id))
    : MILESTONE_DEFS;

  const milestones = visibleDefs.map((def) => {
    const status = getMilestoneStatus(def, completedMap);
    const completedAt = completedMap[def.id] ?? null;
    return {
      ...def,
      optional: def.optional ?? false,
      repeatable: def.repeatable ?? false,
      status,
      completed: status === 'completed',
      completedAt,
    };
  });

  return { milestones, completedMap };
}

type BackendCompanyResponse = {
  company: {
    _id: string;
    name: string;
    code?: string;
    location?: {
      label?: string;
      latitude?: number;
      longitude?: number;
      radiusMeters?: number;
    };
    approvedLocations?: {
      _id?: string;
      label?: string;
      latitude?: number;
      longitude?: number;
      radiusMeters?: number;
    }[];
  };
};

export type UserRole = 'employee' | 'manager' | 'admin';

export interface AppUser {
  id: string;
  name: string;
  role: UserRole;
  employeeId: string;
  department: string;
  checkInCount: number;
  totalPoints: number;
  badge: string;
  biometrics: string[];
  badges: string[];
  currentStreak: number;
  longestStreak: number;
  lastCheckInDate: string | null;
  streakBadgesAwarded: number[];
  isFirstUser: boolean;
  balancePoints?: number;
  milestonesCompleted?: string[];
  totalMilestones?: number;
  track?: 'admin' | 'employee';
  hasCheckedInOnce?: boolean;
  hasCheckedOutOnce?: boolean;
}

export const STREAK_BADGE_THRESHOLDS = [3, 7, 14, 30, 60, 100] as const;
export const STREAK_BADGE_LABELS: Record<number, { title: string; emoji: string }> = {
  3: { title: 'Your First Challenge', emoji: '🔥' },
  7: { title: 'Week Warrior', emoji: '⚡' },
  14: { title: 'Two-Week Titan', emoji: '💪' },
  30: { title: 'Monthly Master', emoji: '🏆' },
  60: { title: '60-Day Legend', emoji: '👑' },
  100: { title: 'Century Champion', emoji: '💎' },
};

export interface Location {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
}

export interface Shift {
  id: string;
  attendanceId?: string;
  serverShiftId?: string;
  name: string;
  startTime: string;
  endTime: string;
  location: Location;
  points: number;
}

export interface Session {
  id: string;
  checkInTime: string;
  checkOutTime: string | null;
  duration: number | null;
  pointsEarned: number;
  flags: string[];
  shiftName: string;
}

export type HomeState = 'before_checkin' | 'active_shift' | 'after_checkout';

export interface Company {
  id: string;
  name: string;
  code: string;
  officeName: string;
  locations: Location[];
  employeeCount: number;
  hasOfficeLocation?: boolean;
}

type AttendanceCheckInResponse = {
  attendance: {
    _id: string;
    shiftId?: string | null;
    checkInAt: string;
  };
  gamification?: {
    balancePoints: number;
    totalPoints: number;
    badge?: string;
    streakDays?: number;
  };
  streakAward?: {
    key: string;
    points: number;
    alreadyCompleted: boolean;
  } | null;
};

type AttendanceCheckOutResponse = {
  attendance: {
    _id: string;
    checkInAt: string;
    checkOutAt: string;
    durationMinutes: number | null;
  };
  pointsEarned?: number;
  gamification?: {
    balancePoints: number;
    totalPoints: number;
    badge?: string;
    streakDays?: number;
  };
};

type ActiveAttendanceResponse = {
  attendance: {
    _id: string;
    shiftId?: string;
    checkInAt: string;
  } | null;
};

export type InvitationStatus = 'sent' | 'pending' | 'joined';
export interface Invitation {
  id: string;
  contact: string;
  channel: 'email' | 'phone' | 'link';
  status: InvitationStatus;
  invitedAt: string;
  joinedAt?: string;
}

export interface CustomShift {
  id: string;
  serverId?: string;
  name: string;
  type?: 'morning' | 'evening' | 'night' | 'half_day' | 'custom';
  date: string;
  startTime: string;
  endTime: string;
  notes?: string;
  createdAt: string;
}

type ScheduledShiftCreateResponse = {
  shift: {
    _id: string;
    name: string;
    type?: CustomShift['type'];
    date: string;
    startTime: string;
    endTime: string;
    notes?: string | null;
    createdAt: string;
  };
};

export type DeviceMode = 'personal' | 'kiosk' | null;

export interface AppContextType {
  user: AppUser | null;
  company: Company | null;
  homeState: HomeState;
  currentShift: Shift | null;
  lastSession: Session | null;
  nextShift: Shift | null;
  showSessionSummary: boolean;
  biometricNudgeShown: boolean;
  lastBiometricReminderAt: string | null;
  shouldShowBiometricReminder: boolean;
  completedMilestones: Record<string, string>;
  milestones: Milestone[];
  pendingFeedbackMilestone: string | null;
  pendingAhaMilestone: string | null;
  seenAhaMoments: string[];
  invitations: Invitation[];
  customShifts: CustomShift[];
  deviceMode: DeviceMode;

  isLoggedIn: boolean;
  hasCompletedOnboarding: boolean;
  hasViewedJourneyOverview: boolean;
  isLoading: boolean;

  checkIn: (location: Location) => Promise<void>;
  checkOut: () => Promise<void>;
  recordCompletedSession: (session: Session, userPatch?: Partial<AppUser>) => Promise<void>;
  dismissSessionSummary: () => void;
  addBiometric: (type: string) => Promise<void>;
  dismissBiometricNudge: () => void;
  dismissBiometricReminder: () => Promise<void>;
  awardBadge: (id: string, points: number) => Promise<void>;
  simulateNextStreakDay: () => Promise<void>;
  completeMilestone: (id: string) => Promise<void>;
  refreshCompany: () => Promise<Company | null>;
  refreshMilestones: () => Promise<void>;
  refreshActiveShift: () => Promise<void>;
  dismissFeedback: () => void;
  dismissAhaMoment: () => void;
  setUser: (user: AppUser) => void;
  setCompany: (company: Company) => void;
  updateOfficeName: (name: string) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  setHasViewedJourneyOverview: (v: boolean) => Promise<void>;
  resetFlow: () => Promise<void>;
  addInvitation: (inv: Omit<Invitation, 'id' | 'invitedAt' | 'status'> & { status?: InvitationStatus }) => Promise<Invitation>;
  updateInvitationStatus: (id: string, status: InvitationStatus) => Promise<void>;
  addCustomShift: (shift: Omit<CustomShift, 'id' | 'createdAt'>) => Promise<CustomShift>;
  setDeviceMode: (mode: DeviceMode) => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

// Convert AuthUser to AppUser
function authUserToAppUser(authUser: AuthUser): AppUser {
  return {
    id: authUser.id,
    name: authUser.name,
    role: (authUser.role as UserRole) || 'employee',
    employeeId: (authUser as any).employeeId || 'EMP-0000',
    department: (authUser as any).department || 'General',
    checkInCount: (authUser as any).checkInCount || 0,
    totalPoints: authUser.totalPoints || 0,
    badge: authUser.badge || 'Starter',
    biometrics: authUser.biometrics || [],
    badges: [],
    currentStreak: authUser.streakDays || 0,
    longestStreak: authUser.streakDays || 0,
    lastCheckInDate: null,
    streakBadgesAwarded: [],
    isFirstUser: false,
    balancePoints: authUser.balancePoints || 0,
    milestonesCompleted: authUser.milestonesCompleted || [],
    totalMilestones: authUser.totalMilestones || 8,
    track: authUser.track || (authUser.role === 'admin' ? 'admin' : 'employee'),
    hasCheckedInOnce: (authUser as any).hasCheckedInOnce || false,
    hasCheckedOutOnce: authUser.hasCheckedOutOnce || false,
  };
}

function backendCompanyToAppCompany(company: BackendCompanyResponse['company']): Company {
  const location = company.location;
  const hasOfficeLocation =
    typeof location?.latitude === 'number' && typeof location?.longitude === 'number';
  const officeName = location?.label || 'Head Office';
  const approvedLocations = (company.approvedLocations ?? [])
    .filter((item) => typeof item?.latitude === 'number' && typeof item?.longitude === 'number')
    .map((item, index) => ({
      id: item._id || `approved-location-${index}`,
      name: item.label || `Approved Location ${index + 1}`,
      address: item.label || `Approved Location ${index + 1}`,
      latitude: item.latitude!,
      longitude: item.longitude!,
      radiusMeters: item.radiusMeters ?? 150,
    }));
  return {
    id: company._id,
    name: company.name,
    code: company.code || '',
    officeName,
    locations: [
      {
        id: 'primary-location',
        name: officeName,
        address: officeName,
        latitude: hasOfficeLocation ? location.latitude! : MOCK_COMPANY.locations[0]!.latitude,
        longitude: hasOfficeLocation ? location.longitude! : MOCK_COMPANY.locations[0]!.longitude,
        radiusMeters: location?.radiusMeters ?? MOCK_COMPANY.locations[0]!.radiusMeters,
      },
      ...approvedLocations,
    ],
    employeeCount: 0,
    hasOfficeLocation,
  };
}

const MOCK_COMPANY: Company = {
  id: 'comp1',
  name: 'TechCorp Inc.',
  code: 'TECH-9482',
  officeName: 'TechCorp HQ',
  locations: [
    {
      id: 'loc1',
      name: 'TechCorp HQ',
      address: '123 Business Ave, New York, NY',
      latitude: 40.7128,
      longitude: -74.006,
    },
  ],
  employeeCount: 1,
};

const MOCK_NEXT_SHIFT: Shift = {
  id: 'shift1',
  name: 'Morning Shift',
  startTime: new Date().toISOString(),
  endTime: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
  location: MOCK_COMPANY.locations[0]!,
  points: 100,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user: authUser, logout: authLogout } = useAuth();
  const [user, setUserState] = useState<AppUser | null>(null);
  const [company, setCompanyState] = useState<Company | null>(null);
  const [homeState, setHomeState] = useState<HomeState>('before_checkin');
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);
  const [lastSession, setLastSession] = useState<Session | null>(null);
  const [nextShift, setNextShift] = useState<Shift | null>(MOCK_NEXT_SHIFT);
  const [showSessionSummary, setShowSessionSummary] = useState(false);
  const [biometricNudgeShown, setBiometricNudgeShown] = useState(false);
  const [lastBiometricReminderAt, setLastBiometricReminderAt] = useState<string | null>(null);
  const [completedMilestones, setCompletedMilestones] = useState<Record<string, string>>({});
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [pendingFeedbackMilestone, setPendingFeedbackMilestone] = useState<string | null>(null);
  const [ahaQueue, setAhaQueue] = useState<string[]>([]);
  const [seenAhaMoments, setSeenAhaMoments] = useState<string[]>([]);
  const completedMilestonesRef = useRef<Record<string, string>>({});
  const userStateRef = useRef<AppUser | null>(null);
  const seenAhaRef = useRef<string[]>([]);
  const feedbackTimeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [customShifts, setCustomShifts] = useState<CustomShift[]>([]);
  const [deviceMode, setDeviceModeState] = useState<DeviceMode>(null);
  const inviteTimeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [hasViewedJourneyOverview, setHasViewedJourneyOverviewState] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Sync with auth user
  useEffect(() => {
    if (authUser) {
      const appUser = authUserToAppUser(authUser);
      userStateRef.current = appUser;
      setUserState(appUser);
      setIsLoggedIn(true);
    } else {
      userStateRef.current = null;
      setUserState(null);
      setCompanyState(null);
      setIsLoggedIn(false);
    }
  }, [authUser]);

  useEffect(() => {
    loadPersistedState();
  }, []);

  const loadPersistedState = async () => {
    try {
      const savedState = await AsyncStorage.getItem('appState');
      if (savedState) {
        const parsed = JSON.parse(savedState);
        // Only load non-user-specific state to prevent data leakage between users/companies
        // User-specific data (user, company, milestones, etc.) should always come from API
        if (parsed.hasCompletedOnboarding) setHasCompletedOnboarding(parsed.hasCompletedOnboarding);
        if (parsed.hasViewedJourneyOverview) setHasViewedJourneyOverviewState(parsed.hasViewedJourneyOverview);
        if (parsed.deviceMode) setDeviceModeState(parsed.deviceMode);
      }
    } catch (_e) {}
    setIsLoading(false);
  };

  const refreshCompany = useCallback(async () => {
    try {
      const data = await api<BackendCompanyResponse>('/api/company/me');
      const nextCompany = backendCompanyToAppCompany(data.company);
      setCompanyState((prev) => {
        const sameLocations =
          prev?.locations.length === nextCompany.locations.length &&
          prev.locations.every((location, index) => {
            const nextLocation = nextCompany.locations[index];
            return (
              nextLocation &&
              location.id === nextLocation.id &&
              location.name === nextLocation.name &&
              location.address === nextLocation.address &&
              location.latitude === nextLocation.latitude &&
              location.longitude === nextLocation.longitude &&
              location.radiusMeters === nextLocation.radiusMeters
            );
          });
        if (
          prev?.id === nextCompany.id &&
          prev.name === nextCompany.name &&
          prev.code === nextCompany.code &&
          prev.officeName === nextCompany.officeName &&
          sameLocations
        ) {
          return prev;
        }
        return nextCompany;
      });
      return nextCompany;
    } catch (error) {
      console.error('Failed to fetch company:', error);
      return null;
    }
  }, []);

  const saveState = useCallback(async (updates: Record<string, unknown>) => {
    const next = writeQueueRef.current.then(async () => {
      try {
        const savedState = await AsyncStorage.getItem('appState');
        const current = savedState ? JSON.parse(savedState) : {};
        await AsyncStorage.setItem('appState', JSON.stringify({ ...current, ...updates }));
      } catch (_e) {}
    });
    writeQueueRef.current = next.catch(() => {});
    return next;
  }, []);

  // Fetch milestones from API
  const refreshMilestones = useCallback(async () => {
    try {
      const data = await api<JourneyResponse>('/api/journey/me');
      const canonical = canonicalizeJourney(data, userStateRef.current);
      setMilestones(canonical.milestones);

      // Update completed milestones map from canonicalized API data.
      const completedMap = canonical.completedMap;
      setCompletedMilestones(completedMap);
      completedMilestonesRef.current = completedMap;

      // Update user points from API without making this callback depend on user.
      setUserState(prev => prev ? {
        ...prev,
        totalPoints: data.totalPoints,
        balancePoints: data.balancePoints,
        badge: data.badge,
        milestonesCompleted: canonical.milestones.filter(m => m.completed).map(m => m.id),
        totalMilestones: canonical.milestones.length,
        currentStreak: data.streakDays,
      } : prev);
    } catch (error) {
      console.error('Failed to fetch milestones:', error);
    }
  }, []);

  const refreshActiveShift = useCallback(async () => {
    try {
      const data = await api<ActiveAttendanceResponse>('/api/attendance/active');
      if (!data.attendance) {
        setHomeState((prev) => {
          if (prev !== 'active_shift') return prev;
          setCurrentShift(null);
          return 'before_checkin';
        });
        return;
      }

      const attendance = data.attendance;
      const location = company?.locations[0] ?? MOCK_COMPANY.locations[0]!;
      setCurrentShift((prev) => {
        if (prev?.attendanceId === attendance._id && prev.startTime === attendance.checkInAt) return prev;
        return {
          id: attendance.shiftId ?? attendance._id,
          serverShiftId: attendance.shiftId,
          attendanceId: attendance._id,
          name: prev?.name ?? MOCK_NEXT_SHIFT.name,
          startTime: attendance.checkInAt,
          endTime: prev?.endTime ?? new Date(new Date(attendance.checkInAt).getTime() + 8 * 60 * 60 * 1000).toISOString(),
          location,
          points: prev?.points ?? 100,
        };
      });
      setHomeState((prev) => (prev === 'active_shift' ? prev : 'active_shift'));
    } catch (error) {
      console.error('Failed to refresh active shift:', error);
    }
  }, [company]);

  // Fetch milestones when user logs in
  useEffect(() => {
    if (isLoggedIn) {
      refreshCompany();
      refreshMilestones();
      refreshActiveShift();
    } else {
      setMilestones([]);
      setCompletedMilestones({});
      completedMilestonesRef.current = {};
    }
  }, [isLoggedIn, refreshCompany, refreshMilestones, refreshActiveShift]);

  const completeMilestone = useCallback(async (id: string) => {
    try {
      // Call API to complete the milestone
      const response = await api<JourneyResponse & { newlyCompleted?: Milestone }>(`/api/journey/complete/${id}`, {
        method: 'POST',
      });
      const canonical = canonicalizeJourney(response, userStateRef.current);

      // Update milestones state from response
      setMilestones(canonical.milestones);

      // Update completed milestones map
      const completedMap = canonical.completedMap;
      setCompletedMilestones(completedMap);
      completedMilestonesRef.current = completedMap;

      // Update user points from API without tying this callback to user identity.
      setUserState(prev => prev ? {
        ...prev,
        totalPoints: response.totalPoints,
        balancePoints: response.balancePoints,
        badge: response.badge,
        milestonesCompleted: canonical.milestones.filter(m => m.completed).map(m => m.id),
        totalMilestones: canonical.milestones.length,
        currentStreak: response.streakDays,
      } : prev);

      const KEY_AHA_MILESTONES = new Set([
        'check-in',
        'check-out',
        'adding-members',
        'exchange-points',
      ]);
      if (KEY_AHA_MILESTONES.has(id) && !seenAhaRef.current.includes(id)) {
        const updatedSeen = [...seenAhaRef.current, id];
        seenAhaRef.current = updatedSeen;
        setSeenAhaMoments(updatedSeen);
        setAhaQueue(q => (q.includes(id) ? q : [...q, id]));
        saveState({ seenAhaMoments: updatedSeen });
      }

      // Show feedback modal if it's a new milestone (not auto-completed)
      if (response.newlyCompleted && !response.newlyCompleted.autoCompleted && id !== 'biometrics') {
        const t = setTimeout(() => {
          feedbackTimeoutsRef.current.delete(t);
          setPendingFeedbackMilestone(id);
        }, 5200);
        feedbackTimeoutsRef.current.add(t);
      }
    } catch (error) {
      console.error('Failed to complete milestone:', error);
    }
  }, [saveState]);

  const dismissFeedback = useCallback(() => {
    setPendingFeedbackMilestone(null);
  }, []);

  const dismissAhaMoment = useCallback(() => {
    setAhaQueue(q => q.slice(1));
  }, []);

  useEffect(() => {
    return () => {
      feedbackTimeoutsRef.current.forEach(clearTimeout);
      feedbackTimeoutsRef.current.clear();
      inviteTimeoutsRef.current.forEach(clearTimeout);
      inviteTimeoutsRef.current.clear();
    };
  }, []);

  const completeOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(true);
    await saveState({ hasCompletedOnboarding: true });
  }, [saveState]);

  const setHasViewedJourneyOverview = useCallback(async (v: boolean) => {
    setHasViewedJourneyOverviewState(v);
    await saveState({ hasViewedJourneyOverview: v });
  }, [saveState]);

  const resetFlow = useCallback(async () => {
    await AsyncStorage.removeItem('appState');
    await authLogout();
    setIsLoggedIn(false);
    setHasCompletedOnboarding(false);
    setHasViewedJourneyOverviewState(false);
    userStateRef.current = null;
    setUserState(null);
    setCompanyState(null);
    setHomeState('before_checkin');
    setCurrentShift(null);
    setLastSession(null);
    setBiometricNudgeShown(false);
    setLastBiometricReminderAt(null);
    setCompletedMilestones({});
    completedMilestonesRef.current = {};
    setPendingFeedbackMilestone(null);
    setAhaQueue([]);
    setSeenAhaMoments([]);
    seenAhaRef.current = [];
    feedbackTimeoutsRef.current.forEach(clearTimeout);
    feedbackTimeoutsRef.current.clear();
    inviteTimeoutsRef.current.forEach(clearTimeout);
    inviteTimeoutsRef.current.clear();
    setInvitations([]);
    setCustomShifts([]);
    setDeviceModeState(null);
  }, [authLogout]);

  const addInvitation = useCallback(
    async (inv: Omit<Invitation, 'id' | 'invitedAt' | 'status'> & { status?: InvitationStatus }) => {
      const newInv: Invitation = {
        id: `inv_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        contact: inv.contact,
        channel: inv.channel,
        status: inv.status ?? 'sent',
        invitedAt: new Date().toISOString(),
      };
      let nextList: Invitation[] = [];
      setInvitations(prev => {
        nextList = [newInv, ...prev];
        saveState({ invitations: nextList });
        return nextList;
      });
      const t1 = setTimeout(() => {
        inviteTimeoutsRef.current.delete(t1);
        setInvitations(prev => {
          const updated = prev.map(x =>
            x.id === newInv.id && x.status === 'sent'
              ? { ...x, status: 'pending' as InvitationStatus }
              : x
          );
          saveState({ invitations: updated });
          return updated;
        });
      }, 3000);
      inviteTimeoutsRef.current.add(t1);
      const t2 = setTimeout(() => {
        inviteTimeoutsRef.current.delete(t2);
        setInvitations(prev => {
          const updated = prev.map(x =>
            x.id === newInv.id && x.status !== 'joined'
              ? { ...x, status: 'joined' as InvitationStatus, joinedAt: new Date().toISOString() }
              : x
          );
          saveState({ invitations: updated });
          return updated;
        });
      }, 9000);
      inviteTimeoutsRef.current.add(t2);
      return newInv;
    },
    [saveState]
  );

  const updateInvitationStatus = useCallback(async (id: string, status: InvitationStatus) => {
    setInvitations(prev => {
      const updated = prev.map(x =>
        x.id === id
          ? { ...x, status, joinedAt: status === 'joined' ? new Date().toISOString() : x.joinedAt }
          : x
      );
      saveState({ invitations: updated });
      return updated;
    });
  }, [saveState]);

  const addCustomShift = useCallback(async (shift: Omit<CustomShift, 'id' | 'createdAt'>) => {
    let savedShift: ScheduledShiftCreateResponse['shift'] | null = null;
    try {
      const response = await api<ScheduledShiftCreateResponse>('/api/scheduled-shifts', {
        method: 'POST',
        body: JSON.stringify({
          name: shift.name,
          type: shift.type ?? 'custom',
          date: shift.date,
          startTime: shift.startTime,
          endTime: shift.endTime,
          notes: shift.notes,
        }),
      });
      savedShift = response.shift;
    } catch (error) {
      console.error('Failed to save scheduled shift:', error);
      throw error;
    }

    const newShift: CustomShift = {
      ...shift,
      id: savedShift?._id ?? `cshift_${Date.now()}`,
      serverId: savedShift?._id,
      type: savedShift?.type ?? shift.type,
      createdAt: savedShift?.createdAt ?? new Date().toISOString(),
    };
    setCustomShifts(prev => {
      const updated = [newShift, ...prev];
      saveState({ customShifts: updated });
      return updated;
    });
    return newShift;
  }, [saveState]);

  const setDeviceMode = useCallback(async (mode: DeviceMode) => {
    setDeviceModeState(mode);
    await saveState({ deviceMode: mode });
  }, [saveState]);

  const getCurrentAttendanceLocation = useCallback(async (fallback: Location): Promise<Location> => {
    try {
      const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
      if (status !== 'granted') return fallback;
      const position = await ExpoLocation.getCurrentPositionAsync({});
      return {
        ...fallback,
        id: 'current-location',
        name: fallback.name || 'Current Location',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
    } catch (_error) {
      return fallback;
    }
  }, []);

  const checkIn = useCallback(async (location: Location) => {
    setPendingFeedbackMilestone(null);
    setShowSessionSummary(false);
    console.log('[attendance:check-in] request', {
      latitude: location.latitude,
      longitude: location.longitude,
    });
    const checkInResponse = await api<AttendanceCheckInResponse>('/api/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify({
        latitude: location.latitude,
        longitude: location.longitude,
        biometricVerified: true,
      }),
    });
    console.log('[attendance:check-in] response', {
      attendanceId: checkInResponse.attendance._id,
      shiftId: checkInResponse.attendance.shiftId,
    });
    const checkInAt = checkInResponse.attendance.checkInAt ?? new Date().toISOString();
    const shift: Shift = {
      id: checkInResponse.attendance.shiftId ?? checkInResponse.attendance._id,
      serverShiftId: checkInResponse.attendance.shiftId ?? undefined,
      attendanceId: checkInResponse.attendance._id,
      name: 'Check-In',
      startTime: checkInAt,
      endTime: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
      location,
      points: 100,
    };
    setCurrentShift(shift);
    setHomeState('active_shift');

    const newUser = user
      ? {
          ...user,
          checkInCount: user.checkInCount + 1,
          currentStreak: checkInResponse.gamification?.streakDays ?? user.currentStreak,
          longestStreak: Math.max(user.longestStreak, checkInResponse.gamification?.streakDays ?? user.currentStreak),
          lastCheckInDate: new Date(checkInAt).toISOString().slice(0, 10),
          totalPoints: checkInResponse.gamification?.totalPoints ?? user.totalPoints,
          balancePoints: checkInResponse.gamification?.balancePoints ?? user.balancePoints,
          badge: checkInResponse.gamification?.badge ?? user.badge,
          hasCheckedInOnce: true,
        }
      : null;
    if (newUser) {
      userStateRef.current = newUser;
      setUserState(newUser);
    }

    await saveState({ homeState: 'active_shift', currentShift: shift, user: newUser });
    await refreshMilestones();

    const streakKey = checkInResponse.streakAward?.key;
    if (streakKey && !checkInResponse.streakAward?.alreadyCompleted && !seenAhaRef.current.includes(streakKey)) {
      const updatedSeen = [...seenAhaRef.current, streakKey];
      seenAhaRef.current = updatedSeen;
      setSeenAhaMoments(updatedSeen);
      setAhaQueue(q => (q.includes(streakKey) ? q : [...q, streakKey]));
      await saveState({ seenAhaMoments: updatedSeen });
    }
  }, [user, saveState, refreshMilestones]);

  const simulateNextStreakDay = useCallback(async () => {
    if (!user) return;
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const newUser = { ...user, lastCheckInDate: yesterday };
    setUserState(newUser);
    await saveState({ user: newUser });
  }, [user, saveState]);

  const checkOut = useCallback(async () => {
    if (!currentShift) return;
    let checkOutResponse: AttendanceCheckOutResponse | null = null;
    if (currentShift.attendanceId) {
      const checkOutLocation = await getCurrentAttendanceLocation(currentShift.location);
      console.log('[attendance:check-out] request', {
        attendanceId: currentShift.attendanceId,
        latitude: checkOutLocation.latitude,
        longitude: checkOutLocation.longitude,
      });
      checkOutResponse = await api<AttendanceCheckOutResponse>('/api/attendance/check-out', {
        method: 'POST',
        body: JSON.stringify({
          attendanceId: currentShift.attendanceId,
          latitude: checkOutLocation.latitude,
          longitude: checkOutLocation.longitude,
        }),
      });
      console.log('[attendance:check-out] response', {
        attendanceId: checkOutResponse.attendance._id,
        durationMinutes: checkOutResponse.attendance.durationMinutes,
        pointsEarned: checkOutResponse.pointsEarned,
        balancePoints: checkOutResponse.gamification?.balancePoints,
      });
    }
    const checkInTime = new Date(currentShift.startTime);
    const checkOutTime = checkOutResponse?.attendance.checkOutAt
      ? new Date(checkOutResponse.attendance.checkOutAt)
      : new Date();
    const duration = checkOutResponse?.attendance.durationMinutes ??
      Math.floor((checkOutTime.getTime() - checkInTime.getTime()) / 1000 / 60);
    const session: Session = {
      id: `session_${Date.now()}`,
      checkInTime: currentShift.startTime,
      checkOutTime: checkOutTime.toISOString(),
      duration,
      pointsEarned: checkOutResponse?.pointsEarned ?? 0,
      flags: duration < 30 ? ['Early check-out — shift under 30 minutes'] : [],
      shiftName: currentShift.name,
    };
    const newUser = user
      ? {
          ...user,
          totalPoints: checkOutResponse?.gamification?.totalPoints ?? user.totalPoints,
          balancePoints: checkOutResponse?.gamification?.balancePoints ?? user.balancePoints,
          badge: checkOutResponse?.gamification?.badge ?? user.badge,
          currentStreak: checkOutResponse?.gamification?.streakDays ?? user.currentStreak,
          hasCheckedOutOnce: true,
        }
      : null;
    if (newUser) {
      userStateRef.current = newUser;
      setUserState(newUser);
    }
    setLastSession(session);
    setCurrentShift(null);
    setHomeState('after_checkout');
    setShowSessionSummary(true);

    await saveState({ homeState: 'after_checkout', currentShift: null, lastSession: session, user: newUser });
    await refreshMilestones();
  }, [currentShift, user, saveState, refreshMilestones, getCurrentAttendanceLocation]);

  const recordCompletedSession = useCallback(async (session: Session, userPatch?: Partial<AppUser>) => {
    const newUser = user && userPatch ? { ...user, ...userPatch, hasCheckedOutOnce: true } : user;
    if (newUser) {
      userStateRef.current = newUser;
      setUserState(newUser);
    }
    setLastSession(session);
    setCurrentShift(null);
    setHomeState('after_checkout');
    setShowSessionSummary(true);
    await saveState({ homeState: 'after_checkout', currentShift: null, lastSession: session, user: newUser });
    await refreshMilestones();
  }, [user, saveState, refreshMilestones]);

  const dismissSessionSummary = useCallback(() => {
    setShowSessionSummary(false);
  }, []);

  const awardBadge = useCallback(async (id: string, points: number) => {
    if (!user) return;
    if ((user.badges ?? []).includes(id)) return;
    const newBadges = [...(user.badges ?? []), id];
    const newUser = {
      ...user,
      badges: newBadges,
      totalPoints: user.totalPoints + points,
      balancePoints: (user.balancePoints ?? user.totalPoints) + points,
    };
    setUserState(newUser);
    await saveState({ user: newUser });
    if (!seenAhaRef.current.includes(id)) {
      const updatedSeen = [...seenAhaRef.current, id];
      seenAhaRef.current = updatedSeen;
      setSeenAhaMoments(updatedSeen);
      setAhaQueue(q => (q.includes(id) ? q : [...q, id]));
      saveState({ seenAhaMoments: updatedSeen });
    }
  }, [user, saveState]);

  const addBiometric = useCallback(async (type: string) => {
    if (!user) return;
    if (user.biometrics.includes(type)) return;
    const newBiometrics = [...user.biometrics, type];
    const newUser = {
      ...user,
      biometrics: newBiometrics,
      totalPoints: user.totalPoints,
    };
    setUserState(newUser);
    await saveState({ user: newUser });
  }, [user, saveState]);

  const dismissBiometricNudge = useCallback(async () => {
    setBiometricNudgeShown(true);
    await saveState({ biometricNudgeShown: true });
  }, [saveState]);

  const _bumpReminderCount = useCallback(async () => {
    const prev = (completedMilestonesRef.current['__biometric_reminder_count__'] as any) ?? 0;
    const next = (typeof prev === 'number' ? prev : Number(prev) || 0) + 1;
    const updated = { ...completedMilestonesRef.current, __biometric_reminder_count__: next as any };
    completedMilestonesRef.current = updated;
    setCompletedMilestones(updated);
    await saveState({ completedMilestones: updated });
  }, [saveState]);

  const dismissBiometricReminder = useCallback(async () => {
    await _bumpReminderCount();
    const now = new Date().toISOString();
    setLastBiometricReminderAt(now);
    await saveState({ lastBiometricReminderAt: now });
  }, [saveState, _bumpReminderCount]);

  const fingerprintEnrolled = !!user && user.biometrics.includes('fingerprint');
  const enrolledCount = user ? user.biometrics.length : 0;
  const reminderDueByTime =
    !lastBiometricReminderAt || Date.now() - new Date(lastBiometricReminderAt).getTime() >= 24 * 60 * 60 * 1000;
  const reminderCount = (completedMilestones['__biometric_reminder_count__'] as any) ?? 0;
  const MAX_BIOMETRIC_REMINDERS = 4;
  const shouldShowBiometricReminder =
    fingerprintEnrolled && enrolledCount < 3 && reminderDueByTime && reminderCount < MAX_BIOMETRIC_REMINDERS;

  const updateOfficeName = useCallback(async (name: string) => {
    if (!company) return;
    const updated = { ...company, officeName: name };
    setCompanyState(updated);
    await saveState({ company: updated });
  }, [company, saveState]);

  const setUser = useCallback((u: AppUser) => {
    userStateRef.current = u;
    setUserState(u);
  }, []);
  const setCompany = useCallback((c: Company) => {
    setCompanyState(c);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        company,
        homeState,
        currentShift,
        lastSession,
        nextShift,
        showSessionSummary,
        biometricNudgeShown,
        lastBiometricReminderAt,
        shouldShowBiometricReminder,
        completedMilestones,
        milestones,
        pendingFeedbackMilestone,
        pendingAhaMilestone: ahaQueue[0] ?? null,
        seenAhaMoments,
        invitations,
        customShifts,
        deviceMode,
        isLoggedIn,
        hasCompletedOnboarding,
        hasViewedJourneyOverview,
        isLoading,
        checkIn,
        checkOut,
        recordCompletedSession,
        dismissSessionSummary,
        addBiometric,
        dismissBiometricNudge,
        dismissBiometricReminder,
        awardBadge,
        simulateNextStreakDay,
        completeMilestone,
        refreshCompany,
        refreshMilestones,
        refreshActiveShift,
        dismissFeedback,
        dismissAhaMoment,
        setUser,
        setCompany,
        updateOfficeName,
        completeOnboarding,
        setHasViewedJourneyOverview,
        resetFlow,
        addInvitation,
        updateInvitationStatus,
        addCustomShift,
        setDeviceMode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
