import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

type UsageRow = {
  id: string;
  profile_id: string;
  date: string;
  device_id: string;
  active_seconds: number;
  open_count: number;
  first_open_at: string;
  last_active_at: string;
};

type UsageState = UsageRow & {
  lastActivityMs: number;
  lastTickMs: number;
  active: boolean;
};

const IDLE_LIMIT_MS = 15_000;
const SAVE_EVERY_MS = 10_000;
const DEVICE_KEY = 'yours_app_usage_device_v1';
const LEGACY_SECONDS_KEY = 'yours_app_active_seconds_v1';

function localDateKey(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function getOrCreateId(storage: Storage, key: string): string {
  let value = storage.getItem(key);
  if (!value) {
    value = crypto.randomUUID();
    storage.setItem(key, value);
  }
  return value;
}

function localKey(id: string): string {
  return `yours_app_usage_daily_v1_${id}`;
}

function readLocal(id: string, profileId: string): UsageRow | null {
  try {
    const raw = localStorage.getItem(localKey(id));
    if (!raw) return null;
    const value = JSON.parse(raw) as UsageRow;
    if (value.id !== id || value.profile_id !== profileId || !Number.isFinite(value.active_seconds)) return null;
    return value;
  } catch {
    return null;
  }
}

/**
 * Counts foreground app use only while the page is visible and there has been
 * user activity in the last 15 seconds. Daily rows are upserted by a stable
 * per-tab/device/date key, so reopening the app resumes that day's total.
 */
export function useAppUsage(profileId?: string): number {
  const [todaySeconds, setTodaySeconds] = useState(0);
  const stateRef = useRef<UsageState | null>(null);
  const lastSavedAtRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!profileId) return;

    let disposed = false;
    let intervalId = 0;
    const activityEvents: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'click'];

    const persist = (forceCloud = false) => {
      const state = stateRef.current;
      if (!state) return;
      const row: UsageRow = {
        id: state.id,
        profile_id: state.profile_id,
        date: state.date,
        device_id: state.device_id,
        active_seconds: Math.max(0, Math.floor(state.active_seconds)),
        open_count: Math.max(1, Math.floor(state.open_count)),
        first_open_at: state.first_open_at,
        last_active_at: state.last_active_at,
      };
      try { localStorage.setItem(localKey(row.id), JSON.stringify(row)); } catch { /* storage may be unavailable */ }
      const now = Date.now();
      if (!forceCloud && now - lastSavedAtRef.current < SAVE_EVERY_MS) return;
      lastSavedAtRef.current = now;
      if (!navigator.onLine) return;
      saveQueueRef.current = saveQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          const { error } = await supabase.from('app_usage').upsert(row, { onConflict: 'id' });
          if (error) throw error;
        })
        .catch(error => console.warn('[app-usage] cloud save failed; local copy retained', error));
    };

    const flushActiveTime = (now: number) => {
      const state = stateRef.current;
      if (!state || !state.active) return;
      const cutoff = Math.min(now, state.lastActivityMs + IDLE_LIMIT_MS);
      const delta = Math.max(0, Math.floor((cutoff - state.lastTickMs) / 1000));
      if (delta > 0) {
        state.active_seconds += delta;
        state.lastTickMs += delta * 1000;
        setTodaySeconds(state.active_seconds);
      }
      if (now >= state.lastActivityMs + IDLE_LIMIT_MS) state.active = false;
    };

    const rolloverIfNeeded = (now: number) => {
      const state = stateRef.current;
      if (!state) return;
      const nextDate = localDateKey(new Date(now));
      if (nextDate === state.date) return;

      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);
      const midnightMs = midnight.getTime();
      flushActiveTime(midnightMs);
      persist(true);

      const tabId = getOrCreateId(sessionStorage, 'yours_app_usage_tab_v1');
      const deviceId = getOrCreateId(localStorage, DEVICE_KEY);
      const id = `${state.profile_id}_${deviceId}_${tabId}_${nextDate}`;
      const midnightIso = midnight.toISOString();
      const stillActive = state.active && document.visibilityState === 'visible' && now < state.lastActivityMs + IDLE_LIMIT_MS;
      stateRef.current = {
        id,
        profile_id: state.profile_id,
        date: nextDate,
        device_id: `${deviceId}:${tabId}`,
        active_seconds: 0,
        open_count: 1,
        first_open_at: midnightIso,
        last_active_at: state.last_active_at,
        lastActivityMs: state.lastActivityMs,
        lastTickMs: midnightMs,
        active: stillActive,
      };
      setTodaySeconds(0);
      if (stillActive) flushActiveTime(now);
      persist(true);
    };

    const onActivity = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      rolloverIfNeeded(now);
      const state = stateRef.current;
      if (!state) return;
      if (!state.active) state.lastTickMs = now;
      state.active = true;
      state.lastActivityMs = now;
      state.last_active_at = new Date(now).toISOString();
    };

    const onHidden = () => {
      const now = Date.now();
      flushActiveTime(now);
      const state = stateRef.current;
      if (state) {
        state.active = false;
        state.lastTickMs = now;
      }
      persist(true);
    };

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      onActivity();
      persist(true);
    };

    const tick = () => {
      const now = Date.now();
      rolloverIfNeeded(now);
      flushActiveTime(now);
      const state = stateRef.current;
      if (state && now >= state.lastActivityMs + IDLE_LIMIT_MS && state.active) {
        state.active = false;
        persist(true);
      } else {
        persist(false);
      }
    };

    const initialise = async () => {
      const now = Date.now();
      const date = localDateKey(new Date(now));
      const deviceId = getOrCreateId(localStorage, DEVICE_KEY);
      const tabId = getOrCreateId(sessionStorage, 'yours_app_usage_tab_v1');
      const id = `${profileId}_${deviceId}_${tabId}_${date}`;
      let saved = readLocal(id, profileId);

      if (navigator.onLine) {
        try {
          const { data, error } = await supabase.from('app_usage')
            .select('id,profile_id,date,device_id,active_seconds,open_count,first_open_at,last_active_at')
            .eq('id', id)
            .eq('profile_id', profileId)
            .maybeSingle();
          if (!error && data) {
            const remote = data as UsageRow;
            if (!saved || remote.active_seconds > saved.active_seconds) saved = remote;
            else saved = { ...saved, open_count: Math.max(saved.open_count, remote.open_count) };
          }
        } catch (error) {
          console.warn('[app-usage] restore failed; using local copy', error);
        }
      }

      if (disposed) return;
      const sessionKey = `yours_app_usage_opened_${profileId}_${date}`;
      let countedOpen = false;
      try { countedOpen = sessionStorage.getItem(sessionKey) === '1'; } catch { /* ignore */ }
      try { sessionStorage.setItem(sessionKey, '1'); } catch { /* ignore */ }
      const iso = new Date(now).toISOString();
      stateRef.current = {
        id, profile_id: profileId, date, device_id: `${deviceId}:${tabId}`,
        active_seconds: saved?.active_seconds || 0,
        open_count: Math.max(0, saved?.open_count || 0) + (countedOpen ? 0 : 1),
        first_open_at: saved?.first_open_at || iso,
        last_active_at: iso,
        lastActivityMs: now, lastTickMs: now, active: document.visibilityState === 'visible',
      };
      setTodaySeconds(stateRef.current.active_seconds);
      persist(true);
      intervalId = window.setInterval(tick, 1000);
    };

    activityEvents.forEach(event => window.addEventListener(event, onActivity, { passive: true }));
    const visibilityHandler = () => {
      if (document.visibilityState === 'hidden') onHidden();
      else onVisible();
    };
    document.addEventListener('visibilitychange', visibilityHandler);
    window.addEventListener('pagehide', onHidden);
    void initialise();

    return () => {
      disposed = true;
      if (intervalId) window.clearInterval(intervalId);
      activityEvents.forEach(event => window.removeEventListener(event, onActivity));
      document.removeEventListener('visibilitychange', visibilityHandler);
      window.removeEventListener('pagehide', onHidden);
      onHidden();
      persist(true);
    };
  }, [profileId]);

  return todaySeconds;
}

/** Kept only as a read-only compatibility value for older builds; never overwritten. */
export function getLegacyAppSeconds(): number {
  try { return Math.max(0, Number(localStorage.getItem(LEGACY_SECONDS_KEY) || 0)); }
  catch { return 0; }
}

export function getAppUsageDeviceId(): string {
  try { return localStorage.getItem(DEVICE_KEY) || ''; }
  catch { return ''; }
}
