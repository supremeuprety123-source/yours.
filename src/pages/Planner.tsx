import { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../contexts/AppContext';
import { getAll, addRecord, updateRecord, removeRecord } from '../lib/store';
import type { Routine, FocusSession, DiaryEntry, Chapter, DayLog, Paper } from '../lib/types';
import {
  DAILY_FIXED_SLOTS,
  DAILY_ROUTINE_TAG,
  DAILY_ROUTINE_MIGRATION_KEY,
  GYM_WEEKLY_PLAN,
  GYM_PLAN_TAG,
} from '../lib/revisionPlan';
import { todayISO, formatTime, formatDate, addDays, toLocalISO, routinesOnDate } from '../lib/utils';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { Plus, Edit2, Trash2, Play, Pause, Square, Timer, Clock, Flame, TrendingUp, Calendar, Check, ChevronLeft, ChevronRight, Target, Milestone, CalendarX, XCircle, Maximize2, X } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';

type ViewMode = 'day' | 'week' | 'month' | 'life';
type TimerMode = 'stopwatch' | 'countdown' | 'pomodoro';

const CATEGORY_COLORS: Record<string, string> = {
  Study: '#A8DFFF',
  Coaching: '#A8DFFF',
  College: '#3B82F6',
  Health: '#7DDFC3',
  Exercise: '#7DDFC3',
  Work: '#3B82F6',
  Personal: '#8B5CF6',
  Travel: '#F59E0B',
  Sleep: '#6366F1',
  Meals: '#EC4899',
  Break: '#FF8A9A',
  Other: '#8B9BB8',
};

export default function Planner() {
  const { profile, refreshKey, refreshAll, registerBackHandler, activePage } = useApp();
  const [view, setView] = useState<ViewMode>('day');
  const viewHistory = useRef<ViewMode[]>([]);
  const changeView = (next: ViewMode) => setView(current => { if (current !== next) viewHistory.current.push(current); return next; });
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [diary, setDiary] = useState<DiaryEntry[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [dayLogs, setDayLogs] = useState<DayLog[]>([]);
  const [logModal, setLogModal] = useState(false);
  const [editingLog, setEditingLog] = useState<DayLog | null>(null);
  const [loggingRoutine, setLoggingRoutine] = useState<Routine | null>(null);
  const [deleteLog, setDeleteLog] = useState<DayLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [routineModal, setRoutineModal] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Routine | null>(null);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [milestoneModal, setMilestoneModal] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Routine | null>(null);
  // Android-back (main): close Planner dialogs first, then go back a view. (Moved below state declarations — was TDZ build error.)
  useEffect(() => {
    if (activePage !== 'planner') return;
    registerBackHandler(() => {
      if (logModal || routineModal || milestoneModal || deleteLog || deleteTarget) {
        setLogModal(false); setEditingLog(null); setLoggingRoutine(null); setRoutineModal(false); setMilestoneModal(false); setDeleteLog(null); setDeleteTarget(null); return true;
      }
      const previous = viewHistory.current.pop();
      if (previous) { setView(previous); return true; }
      return false;
    });
    return () => registerBackHandler(null);
  }, [activePage, view, logModal, routineModal, milestoneModal, deleteLog, deleteTarget, registerBackHandler]);

  const loadData = async () => {
    const [r, s, d, c, p, logs] = await Promise.all([
      getAll<Routine>('routines'),
      getAll<FocusSession>('focus_sessions'),
      getAll<DiaryEntry>('diary_entries'),
      getAll<Chapter>('chapters'),
      getAll<Paper>('papers'),
      getAll<DayLog>('day_logs'),
    ]);
    setRoutines(r); setSessions(s); setDiary(d); setChapters(c); setPapers(p); setDayLogs(logs);
    setLoading(false);
  };

  /**
   * Safe, non-destructive schedule bootstrap (cross-device friendly):
   * - Never wipe data that already exists (from this device or cloud pull)
   * - Only install missing daily timetable / gym split
   * - Remove legacy CA chapter-plan rows if still present
   */
  const applyDailyRoutineMigration = async (): Promise<boolean> => {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem(DAILY_ROUTINE_MIGRATION_KEY) === '1') {
        return false;
      }
    } catch {
      /* ignore */
    }

    let changed = false;
    const existing = await getAll<Routine>('routines');

    // Drop old CA Foundation *chapter plan* only (not the daily timetable)
    for (const r of existing.filter(x => x.plan_tag === 'ca-foundation-2026')) {
      await removeRecord('routines', r.id);
      changed = true;
    }

    const afterWipe = await getAll<Routine>('routines');
    const hasDaily = afterWipe.some(r => r.plan_tag === DAILY_ROUTINE_TAG);
    const hasGym = afterWipe.some(r => r.plan_tag === GYM_PLAN_TAG);

    // Already fully set up (local or restored from another device)
    if (hasDaily && hasGym) {
      try {
        localStorage.setItem(DAILY_ROUTINE_MIGRATION_KEY, '1');
      } catch {
        /* ignore */
      }
      return changed;
    }

    if (!hasDaily) {
      for (const slot of DAILY_FIXED_SLOTS) {
        await addRecord('routines', {
          title: slot.title,
          category: slot.category,
          start_time: slot.start_time,
          end_time: slot.end_time,
          linked_subject: '',
          repeat_type: 'daily',
          repeat_days: slot.repeat_days ?? [0, 1, 2, 3, 4, 5, 6],
          repeat_exceptions: [],
          repeat_until: null,
          completed_dates: [],
          date: null,
          notes: slot.notes || '',
          plan_tag: DAILY_ROUTINE_TAG,
          created_at: new Date().toISOString(),
        });
      }
      changed = true;
    }

    if (!hasGym) {
      for (const g of GYM_WEEKLY_PLAN) {
        await addRecord('routines', {
          title: g.title,
          category: 'Exercise',
          start_time: '05:20',
          end_time: '06:15',
          linked_subject: g.focus,
          repeat_type: 'weekly',
          repeat_days: [g.day],
          repeat_exceptions: [],
          repeat_until: null,
          completed_dates: [],
          date: null,
          notes: g.notes,
          plan_tag: GYM_PLAN_TAG,
          created_at: new Date().toISOString(),
        });
      }
      changed = true;
    }

    try {
      localStorage.setItem(DAILY_ROUTINE_MIGRATION_KEY, '1');
    } catch {
      /* ignore */
    }
    return changed;
  };

  // Run migration once on mount, then load
  useEffect(() => {
    (async () => {
      const changed = await applyDailyRoutineMigration();
      await loadData();
      if (changed) refreshAll();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  if (loading) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#A8DFFF] border-t-transparent" /></div>;
  }

  const getRoutinesForDate = (date: string) => routinesOnDate(routines, date);

  const todayRoutines = getRoutinesForDate(selectedDate);
  const todayDone = todayRoutines.filter(r => r.completed_dates?.includes(selectedDate));

  const todaySessions = sessions.filter(s => (s.date || s.completed_at.slice(0, 10)) === selectedDate && !!s.activity_type);
  const todayFocusSeconds = todaySessions.reduce((sum, sess) => sum + (sess.duration_sec ?? sess.duration * 60), 0);
  const todayFocusMin = Math.round(todayFocusSeconds / 60);
  const focusTarget = profile?.focus_target || 120;

  const todayLogs = dayLogs
    .filter(l => l.date === selectedDate)
    .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
  const totalLoggedMin = todayLogs.reduce((s, l) => s + (l.duration_min || 0), 0);
  const PRODUCTIVE_CATS = new Set(['Study', 'Coaching', 'Work', 'College']);
  const productiveLoggedMin = todayLogs
    .filter(l => PRODUCTIVE_CATS.has(l.category))
    .reduce((s, l) => s + (l.duration_min || 0), 0);
  const studyLoggedMin = todayLogs
    .filter(l => l.category === 'Study')
    .reduce((s, l) => s + (l.duration_min || 0), 0);

  // Planned study minutes from routines (Study category) for selected day
  const plannedStudyMin = todayRoutines
    .filter(r => r.category === 'Study')
    .reduce((s, r) => {
      const [sh, sm] = (r.start_time || '0:0').split(':').map(Number);
      const [eh, em] = (r.end_time || '0:0').split(':').map(Number);
      let m = eh * 60 + em - (sh * 60 + sm);
      if (m < 0) m += 24 * 60;
      return s + Math.max(0, m);
    }, 0);

  // Real productivity (transparent weights)
  // 35% routine checkoffs · 40% productive logged time vs target · 25% focus timer vs target
  const routineScore = todayRoutines.length > 0 ? (todayDone.length / todayRoutines.length) * 35 : 0;
  const productiveScore = Math.min(productiveLoggedMin / focusTarget, 1) * 40;
  const focusScore = Math.min(todayFocusMin / focusTarget, 1) * 25;
  const productivityScore = Math.round(routineScore + productiveScore + focusScore);

  const weekData = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateStr = toLocalISO(d);
    const dayRoutines = getRoutinesForDate(dateStr);
    const dayDone = dayRoutines.filter(r => r.completed_dates?.includes(dateStr));
    const daySessions = sessions.filter(s => (s.date || s.completed_at.slice(0, 10)) === dateStr && !!s.activity_type);
    const dayFocus = Math.round(daySessions.reduce((sum, sess) => sum + (sess.duration_sec ?? sess.duration * 60), 0) / 60);
    const dayProdLog = dayLogs.filter(l => l.date === dateStr && PRODUCTIVE_CATS.has(l.category)).reduce((s, l) => s + (l.duration_min || 0), 0);
    const rScore = dayRoutines.length > 0 ? (dayDone.length / dayRoutines.length) * 35 : 0;
    const pScore = Math.min(dayProdLog / focusTarget, 1) * 40;
    const fScore = Math.min(dayFocus / focusTarget, 1) * 25;
    return { day: d.toLocaleDateString('en-US', { weekday: 'short' }), score: Math.round(rScore + pScore + fScore) };
  });

  const monthData = Array.from({ length: 30 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (29 - i));
    const dateStr = toLocalISO(d);
    const dayRoutines = getRoutinesForDate(dateStr);
    const dayDone = dayRoutines.filter(r => r.completed_dates?.includes(dateStr));
    const daySessions = sessions.filter(s => (s.date || s.completed_at.slice(0, 10)) === dateStr);
    const dayFocus = Math.round(daySessions.reduce((sum, sess) => sum + (sess.duration_sec ?? sess.duration * 60), 0) / 60);
    const dayProdLog = dayLogs.filter(l => l.date === dateStr && PRODUCTIVE_CATS.has(l.category)).reduce((s, l) => s + (l.duration_min || 0), 0);
    const rScore = dayRoutines.length > 0 ? (dayDone.length / dayRoutines.length) * 35 : 0;
    const pScore = Math.min(dayProdLog / focusTarget, 1) * 40;
    const fScore = Math.min(dayFocus / focusTarget, 1) * 25;
    return { day: `${d.getDate()}`, score: Math.round(rScore + pScore + fScore) };
  });

  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = toLocalISO(d);
    const dayRoutines = getRoutinesForDate(dateStr);
    const dayDone = dayRoutines.filter(r => r.completed_dates?.includes(dateStr));
    const daySessions = sessions.filter(s => (s.date || s.completed_at.slice(0, 10)) === dateStr && !!s.activity_type);
    const dayHasLog = dayLogs.some(l => l.date === dateStr);
    if (dayDone.length > 0 || daySessions.length > 0 || dayHasLog) {
      streak++;
    } else if (i > 0) break;
  }

  const toggleRoutineDone = async (r: Routine) => {
    const dates = r.completed_dates || [];
    const newDates = dates.includes(selectedDate)
      ? dates.filter(d => d !== selectedDate)
      : [...dates, selectedDate];
    await updateRecord('routines', r.id, { completed_dates: newDates });
    loadData();
    refreshAll();
  };

  const handleDelete = async (mode: 'all' | 'today' | 'upcoming') => {
    if (!deleteTarget) return;

    if (mode === 'today') {
      // Skip this date only
      const exceptions = deleteTarget.repeat_exceptions || [];
      if (!exceptions.includes(selectedDate)) {
        await updateRecord('routines', deleteTarget.id, { repeat_exceptions: [...exceptions, selectedDate] });
      }
    } else if (mode === 'upcoming') {
      // Keep past; stop from selectedDate forward
      if (deleteTarget.repeat_type === 'custom' || deleteTarget.repeat_type === 'life') {
        // One-off: if it's on/after selected day, remove entirely
        if (!deleteTarget.date || deleteTarget.date >= selectedDate) {
          await removeRecord('routines', deleteTarget.id);
        }
      } else {
        // Repeating: last active day is the day before selectedDate
        const lastDay = addDays(selectedDate, -1);
        await updateRecord('routines', deleteTarget.id, { repeat_until: lastDay });
      }
    } else {
      // Delete all
      await removeRecord('routines', deleteTarget.id);
    }

    setDeleteTarget(null);
    loadData();
    refreshAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="y-page-title">Planner</h1>
          <p className="text-sm text-[#8B9BB8] mt-1">
            Productivity: <span className="text-[#A8DFFF] font-semibold">{productivityScore}/100</span>
            {' · '}Logged: <span className="text-[#E6EEF8] font-semibold">{formatTime(totalLoggedMin)}</span>
            {' · '}Study: <span className="text-[#7DDFC3] font-semibold">{formatTime(studyLoggedMin)}</span>
            {' · '}Streak: <span className="text-[#FF8A9A] font-semibold">{streak}d</span>
            {streak >= 7 && <Flame size={14} className="inline text-[#FF8A9A] ml-1" />}
          </p>
        </div>
        <button onClick={() => { setEditingRoutine(null); setRoutineModal(true); }} className="y-btn y-btn-primary flex items-center gap-2">
          <Plus size={18} /> Add Routine
        </button>
      </div>

      <div className="y-tabs-scroll rounded-xl border border-[rgba(210,230,255,0.07)] bg-[#10182A]/90 p-1">
        {(['day','week','month','life'] as ViewMode[]).map(v => (
          <button key={v} onClick={() => changeView(v)} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium capitalize transition-colors ${view === v ? 'bg-[#A8DFFF] text-black' : 'text-[#9AADC8] hover:text-[#F7FBFF]'}`}>{v}</button>
        ))}
      </div>

      {/* Day View */}
      {view === 'day' && (
        <div className="y-panel p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <button onClick={() => setSelectedDate(addDays(selectedDate, -1))} className="rounded-lg border border-[rgba(210,230,255,0.1)] p-1.5 text-[#9AADC8] hover:text-[#F7FBFF]"><ChevronLeft size={16} /></button>
              <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="rounded-lg border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-1.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF]" />
              <button onClick={() => setSelectedDate(addDays(selectedDate, 1))} className="rounded-lg border border-[rgba(210,230,255,0.1)] p-1.5 text-[#9AADC8] hover:text-[#F7FBFF]"><ChevronRight size={16} /></button>
              <button onClick={() => setSelectedDate(todayISO())} className="rounded-lg border border-[rgba(210,230,255,0.1)] px-2.5 py-1.5 text-xs text-[#9AADC8] hover:text-[#F7FBFF]">Today</button>
            </div>
            <span className="text-xs text-[#8B9BB8]">{todayRoutines.length} routines · {todayDone.length} done</span>
          </div>
          {todayRoutines.length === 0 ? (
            <EmptyState icon={<Calendar size={36} />} message="No routines for this day. Tap 'Add Routine' to create one." />
          ) : (
            <div className="space-y-1.5">
              {todayRoutines.map(r => {
                const done = r.completed_dates?.includes(selectedDate);
                const color = CATEGORY_COLORS[r.category] || '#8B9BB8';
                return (
                  <div key={r.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-all ${done ? 'border-[#7DDFC3]/30 bg-[#7DDFC3]/5' : 'border-[rgba(210,230,255,0.07)] bg-black/20'}`}>
                    <button onClick={() => toggleRoutineDone(r)} title={done ? 'Mark not done' : 'Mark completed'} className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all ${done ? 'border-[#7DDFC3] bg-[#7DDFC3]' : 'border-[#31445F]'}`}>
                      {done && <Check size={14} className="text-black" />}
                    </button>
                    <div className="w-1 h-8 rounded-full" style={{ background: color }} />
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium ${done ? 'text-[#8B9BB8] line-through' : 'text-[#F7FBFF]'}`}>{r.title}</div>
                      <div className="text-xs text-[#8B9BB8]">{r.start_time}–{r.end_time}{r.linked_subject && ` · ${r.linked_subject}`}</div>
                    </div>
                    <span className="rounded-md px-2 py-0.5 text-[10px] font-medium" style={{ background: `${color}20`, color }}>{r.category}</span>
                    <button onClick={() => { const linked = todayLogs.find(l => l.routine_id === r.id); setEditingLog(linked || null); setLoggingRoutine(r); setLogModal(true); }} className="rounded-lg border border-[#A8DFFF]/20 px-2 py-1 text-[10px] font-medium text-[#A8DFFF] hover:bg-[#A8DFFF]/10">{todayLogs.some(l => l.routine_id === r.id) ? 'Edit actual' : 'Log actual'}</button>
                    <button onClick={() => { setEditingRoutine(r); setRoutineModal(true); }} className="text-[#8B9BB8] hover:text-[#E6EEF8]"><Edit2 size={14} /></button>
                    <button onClick={() => setDeleteTarget(r)} className="text-[#8B9BB8] hover:text-[#FF8A9A]"><Trash2 size={14} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Actual time log — real day, not just the plan */}
      {view === 'day' && (
        <div className="y-panel p-4 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-[#A8DFFF]" />
                <h3 className="text-sm font-semibold text-[#F7FBFF]">Actual day log</h3>
              </div>
              <p className="text-xs text-[#8B9BB8] mt-1">
                What really happened — wake up, college, study blocks, etc. Separate from planned routines.
              </p>
            </div>
            <button
              onClick={() => { setEditingLog(null); setLoggingRoutine(null); setLogModal(true); }}
              className="flex items-center gap-1 text-xs font-medium text-[#A8DFFF] hover:underline"
            >
              <Plus size={14} /> Log time
            </button>
          </div>

          {/* Real stats for this date */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-black/25 px-3 py-2.5">
              <div className="text-[10px] text-[#8B9BB8]">Total logged</div>
              <div className="text-lg font-bold text-[#F4F8FF]">{formatTime(totalLoggedMin)}</div>
            </div>
            <div className="rounded-xl bg-black/25 px-3 py-2.5">
              <div className="text-[10px] text-[#8B9BB8]">Study time logged</div>
              <div className="text-lg font-bold text-[#7DDFC3]">{formatTime(studyLoggedMin)}</div>
            </div>
            <div className="rounded-xl bg-black/25 px-3 py-2.5">
              <div className="text-[10px] text-[#8B9BB8]">Focus timer</div>
              <div className="text-lg font-bold text-[#A8DFFF]">{formatTime(todayFocusMin)}</div>
            </div>
            <div className="rounded-xl bg-black/25 px-3 py-2.5">
              <div className="text-[10px] text-[#8B9BB8]">Routines done</div>
              <div className="text-lg font-bold text-[#E6EEF8]">{todayDone.length}/{todayRoutines.length}</div>
            </div>
          </div>

          {plannedStudyMin > 0 && (
            <div className="rounded-xl border border-[rgba(210,230,255,0.06)] bg-black/20 px-3 py-2 text-xs text-[#8B9BB8]">
              Planned study blocks: <span className="text-[#E6EEF8]">{formatTime(plannedStudyMin)}</span>
              {' · '}Manually logged study time:{' '}
              <span className="text-[#7DDFC3]">{formatTime(studyLoggedMin)}</span>
              {plannedStudyMin > 0 && (
                <span className="ml-1">
                  ({Math.round((studyLoggedMin / plannedStudyMin) * 100)}% of planned study time logged)
                </span>
              )}
            </div>
          )}

          {todayLogs.length === 0 ? (
            <p className="text-sm text-[#6E82A4] py-2">
              No real-time entries yet. Add what you actually did today — even if you skipped the planned routine.
            </p>
          ) : (
            <div className="space-y-1.5">
              {todayLogs.map(l => {
                const color = CATEGORY_COLORS[l.category] || CATEGORY_COLORS.Other;
                return (
                  <div key={l.id} className="flex items-center gap-3 rounded-xl border border-[rgba(210,230,255,0.07)] bg-black/20 px-3 py-2.5">
                    <div className="w-1 h-8 rounded-full shrink-0" style={{ background: color }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-[#F7FBFF] truncate">{l.title}</div>
                      <div className="text-xs text-[#8B9BB8]">
                        {l.start_time}–{l.end_time} · {formatTime(l.duration_min)}
                        {l.notes ? ` · ${l.notes}` : ''}
                      </div>
                    </div>
                    <span className="rounded-md px-2 py-0.5 text-[10px] font-medium shrink-0" style={{ background: `${color}20`, color }}>{l.category}</span>
                    <button onClick={() => { setEditingLog(l); setLoggingRoutine(routines.find(r => r.id === l.routine_id) || null); setLogModal(true); }} className="text-[#8B9BB8] hover:text-[#E6EEF8] shrink-0"><Edit2 size={14} /></button>
                    <button onClick={() => setDeleteLog(l)} className="text-[#8B9BB8] hover:text-[#FF8A9A] shrink-0"><Trash2 size={14} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Week View */}
      {view === 'week' && (
        <div className="y-panel p-4">
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => {
              const d = new Date();
              d.setDate(d.getDate() - d.getDay() + i);
              const dateStr = toLocalISO(d);
              const dayRoutines = getRoutinesForDate(dateStr);
              const dayDone = dayRoutines.filter(r => r.completed_dates?.includes(dateStr));
              const isToday = dateStr === todayISO();
              return (
                <div key={i} className={`rounded-xl border p-2 min-h-[120px] flex flex-col ${isToday ? 'border-[#A8DFFF]/40 bg-[#A8DFFF]/5' : 'border-[rgba(210,230,255,0.07)] bg-black/20'}`}>
                  <div className="text-[10px] text-[#8B9BB8] text-center">{d.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                  <div className={`text-sm font-semibold text-center mt-0.5 ${isToday ? 'text-[#A8DFFF]' : 'text-[#E6EEF8]'}`}>{d.getDate()}</div>
                  <div className="mt-1 flex-1 space-y-1 overflow-hidden">
                    {dayRoutines.slice(0, 3).map(r => (
                      <div key={r.id} className="rounded px-1.5 py-0.5 text-[9px] truncate" style={{ background: `${CATEGORY_COLORS[r.category] || '#8B9BB8'}20`, color: CATEGORY_COLORS[r.category] || '#8B9BB8' }}>
                        {r.start_time} {r.title}
                      </div>
                    ))}
                    {dayRoutines.length > 3 && <div className="text-[9px] text-[#6E82A4]">+{dayRoutines.length - 3} more</div>}
                  </div>
                  <div className="text-[10px] text-[#8B9BB8] text-center mt-1">{dayDone.length}/{dayRoutines.length}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Month View — Google Calendar style */}
      {view === 'month' && (
        <GoogleCalendarMonth
          routines={routines}
          getRoutinesForDate={getRoutinesForDate}
          calendarDate={calendarDate}
          setCalendarDate={setCalendarDate}
          selectedDate={selectedDate}
          onSelectDate={(d: string) => { setSelectedDate(d); changeView('day'); }}
          onEditRoutine={(r: Routine) => { setEditingRoutine(r); setRoutineModal(true); }}
          onDeleteRoutine={(r: Routine) => setDeleteTarget(r)}
          onAddRoutineForDate={(d: string) => { setEditingRoutine(null); setRoutineModal(true); }}
        />
      )}

      {/* Life View */}
      {view === 'life' && (
        <LifeTimeline 
          routines={routines} 
          onEdit={(r: Routine) => { setEditingMilestone(r); setMilestoneModal(true); }} 
          onDelete={(r: Routine) => setDeleteTarget(r)} 
          onAdd={() => { setEditingMilestone(null); setMilestoneModal(true); }} 
        />
      )}

      {/* Focus Timer + Productivity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <FocusTimerWidget profile={profile} chapters={chapters} papers={papers} onSessionComplete={() => { loadData(); refreshAll(); }} />
        <ProductivityWidget weekData={weekData} monthData={monthData} streak={streak} productivityScore={productivityScore} todayDiary={diary.find(d => d.date === selectedDate)} />
      </div>

      {routineModal && (
        <RoutineModal
          open={routineModal}
          editing={editingRoutine}
          chapters={chapters}
          onClose={() => setRoutineModal(false)}
          onSaved={() => { setRoutineModal(false); loadData(); refreshAll(); }}
        />
      )}

      {milestoneModal && (
        <LifeMilestoneModal
          open={milestoneModal}
          editing={editingMilestone}
          onClose={() => setMilestoneModal(false)}
          onSaved={() => { setMilestoneModal(false); loadData(); refreshAll(); }}
        />
      )}

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Routine" maxWidth="max-w-sm">
        {deleteTarget && (
          <div className="space-y-3">
            <p className="text-sm text-[#9AADC8]">
              Choose how to delete <span className="font-medium text-[#F7FBFF]">"{deleteTarget.title}"</span>:
            </p>

            {deleteTarget.repeat_type !== 'custom' && deleteTarget.repeat_type !== 'life' ? (
              <>
                <button
                  onClick={() => handleDelete('today')}
                  className="w-full flex items-start gap-3 rounded-xl border border-[rgba(210,230,255,0.1)] bg-black/25 p-4 hover:border-[#FF8A9A]/40 hover:bg-[#FF8A9A]/5 transition-colors text-left"
                >
                  <CalendarX size={20} className="text-[#FF8A9A] mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-[#F7FBFF]">Delete for this day only</div>
                    <div className="text-xs text-[#8B9BB8] mt-0.5">
                      Removes it from {formatDate(selectedDate)} only. Other days keep the routine.
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleDelete('upcoming')}
                  className="w-full flex items-start gap-3 rounded-xl border border-[rgba(210,230,255,0.1)] bg-black/25 p-4 hover:border-[#A8DFFF]/40 hover:bg-[#A8DFFF]/5 transition-colors text-left"
                >
                  <Calendar size={20} className="text-[#A8DFFF] mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-[#F7FBFF]">Delete upcoming</div>
                    <div className="text-xs text-[#8B9BB8] mt-0.5">
                      Stops from {formatDate(selectedDate)} onward. Past days stay in your history.
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleDelete('all')}
                  className="w-full flex items-start gap-3 rounded-xl border border-[rgba(210,230,255,0.1)] bg-black/25 p-4 hover:border-[#FF8A9A]/40 hover:bg-[#FF8A9A]/5 transition-colors text-left"
                >
                  <XCircle size={20} className="text-[#FF8A9A] mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-[#F7FBFF]">Delete all occurrences</div>
                    <div className="text-xs text-[#8B9BB8] mt-0.5">
                      Permanently deletes this routine from every day. Cannot be undone.
                    </div>
                  </div>
                </button>
              </>
            ) : (
              <>
                {deleteTarget.date && deleteTarget.date >= selectedDate && (
                  <button
                    onClick={() => handleDelete('upcoming')}
                    className="w-full flex items-start gap-3 rounded-xl border border-[rgba(210,230,255,0.1)] bg-black/25 p-4 hover:border-[#A8DFFF]/40 hover:bg-[#A8DFFF]/5 transition-colors text-left"
                  >
                    <Calendar size={20} className="text-[#A8DFFF] mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-[#F7FBFF]">Delete upcoming</div>
                      <div className="text-xs text-[#8B9BB8] mt-0.5">
                        Removes this one-time routine (on or after {formatDate(selectedDate)}).
                      </div>
                    </div>
                  </button>
                )}
                <button
                  onClick={() => handleDelete('all')}
                  className="w-full flex items-start gap-3 rounded-xl border border-[#FF8A9A]/30 bg-[#FF8A9A]/5 p-4 hover:bg-[#FF8A9A]/10 transition-colors text-left"
                >
                  <XCircle size={20} className="text-[#FF8A9A] mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-[#F7FBFF]">Delete permanently</div>
                    <div className="text-xs text-[#8B9BB8] mt-0.5">
                      This is a one-time routine. It will be permanently deleted.
                    </div>
                  </div>
                </button>
              </>
            )}

            <button
              onClick={() => setDeleteTarget(null)}
              className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] py-2.5 text-sm font-medium text-[#9AADC8] hover:bg-[#162033]"
            >
              Cancel
            </button>
          </div>
        )}
      </Modal>

      {logModal && (
        <DayLogModal
          open={logModal}
          editing={editingLog}
          defaultDate={selectedDate}
          onClose={() => { setLogModal(false); setEditingLog(null); setLoggingRoutine(null); }}
          onSaved={() => { setLogModal(false); setEditingLog(null); setLoggingRoutine(null); loadData(); refreshAll(); }}
          routine={loggingRoutine}
        />
      )}

      <ConfirmDialog
        open={!!deleteLog}
        title="Delete log entry"
        message={`Delete "${deleteLog?.title}"?`}
        onConfirm={async () => {
          if (!deleteLog) return;
          await removeRecord('day_logs', deleteLog.id);
          setDeleteLog(null);
          loadData();
          refreshAll();
        }}
        onCancel={() => setDeleteLog(null)}
      />
    </div>
  );
}

// ═══ Google Calendar-style Month View ═══
function GoogleCalendarMonth({ routines, getRoutinesForDate, calendarDate, setCalendarDate, selectedDate, onSelectDate, onEditRoutine, onDeleteRoutine, onAddRoutineForDate }: any) {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const monthName = calendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const prevMonth = () => setCalendarDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCalendarDate(new Date(year, month + 1, 1));
  const goToday = () => setCalendarDate(new Date());

  // Build 6 weeks (42 cells) like Google Calendar
  const cells: { day: number; month: 'prev' | 'curr' | 'next'; dateStr: string }[] = [];
  for (let i = 0; i < firstDay; i++) {
    const day = prevMonthDays - firstDay + i + 1;
    const d = new Date(year, month - 1, day);
    cells.push({ day, month: 'prev', dateStr: toLocalISO(d) });
  }
  for (let i = 1; i <= daysInMonth; i++) {
    const d = new Date(year, month, i);
    cells.push({ day: i, month: 'curr', dateStr: toLocalISO(d) });
  }
  while (cells.length < 42) {
    const day = cells.length - daysInMonth - firstDay + 1;
    const d = new Date(year, month + 1, day);
    cells.push({ day, month: 'next', dateStr: toLocalISO(d) });
  }

  return (
    <div className="y-panel overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(210,230,255,0.07)]">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold text-[#F4F8FF]">{monthName}</h3>
          <button onClick={goToday} className="rounded-lg border border-[rgba(210,230,255,0.1)] px-2.5 py-1 text-xs text-[#9AADC8] hover:text-[#F7FBFF]">Today</button>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={prevMonth} className="rounded-lg p-1.5 text-[#9AADC8] hover:bg-[#162033] hover:text-[#F7FBFF]"><ChevronLeft size={18} /></button>
          <button onClick={nextMonth} className="rounded-lg p-1.5 text-[#9AADC8] hover:bg-[#162033] hover:text-[#F7FBFF]"><ChevronRight size={18} /></button>
        </div>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-[rgba(210,230,255,0.05)]">
        {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
          <div key={d} className="px-2 py-2 text-center text-[11px] font-medium text-[#8B9BB8]">{d}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7">
        {cells.map((cell, i) => {
          const dayRoutines = getRoutinesForDate(cell.dateStr);
          const isToday = cell.dateStr === todayISO();
          const isSelected = cell.dateStr === selectedDate;
          const isOtherMonth = cell.month !== 'curr';
          return (
            <div
              key={i}
              onClick={() => onSelectDate(cell.dateStr)}
              className={`min-h-[80px] md:min-h-[110px] border-r border-b border-[rgba(210,230,255,0.04)] p-1 cursor-pointer hover:bg-[#162033]/30 transition-colors ${isOtherMonth ? 'opacity-40' : ''} ${isSelected ? 'bg-[#A8DFFF]/5' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-xs font-medium ${isToday ? 'flex h-5 w-5 items-center justify-center rounded-full bg-[#A8DFFF] text-black' : 'text-[#9AADC8]'}`}>{cell.day}</span>
                {dayRoutines.length > 0 && !isOtherMonth && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onAddRoutineForDate(cell.dateStr); }}
                    className="opacity-0 hover:opacity-100 group-hover:opacity-100 text-[#6E82A4] hover:text-[#A8DFFF] transition-opacity"
                  >
                    <Plus size={12} />
                  </button>
                )}
              </div>
              <div className="space-y-0.5 overflow-hidden">
                {dayRoutines.slice(0, 3).map((r: Routine) => {
                  const color = CATEGORY_COLORS[r.category] || '#8B9BB8';
                  const done = r.completed_dates?.includes(cell.dateStr);
                  return (
                    <div
                      key={r.id}
                      onClick={(e) => { e.stopPropagation(); onEditRoutine(r); }}
                      className="flex items-center gap-1 rounded px-1 py-0.5 text-[9px] md:text-[10px] truncate cursor-pointer hover:opacity-80 transition-opacity"
                      style={{ background: `${color}20`, color }}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${done ? 'bg-[#7DDFC3]' : ''}`} style={{ background: done ? '#7DDFC3' : color }} />
                      <span className={`truncate ${done ? 'line-through opacity-60' : ''}`}>{r.start_time} {r.title}</span>
                    </div>
                  );
                })}
                {dayRoutines.length > 3 && (
                  <div className="text-[9px] text-[#6E82A4] px-1">+{dayRoutines.length - 3} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══ Life Timeline View ═══
function LifeTimeline({ routines, onEdit, onDelete, onAdd }: { routines: Routine[]; onEdit: (r: Routine) => void; onDelete: (r: Routine) => void; onAdd: () => void }) {
  const lifeRoutines = routines.filter(r => r.repeat_type === 'life');

  // Group by decade
  const decades = [
    { label: 'Teens (13-19)', start: 13, end: 19 },
    { label: 'Twenties (20-29)', start: 20, end: 29 },
    { label: 'Thirties (30-39)', start: 30, end: 39 },
    { label: 'Forties (40-49)', start: 40, end: 49 },
    { label: 'Fifties (50-59)', start: 50, end: 59 },
    { label: 'Sixties (60-69)', start: 60, end: 69 },
  ];

  return (
    <div className="space-y-4">
      <div className="y-panel p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Milestone size={18} className="text-[#A8DFFF]" />
            <h3 className="text-sm font-semibold text-[#E6EEF8]">Life Milestones</h3>
          </div>
          <button onClick={onAdd} className="flex items-center gap-1 text-xs text-[#A8DFFF] hover:underline"><Plus size={14} /> Add Milestone</button>
        </div>

        {lifeRoutines.length === 0 ? (
          <EmptyState icon={<Milestone size={36} />} message="No life milestones yet. Map your future — add your first milestone with an age range." />
        ) : (
          <div className="space-y-6">
            {/* Vertical timeline */}
            <div className="relative pl-6">
              {/* Vertical line */}
              <div className="absolute left-2 top-0 bottom-0 w-0.5 bg-[#162033]" />

              {lifeRoutines.sort((a, b) => a.start_time.localeCompare(b.start_time)).map(r => {
                const color = CATEGORY_COLORS[r.category] || '#A8DFFF';
                return (
                  <div key={r.id} className="relative mb-4">
                    {/* Dot */}
                    <div className="absolute -left-[18px] top-1 h-3 w-3 rounded-full border-2 border-[#080B12]" style={{ background: color }} />
                    {/* Card */}
                    <div className="rounded-xl border border-[rgba(210,230,255,0.07)] bg-black/25 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="rounded-md px-2 py-0.5 text-[10px] font-medium" style={{ background: `${color}20`, color }}>{r.category}</span>
                            <span className="text-[10px] text-[#8B9BB8]">Age {r.start_time}–{r.end_time}</span>
                          </div>
                          <h4 className="text-sm font-semibold text-[#F4F8FF]">{r.title}</h4>
                          {r.linked_subject && <p className="text-xs text-[#9AADC8] mt-1">{r.linked_subject}</p>}
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => onEdit(r)} className="rounded-lg p-1.5 text-[#8B9BB8] hover:text-[#E6EEF8] hover:bg-[#162033]"><Edit2 size={14} /></button>
                          <button onClick={() => onDelete(r)} className="rounded-lg p-1.5 text-[#8B9BB8] hover:text-[#FF8A9A] hover:bg-[#162033]"><Trash2 size={14} /></button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Decade overview */}
      <div className="y-panel p-5">
        <h3 className="text-sm font-semibold text-[#E6EEF8] mb-4">Life Decades Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {decades.map(dec => {
            const count = lifeRoutines.filter(r => {
              const start = parseInt(r.start_time) || 0;
              return start >= dec.start && start <= dec.end;
            }).length;
            return (
              <div key={dec.label} className={`rounded-xl border p-3 ${count > 0 ? 'border-[#A8DFFF]/30 bg-[#A8DFFF]/5' : 'border-[rgba(210,230,255,0.07)] bg-black/20'}`}>
                <div className="text-xs font-medium text-[#9AADC8]">{dec.label}</div>
                <div className="text-lg font-bold text-[#F4F8FF] mt-1">{count} {count === 1 ? 'milestone' : 'milestones'}</div>
                {count > 0 && (
                  <div className="mt-2 flex gap-1">
                    {Array.from({ length: Math.min(count, 5) }).map((_, i) => (
                      <div key={i} className="h-1.5 w-1.5 rounded-full bg-[#A8DFFF]" />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FocusTimerWidget({ profile, chapters, papers, onSessionComplete }: { profile: any; chapters: Chapter[]; papers: Paper[]; onSessionComplete: () => void }) {
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [target, setTarget] = useState(profile?.focus_pomodoro || 25);
  const [chapterId, setChapterId] = useState('');
  const [activityType, setActivityType] = useState<'study' | 'revision' | 'practice'>('study');
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [fullscreen, setFullscreen] = useState(false);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<number | null>(null);
  const segmentStartedAtRef = useRef<string | null>(null);
  const segmentBaseElapsedRef = useRef(0);
  const completionLockRef = useRef(false);
  const savingRef = useRef(false);
  const revisionCountedRef = useRef(false);

  const selectedChapter = chapters.find(chapter => chapter.id === chapterId);
  const selectedPaper = papers.find(paper => paper.id === selectedChapter?.paper_id);
  const defaultTarget = mode === 'pomodoro' ? (profile?.focus_pomodoro || 25) : mode === 'countdown' ? 30 : 0;

  useEffect(() => {
    setTarget(defaultTarget);
    setElapsed(0);
    setRunning(false);
    setPhase('work');
    segmentStartedAtRef.current = null;
    segmentBaseElapsedRef.current = 0;
  }, [mode]);

  useEffect(() => {
    if (running) {
      intervalRef.current = window.setInterval(() => setElapsed(value => value + 1), 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running]);

  const saveSegment = useCallback(async (totalElapsed: number, finalizeRevision = false) => {
    const startAt = segmentStartedAtRef.current;
    const seconds = Math.max(0, totalElapsed - segmentBaseElapsedRef.current);
    const isBreak = mode === 'pomodoro' && phase === 'break';
    if (savingRef.current || isBreak) return;
    if ((!startAt || seconds < 1) && !finalizeRevision) return;

    savingRef.current = true;
    try {
      const finishedAt = new Date();
      const startedAt = startAt ? new Date(startAt) : finishedAt;
      const chapter = chapters.find(item => item.id === chapterId);
      const minutes = Math.floor(seconds / 60);

      if (startAt && seconds > 0) {
        await addRecord('focus_sessions', {
          type: mode,
          duration: minutes,
          duration_sec: seconds,
          subject: chapter?.name || '',
          date: `${startedAt.getFullYear()}-${String(startedAt.getMonth() + 1).padStart(2, '0')}-${String(startedAt.getDate()).padStart(2, '0')}`,
          started_at: startedAt.toISOString(),
          completed_at: finishedAt.toISOString(),
          paper_id: chapter?.paper_id || null,
          chapter_id: chapter?.id || null,
          activity_type: activityType,
        });
      }

      if (chapter && minutes > 0) {
        await updateRecord('chapters', chapter.id, {
          time_spent: (chapter.time_spent || 0) + minutes,
        });
      }

      if (finalizeRevision && activityType === 'revision' && chapter && totalElapsed > 0 && !revisionCountedRef.current) {
        await updateRecord('chapters', chapter.id, {
          revision_count: (chapter.revision_count || 0) + 1,
          last_revised: finishedAt.toISOString(),
        });
        await addRecord('revision_history', { chapter_id: chapter.id, revised_at: finishedAt.toISOString() });
        revisionCountedRef.current = true;
      }

      if (startAt && seconds > 0) {
        segmentStartedAtRef.current = null;
        segmentBaseElapsedRef.current = totalElapsed;
      }
      onSessionComplete();
    } finally {
      savingRef.current = false;
    }
  }, [mode, phase, chapters, chapterId, activityType, onSessionComplete]);

  const completeSession = useCallback(async () => {
    if (completionLockRef.current) return;
    completionLockRef.current = true;
    setRunning(false);
    await saveSegment(elapsed, phase === 'work');
    if (mode === 'pomodoro' && phase === 'work') {
      setPhase('break');
      setTarget(profile?.focus_short_break || 5);
      setElapsed(0);
      segmentBaseElapsedRef.current = 0;
    } else if (mode === 'pomodoro' && phase === 'break') {
      setPhase('work');
      setTarget(profile?.focus_pomodoro || 25);
      setElapsed(0);
      segmentBaseElapsedRef.current = 0;
      revisionCountedRef.current = false;
    }
    completionLockRef.current = false;
  }, [saveSegment, elapsed, mode, phase, profile]);

  useEffect(() => {
    if (mode !== 'stopwatch' && running && elapsed >= target * 60) void completeSession();
  }, [elapsed, running, mode, target, completeSession]);

  const toggleRunning = async () => {
    if (savingRef.current) return;
    if (running) {
      setRunning(false);
      await saveSegment(elapsed, false);
    } else {
      if (!(mode === 'pomodoro' && phase === 'break') && !segmentStartedAtRef.current) {
        segmentStartedAtRef.current = new Date().toISOString();
        segmentBaseElapsedRef.current = elapsed;
      }
      setRunning(true);
    }
  };

  const reset = async () => {
    if (savingRef.current) return;
    if (running) {
      setRunning(false);
      await saveSegment(elapsed, phase !== 'break');
    } else if (phase !== 'break') {
      await saveSegment(elapsed, true);
    }
    setElapsed(0);
    setPhase('work');
    setTarget(mode === 'pomodoro' ? (profile?.focus_pomodoro || 25) : mode === 'countdown' ? 30 : 0);
    segmentStartedAtRef.current = null;
    segmentBaseElapsedRef.current = 0;
    revisionCountedRef.current = false;
  };

  const openFullscreen = () => {
    setFullscreen(true);
    // Invoke synchronously in the button gesture so browsers preserve permission.
    if (document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  };

  const closeFullscreen = async () => {
    setFullscreen(false);
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch { /* CSS fullscreen fallback remains available */ }
    }
  };

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) setFullscreen(false);
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [fullscreen]);

  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        if (running) setRunning(false);
        void saveSegment(elapsed, phase !== 'break');
      }
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, [running, elapsed, phase, saveSegment]);

  const displaySeconds = mode === 'stopwatch' ? elapsed : Math.max(0, target * 60 - elapsed);
  const progress = mode === 'stopwatch' ? 0 : Math.min(100, (elapsed / (target * 60)) * 100);
  const mins = Math.floor(displaySeconds / 60);
  const secs = displaySeconds % 60;

  const renderTimerControls = (large: boolean) => {
    const ringSize = large ? 280 : 140;
    const ringStroke = large ? 12 : 8;
    const ringRadius = (ringSize - ringStroke) / 2;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc - (progress / 100) * ringCirc;
    return (
      <div className={`flex flex-col items-center ${large ? 'gap-8 w-full max-w-xl' : 'gap-4'}`}>
        <div className="relative" style={{ width: ringSize, height: ringSize }}>
          {mode !== 'stopwatch' && (
            <svg width={ringSize} height={ringSize} className="-rotate-90">
              <circle cx={ringSize/2} cy={ringSize/2} r={ringRadius} fill="none" stroke="#1A2740" strokeWidth={ringStroke} />
              <circle cx={ringSize/2} cy={ringSize/2} r={ringRadius} fill="none" stroke={phase === 'break' ? '#7DDFC3' : '#A8DFFF'} strokeWidth={ringStroke} strokeDasharray={ringCirc} strokeDashoffset={ringOffset} strokeLinecap="round" style={{ transition: 'stroke-dashoffset 0.5s linear' }} />
            </svg>
          )}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`${large ? 'text-6xl sm:text-7xl' : 'text-3xl'} font-bold text-[#F4F8FF] tabular-nums tracking-tight`}>{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</span>
            <span className={`${large ? 'text-sm' : 'text-[10px]'} text-[#8B9BB8] mt-2 uppercase tracking-[0.2em]`}>{phase === 'break' ? 'Break' : mode}</span>
          </div>
        </div>

        {mode === 'countdown' && !running && (
          <div className="flex items-center gap-3">
            <button onClick={() => setTarget(Math.max(1, target - 5))} className="rounded-xl border border-[rgba(210,230,255,0.12)] px-4 py-2 text-sm text-[#E6EEF8]">−5 min</button>
            <span className="text-sm text-[#9AADC8]">{target} minutes</span>
            <button onClick={() => setTarget(target + 5)} className="rounded-xl border border-[rgba(210,230,255,0.12)] px-4 py-2 text-sm text-[#E6EEF8]">+5 min</button>
          </div>
        )}

        <div className={`grid w-full gap-3 ${large ? 'sm:grid-cols-2' : 'max-w-xs'}`}>
          <label className="text-xs text-[#8B9BB8]">
            Chapter / subject
            <select disabled={running || elapsed > 0} value={chapterId} onChange={event => setChapterId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-3 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] disabled:opacity-60">
              <option value="">No chapter linked</option>
              {papers.map(paper => (
                <optgroup key={paper.id} label={paper.name}>
                  {chapters.filter(chapter => chapter.paper_id === paper.id).map(chapter => (
                    <option key={chapter.id} value={chapter.id}>{chapter.name}</option>
                  ))}
                </optgroup>
              ))}
              {chapters.filter(chapter => !papers.some(paper => paper.id === chapter.paper_id)).map(chapter => (
                <option key={chapter.id} value={chapter.id}>{chapter.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[#8B9BB8]">
            Session purpose
            <select disabled={running || elapsed > 0} value={activityType} onChange={event => setActivityType(event.target.value as 'study' | 'revision' | 'practice')} className="mt-1.5 w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-3 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] disabled:opacity-60">
              <option value="study">Study</option>
              <option value="revision">Revision</option>
              <option value="practice">Question practice</option>
            </select>
          </label>
        </div>
        {selectedChapter && (
          <div className="w-full rounded-xl border border-[#A8DFFF]/15 bg-[#A8DFFF]/5 px-4 py-3 text-center">
            <div className="text-xs text-[#8B9BB8]">{selectedPaper?.name || 'Selected chapter'}</div>
            <div className="mt-1 text-sm font-semibold text-[#E6EEF8]">{selectedChapter.name}</div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button disabled={savingRef.current || (!running && mode !== 'stopwatch' && elapsed >= target * 60)} onClick={() => void toggleRunning()} className={`flex items-center justify-center gap-2 rounded-2xl bg-[#A8DFFF] font-semibold text-black hover:bg-[#C9ECFF] ${large ? 'min-w-44 px-8 py-4 text-base' : 'px-6 py-2.5 text-sm'}`}>
            {running ? <><Pause size={large ? 20 : 16} /> Pause & Save</> : <><Play size={large ? 20 : 16} /> Start</>}
          </button>
          <button onClick={() => void reset()} aria-label="Stop and reset timer" title="Stop and reset" className={`rounded-2xl border border-[rgba(210,230,255,0.12)] text-[#E6EEF8] hover:bg-[#162033] ${large ? 'p-4' : 'px-4 py-2.5'}`}>
            <Square size={large ? 20 : 16} />
          </button>
        </div>
        <p className="text-center text-[11px] text-[#6E82A4]">Study time is saved when you pause, stop or complete a work session. Break time is excluded.</p>
      </div>
    );
  };

  return (
    <>
      <div className="y-panel p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#E6EEF8]">Focus Timer</h3>
            <p className="mt-1 text-[10px] text-[#8B9BB8]">Track real study, revision and practice time</p>
          </div>
          <button onClick={() => void openFullscreen()} className="flex items-center gap-2 rounded-xl border border-[#A8DFFF]/25 px-3 py-2 text-xs font-semibold text-[#A8DFFF] hover:bg-[#A8DFFF]/10">
            <Maximize2 size={15} /> Focus Studio
          </button>
        </div>
        <div className="mb-4 flex gap-1 rounded-xl border border-[rgba(210,230,255,0.07)] p-1">
          {([['pomodoro', Timer], ['countdown', Clock], ['stopwatch', Clock]] as [TimerMode, any][]).map(([m, Icon]) => (
            <button key={m} disabled={running || elapsed > 0} onClick={() => setMode(m)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium capitalize transition-colors disabled:opacity-40 ${mode === m ? 'bg-[#A8DFFF] text-black' : 'text-[#9AADC8]'}`}>
              <Icon size={14} /> {m}
            </button>
          ))}
        </div>
        {renderTimerControls(false)}
      </div>

      {fullscreen && (
        <div ref={fullscreenRef} className="fixed inset-0 z-[9999] flex min-h-[100dvh] w-screen flex-col overflow-y-auto bg-[#070B14] text-[#F4F8FF]" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="flex items-center justify-between border-b border-white/5 px-5 py-4 sm:px-8">
            <div className="flex items-center gap-3">
              <div className="y-mark flex h-10 w-10 items-center justify-center rounded-xl">Y</div>
              <div>
                <div className="text-sm font-semibold tracking-wide">Yours Focus Studio</div>
                <div className="text-[10px] text-[#7185A7]">Your study session</div>
              </div>
            </div>
            <button onClick={() => void closeFullscreen()} aria-label="Close Focus Studio" className="rounded-xl border border-white/10 p-2.5 text-[#A8B7CF] hover:bg-white/5">
              <X size={20} />
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 sm:px-10">
            <div className="mb-8 text-center">
              <div className="text-xs uppercase tracking-[0.35em] text-[#7E93B8]">Stay focused</div>
              <h2 className="mt-2 text-2xl font-semibold text-[#EAF3FF] sm:text-3xl">{phase === 'break' ? 'Take a short break' : 'One session at a time'}</h2>
            </div>
            <div className="mb-8 flex gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
              {([['pomodoro', Timer], ['countdown', Clock], ['stopwatch', Clock]] as [TimerMode, any][]).map(([m, Icon]) => (
                <button key={m} disabled={running || elapsed > 0} onClick={() => setMode(m)} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium capitalize disabled:opacity-40 ${mode === m ? 'bg-[#A8DFFF] text-[#07111D]' : 'text-[#9AADC8]'}`}>
                  <Icon size={15} /> {m}
                </button>
              ))}
            </div>
            {renderTimerControls(true)}
          </div>
          <div className="px-5 pb-5 text-center text-[10px] text-[#526684]">Yours · Focus Studio</div>
        </div>
      )}
    </>
  );
}

function ProductivityWidget({ weekData, monthData, streak, productivityScore, todayDiary }: any) {
  const insights: string[] = [];
  const avgScore = Math.round(weekData.reduce((s: number, d: any) => s + d.score, 0) / 7);
  if (avgScore >= 80) insights.push("Excellent week! You're on fire. 🔥");
  else if (avgScore >= 50) insights.push("Good progress. Keep the momentum going.");
  else insights.push("Let's step it up — small wins compound.");
  if (streak >= 7) insights.push(`${streak}-day streak! The flame burns bright.`);
  if (todayDiary) insights.push(`Diary mood: ${['😢','😕','😐','🙂','😊'][todayDiary.mood-1]}, rating ${todayDiary.performance_rating}/5`);

  return (
    <div className="y-panel p-5">
      <h3 className="text-sm font-semibold text-[#E6EEF8] mb-4">Productivity</h3>
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="text-center">
          <div className="text-2xl font-bold text-[#A8DFFF]">{productivityScore}</div>
          <div className="text-[10px] text-[#8B9BB8]">Today</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[#7DDFC3]">{avgScore}</div>
          <div className="text-[10px] text-[#8B9BB8]">Week Avg</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[#FF8A9A] flex items-center justify-center gap-1">{streak}{streak >= 7 && <Flame size={16} />}</div>
          <div className="text-[10px] text-[#8B9BB8]">Streak</div>
        </div>
      </div>

      <div className="mb-4">
        <div className="text-xs text-[#8B9BB8] mb-2">Weekly Score</div>
        <ResponsiveContainer width="100%" height={100}>
          <BarChart data={weekData}>
            <XAxis dataKey="day" tick={{ fill: '#7E90AE', fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ background: '#0C1424', border: '1px solid #1A2740', borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="score" fill="#A8DFFF" radius={[4,4,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mb-4">
        <div className="text-xs text-[#8B9BB8] mb-2">Monthly Trend</div>
        <ResponsiveContainer width="100%" height={80}>
          <LineChart data={monthData}>
            <XAxis dataKey="day" tick={{ fill: '#7E90AE', fontSize: 9 }} axisLine={false} tickLine={false} interval={5} />
            <Tooltip contentStyle={{ background: '#0C1424', border: '1px solid #1A2740', borderRadius: 8, fontSize: 12 }} />
            <Line type="monotone" dataKey="score" stroke="#7DDFC3" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-1.5">
        {insights.map((tip, i) => (
          <div key={i} className="flex items-start gap-2 rounded-lg bg-black/25 px-3 py-2 text-xs text-[#9AADC8]">
            <TrendingUp size={14} className="text-[#A8DFFF] mt-0.5 flex-shrink-0" />
            {tip}
          </div>
        ))}
      </div>
    </div>
  );
}

function RoutineModal({ open, editing, chapters, onClose, onSaved }: any) {
  const [title, setTitle] = useState(editing?.title || '');
  const [category, setCategory] = useState(editing?.category || 'Study');
  const [startTime, setStartTime] = useState(editing?.start_time || '08:00');
  const [endTime, setEndTime] = useState(editing?.end_time || '09:00');
  const [linkedSubject, setLinkedSubject] = useState(editing?.linked_subject || '');
  const [repeatType, setRepeatType] = useState(editing?.repeat_type || 'daily');
  const [repeatDays, setRepeatDays] = useState<number[]>(editing?.repeat_days || [0,1,2,3,4,5,6]);
  const [repeatUntil, setRepeatUntil] = useState(editing?.repeat_until || '');
  const [date, setDate] = useState(editing?.date || todayISO());

  useEffect(() => {
    if (open) {
      setTitle(editing?.title || '');
      setCategory(editing?.category || 'Study');
      setStartTime(editing?.start_time || '08:00');
      setEndTime(editing?.end_time || '09:00');
      setLinkedSubject(editing?.linked_subject || '');
      setRepeatType(editing?.repeat_type || 'daily');
      setRepeatDays(editing?.repeat_days || [0,1,2,3,4,5,6]);
      setRepeatUntil(editing?.repeat_until || '');
      setDate(editing?.date || todayISO());
    }
  }, [open, editing]);

  const save = async () => {
    if (!title.trim()) return;
    const data: any = {
      title: title.trim(),
      category,
      start_time: startTime,
      end_time: endTime,
      linked_subject: linkedSubject,
      repeat_type: repeatType,
      repeat_days: repeatDays,
      repeat_exceptions: editing?.repeat_exceptions || [],
      repeat_until: repeatUntil || null,
      completed_dates: editing?.completed_dates || [],
      date: repeatType === 'custom' ? date : null,
    };
    if (editing) {
      await updateRecord('routines', editing.id, data);
    } else {
      await addRecord('routines', { ...data, created_at: new Date().toISOString() });
    }
    onSaved();
  };

  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const categories = ['Study','Health','Work','Personal','Break','Other'];

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Routine' : 'Add Routine'}>
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Title</label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Morning Study Session" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Category</label>
          <div className="flex flex-wrap gap-2">
            {categories.map(c => (
              <button key={c} onClick={() => setCategory(c)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${category === c ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]' : 'border-[rgba(210,230,255,0.1)] text-[#9AADC8]'}`}>{c}</button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Start Time</label>
            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">End Time</label>
            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Linked Subject (optional)</label>
          <select value={linkedSubject} onChange={e => setLinkedSubject(e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-[#F7FBFF] outline-none focus:border-[#A8DFFF]">
            <option value="">None</option>
            {chapters.map((c: Chapter) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Repeat</label>
          <div className="grid grid-cols-5 gap-2">
            {(['daily','weekly','monthly','custom','life'] as const).map(r => (
              <button key={r} onClick={() => setRepeatType(r)} className={`rounded-lg border px-2 py-1.5 text-xs font-medium capitalize ${repeatType === r ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]' : 'border-[rgba(210,230,255,0.1)] text-[#9AADC8]'}`}>{r}</button>
            ))}
          </div>
        </div>
        {repeatType === 'daily' && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Repeat On</label>
            <div className="flex gap-1.5">
              {days.map((d, i) => (
                <button key={d} onClick={() => setRepeatDays(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])} className={`h-8 w-8 rounded-lg text-xs font-medium ${repeatDays.includes(i) ? 'bg-[#A8DFFF] text-black' : 'bg-[#162033] text-[#8B9BB8]'}`}>{d[0]}</button>
              ))}
            </div>
          </div>
        )}
        {repeatType === 'custom' && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
        )}
        {repeatType === 'life' && (
          <p className="text-xs text-[#8B9BB8] rounded-lg bg-black/25 p-3">Life milestones appear in the Life view as a readable timeline. Use start/end time as age range (e.g. 20-25).</p>
        )}
        {repeatType !== 'life' && repeatType !== 'custom' && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Repeat Until (optional)</label>
            <input type="date" value={repeatUntil} onChange={e => setRepeatUntil(e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
        )}
        <button onClick={save} disabled={!title.trim()} className="y-btn y-btn-primary w-full disabled:opacity-40">{editing ? 'Save Changes' : 'Add Routine'}</button>
      </div>
    </Modal>
  );
}

// ═══ Life Milestone Modal ═══
function LifeMilestoneModal({ open, editing, onClose, onSaved }: { open: boolean; editing: Routine | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(editing?.title || '');
  const [category, setCategory] = useState(editing?.category || 'Personal');
  const [startAge, setStartAge] = useState(editing?.start_time || '');
  const [endAge, setEndAge] = useState(editing?.end_time || '');
  const [description, setDescription] = useState(editing?.linked_subject || '');

  useEffect(() => {
    if (open) {
      setTitle(editing?.title || '');
      setCategory(editing?.category || 'Personal');
      setStartAge(editing?.start_time || '');
      setEndAge(editing?.end_time || '');
      setDescription(editing?.linked_subject || '');
    }
  }, [open, editing]);

  const categories = ['Study','Career','Health','Personal','Finance','Family','Travel','Other'];

  const save = async () => {
    if (!title.trim()) return;
    const data: any = {
      title: title.trim(),
      category,
      start_time: String(startAge),
      end_time: String(endAge),
      linked_subject: description.trim(),
      repeat_type: 'life',
      repeat_days: [],
      repeat_exceptions: [],
      repeat_until: null,
      completed_dates: editing?.completed_dates || [],
      date: null,
    };
    if (editing) {
      await updateRecord('routines', editing.id, data);
    } else {
      await addRecord('routines', { ...data, created_at: new Date().toISOString() });
    }
    onSaved();
  };

  // Preset age ranges
  const presets = [
    { label: 'Teens', start: 13, end: 19 },
    { label: 'Early 20s', start: 20, end: 24 },
    { label: 'Mid 20s', start: 25, end: 29 },
    { label: '30s', start: 30, end: 39 },
    { label: '40s', start: 40, end: 49 },
    { label: '50s+', start: 50, end: 60 },
  ];

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Milestone' : 'Add Life Milestone'}>
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Milestone Title</label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Become a Chartered Accountant" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Category</label>
          <div className="flex flex-wrap gap-2">
            {categories.map(c => (
              <button key={c} onClick={() => setCategory(c)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${category === c ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]' : 'border-[rgba(210,230,255,0.1)] text-[#9AADC8]'}`}>{c}</button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Age Range</label>
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <input type="number" min={0} max={100} value={startAge} onChange={e => setStartAge(e.target.value)} placeholder="From" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
              <span className="text-[10px] text-[#8B9BB8] mt-1 block">Start age</span>
            </div>
            <span className="text-[#8B9BB8] pt-2.5">→</span>
            <div className="flex-1">
              <input type="number" min={0} max={100} value={endAge} onChange={e => setEndAge(e.target.value)} placeholder="To" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
              <span className="text-[10px] text-[#8B9BB8] mt-1 block">End age</span>
            </div>
          </div>
          {/* Quick presets */}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {presets.map(p => (
              <button
                key={p.label}
                onClick={() => { setStartAge(String(p.start)); setEndAge(String(p.end)); }}
                className="rounded-lg bg-[#162033] px-2.5 py-1 text-[10px] text-[#9AADC8] hover:bg-zinc-700 hover:text-[#F7FBFF] transition-colors"
              >
                {p.label} ({p.start}-{p.end})
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Description (optional)</label>
          <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="What does this milestone mean to you?" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] resize-none" />
        </div>

        <button onClick={save} disabled={!title.trim()} className="y-btn y-btn-primary w-full disabled:opacity-40">
          {editing ? 'Save Changes' : 'Add Milestone'}
        </button>
      </div>
    </Modal>
  );
}

function minutesBetween(start: string, end: string): number {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let mins = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
  if (mins < 0) mins += 24 * 60;
  return Math.max(0, mins);
}

function DayLogModal({ open, editing, defaultDate, onClose, onSaved, routine }: {
  open: boolean;
  editing: DayLog | null;
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
  routine: Routine | null;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Study');
  const [start, setStart] = useState('06:00');
  const [end, setEnd] = useState('07:00');
  const [notes, setNotes] = useState('');
  const [durationOverride, setDurationOverride] = useState('');

  const categories = ['Study', 'College', 'Coaching', 'Travel', 'Sleep', 'Meals', 'Exercise', 'Personal', 'Work', 'Break', 'Other'];

  useEffect(() => {
    if (open) {
      setTitle(editing?.title || routine?.title || '');
      setCategory(editing?.category || (routine?.category === 'Exercise' ? 'Exercise' : routine?.category === 'Study' ? 'Study' : routine?.category || 'Study'));
      setStart(editing?.start_time || routine?.start_time || '06:00');
      setEnd(editing?.end_time || routine?.end_time || '07:00');
      setNotes(editing?.notes || '');
      setDurationOverride(editing ? String(editing.duration_min) : '');
    }
  }, [open, editing, routine]);

  const autoMin = minutesBetween(start, end);
  const durationMin = durationOverride !== '' ? Math.max(0, +durationOverride || 0) : autoMin;

  const save = async () => {
    if (!title.trim()) return;
    const payload = {
      date: editing?.date || defaultDate,
      title: title.trim(),
      category,
      start_time: start,
      end_time: end,
      duration_min: durationMin,
      notes: notes.trim(),
      routine_id: routine?.id || editing?.routine_id || null,
    };
    if (editing) await updateRecord('day_logs', editing.id, payload);
    else await addRecord('day_logs', { ...payload, created_at: new Date().toISOString() });
    if (routine) {
      const completed = routine.completed_dates || [];
      if (!completed.includes(defaultDate)) await updateRecord('routines', routine.id, { completed_dates: [...completed, defaultDate] });
    }
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit actual time' : routine ? 'Record this routine' : 'Log actual time'}>
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-[#9AADC8]">What did you do?</label>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Accounting chapter revision"
            className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-sm text-[#F4F8FF] outline-none focus:border-[#A8DFFF]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[#9AADC8]">Category</label>
          <div className="flex flex-wrap gap-1.5">
            {categories.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                  category === c
                    ? 'border-[#A8DFFF]/40 bg-[#A8DFFF]/15 text-[#A8DFFF]'
                    : 'border-[rgba(210,230,255,0.08)] text-[#8B9BB8]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#9AADC8]">Start</label>
            <input type="time" value={start} onChange={e => { setStart(e.target.value); setDurationOverride(''); }} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-sm text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#9AADC8]">End</label>
            <input type="time" value={end} onChange={e => { setEnd(e.target.value); setDurationOverride(''); }} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-sm text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[#9AADC8]">Duration (minutes)</label>
          <input
            type="number"
            value={durationOverride !== '' ? durationOverride : autoMin}
            onChange={e => setDurationOverride(e.target.value)}
            className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-sm text-[#F4F8FF] outline-none focus:border-[#A8DFFF]"
          />
          <p className="text-[10px] text-[#6E82A4] mt-1">Scheduled: {routine ? `${routine.start_time}–${routine.end_time}` : 'custom time'} · Auto from actual start–end: {formatTime(autoMin)}. Edit to override.</p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[#9AADC8]">Notes (optional)</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2 text-sm text-[#F4F8FF] outline-none focus:border-[#A8DFFF] resize-none" />
        </div>
        <button onClick={save} disabled={!title.trim() || durationMin <= 0} className="y-btn y-btn-primary w-full disabled:opacity-40">
          {editing ? 'Save changes' : 'Save log'}
        </button>
      </div>
    </Modal>
  );
}
