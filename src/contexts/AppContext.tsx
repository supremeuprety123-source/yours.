import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { db } from '../lib/db';
import { pullFromCloud, setSyncCallback, fullSync } from '../lib/sync';
import { ensureFoundationExamsJan2027 } from '../lib/examSeed';
import type { Profile } from '../lib/types';

export type PageName = 'home' | 'study' | 'practice' | 'pyq' | 'planner' | 'finance' | 'diary' | 'settings';
export type AppTheme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'yours_theme_preference';

function getInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  let initial: AppTheme = 'dark';
  try {
    initial = window.localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    initial = 'dark';
  }
  // Set the theme before the first React paint so headings and controls never flash
  // in the opposite colour scheme when a saved light theme is being restored.
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = initial;
    document.documentElement.style.colorScheme = initial;
  }
  return initial;
}

const DEVICE_TRUST_KEY = 'yours_device_trusted_profile';

function isDeviceTrusted(profileId: string): boolean {
  try {
    return localStorage.getItem(DEVICE_TRUST_KEY) === profileId;
  } catch {
    return false;
  }
}

function markDeviceTrusted(profileId: string) {
  try {
    localStorage.setItem(DEVICE_TRUST_KEY, profileId);
  } catch {
    /* ignore */
  }
}

/** New device (or cleared storage) must enter PIN if one is stored — even when pin_enabled is off */
function shouldLockOnBoot(profile: Profile, isFirstPaint: boolean): boolean {
  if (!isFirstPaint) return false; // never re-lock mid-session via refreshProfile
  const hasPin = typeof profile.pin === 'string' && profile.pin.length === 4;
  if (!hasPin) return false;

  // Known device: respect settings toggle
  if (isDeviceTrusted(profile.id)) {
    return !!profile.pin_enabled;
  }

  // New / untrusted device: always require PIN when one exists
  return true;
}

interface AppContextType {
  profile: Profile | null;
  loading: boolean;
  locked: boolean;
  needsSetup: boolean;
  online: boolean;
  syncStatus: string;
  activePage: PageName;
  refreshKey: number;
  setActivePage: (p: PageName) => void;
  goBackPage: () => void;
  registerBackHandler: (handler: (() => boolean) | null) => void;
  setLocked: (v: boolean) => void;
  unlockAndSync: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshAll: () => void;
  completeSetup: (profile: Profile) => void;
  forceSync: () => Promise<void>;
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [syncStatus, setSyncStatus] = useState('idle');
  const [activePage, setActivePageState] = useState<PageName>('home');
  const backHandler = useRef<(() => boolean) | null>(null);
  const pageHistory = useRef<PageName[]>([]);
  const setActivePage = useCallback((next: PageName) => {
    setActivePageState(current => {
      if (current !== next) pageHistory.current.push(current);
      return next;
    });
  }, []);
  const goBackPage = useCallback(() => {
    setActivePageState(current => {
      let previous = pageHistory.current.pop();
      while (previous === current && pageHistory.current.length) previous = pageHistory.current.pop();
      return previous || (current !== 'home' ? 'home' : current);
    });
  }, []);
  const registerBackHandler = useCallback((handler: (() => boolean) | null) => { backHandler.current = handler; }, []);

  useEffect(() => {
    const pushGuard = () => window.history.pushState({ yoursBackGuard: true }, '');
    pushGuard();
    const onPopState = () => {
      if (backHandler.current?.()) { pushGuard(); return; }
      goBackPage();
      pushGuard();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [activePage, goBackPage]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [theme, setTheme] = useState<AppTheme>(getInitialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#EDF6FF' : '#080B12');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // The preference still applies for this session when storage is unavailable.
    }
  }, [theme]);

  const hasInitialized = useRef(false);
  const bootLockApplied = useRef(false);

  const applyProfileState = useCallback((profiles: Profile[], opts?: { fromBoot?: boolean }) => {
    if (profiles.length > 0) {
      const sorted = [...profiles].sort((a, b) =>
        String(b.updated_at || '').localeCompare(String(a.updated_at || ''))
      );
      const p = sorted[0];
      setProfile(p);
      setNeedsSetup(false);

      // Lock decision only on first successful profile load this session
      if (!bootLockApplied.current) {
        setLocked(shouldLockOnBoot(p, true));
        bootLockApplied.current = true;
      }
    } else {
      setProfile(null);
      setNeedsSetup(true);
      setLocked(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const profiles = await db.profile.toArray();
    applyProfileState(profiles);
  }, [applyProfileState]);

  const refreshAll = useCallback(() => {
    setRefreshKey(k => k + 1);
    refreshProfile();
  }, [refreshProfile]);

  const completeSetup = useCallback((p: Profile) => {
    setProfile(p);
    setNeedsSetup(false);
    // First-time setup on this device — trust after setup; lock only if they enabled PIN
    markDeviceTrusted(p.id);
    bootLockApplied.current = true;
    setLocked(!!p.pin_enabled && typeof p.pin === 'string' && p.pin.length === 4);
  }, []);

  /** Successful PIN unlock — trust this device, unlock, then full sync everything */
  const unlockAndSync = useCallback(async () => {
    setLocked(false);
    const profiles = await db.profile.toArray();
    if (profiles[0]?.id) {
      markDeviceTrusted(profiles[0].id);
    }
    if (navigator.onLine) {
      try {
        // Pull all tables (routines, diary, exams, mocks, day_logs, …) then push pending
        await fullSync();
        await refreshProfile();
        setRefreshKey(k => k + 1);
      } catch (e) {
        console.error('[app] unlock sync failed:', e);
      }
    }
  }, [refreshProfile]);

  const forceSync = useCallback(async () => {
    if (!navigator.onLine) return;
    await fullSync();
    await refreshProfile();
    setRefreshKey(k => k + 1);
  }, [refreshProfile]);

  useEffect(() => {
    setSyncCallback(setSyncStatus);

    (async () => {
      try {
        // 1) Local profile first
        let profiles = await db.profile.toArray();

        // 2) New device: empty local DB → pull cloud BEFORE deciding setup
        if (profiles.length === 0 && navigator.onLine) {
          onSyncStatusChangeSafe('syncing');
          try {
            await pullFromCloud();
            profiles = await db.profile.toArray();
          } catch (e) {
            console.error('[app] restore-from-cloud failed:', e);
          }
        }

        // 3) Apply profile / setup / lock
        applyProfileState(profiles, { fromBoot: true });
        hasInitialized.current = true;
        setLoading(false);

        // 3b) Official CA Foundation Jan 2027 exam dates (idempotent, syncs to Supabase)
        if (profiles.length > 0) {
          await ensureFoundationExamsJan2027();
        }

        // 4) Background full sync — pull all tables then push any pending local rows
        if (navigator.onLine && profiles.length > 0) {
          try {
            await fullSync();
            const again = await db.profile.toArray();
            applyProfileState(again);
            setRefreshKey(k => k + 1);
          } catch (e) {
            console.error('[app] background full sync failed:', e);
          }
        }
      } catch (e) {
        console.error('[app] boot failed:', e);
        hasInitialized.current = true;
        setLoading(false);
        setNeedsSetup(true);
        setLocked(false);
      }
    })();

    const onOnline = () => {
      setOnline(true);
      fullSync().then(async () => {
        const profiles = await db.profile.toArray();
        applyProfileState(profiles);
        setRefreshKey(k => k + 1);
      });
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fullSync().then(async () => {
          const profiles = await db.profile.toArray();
          applyProfileState(profiles);
          setRefreshKey(k => k + 1);
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [applyProfileState]);

  return (
    <AppContext.Provider value={{
      profile, loading, locked, needsSetup, online, syncStatus,
      activePage, refreshKey, setActivePage, goBackPage, registerBackHandler, setLocked, unlockAndSync,
      refreshProfile, refreshAll, completeSetup, forceSync, theme, setTheme,
    }}>
      {children}
    </AppContext.Provider>
  );
}

function onSyncStatusChangeSafe(_s: string) {
  /* status is set via setSyncCallback once provider mounts */
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
