import { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { getAll, updateRecord } from '../lib/store';
import { ensureIntermediatePapers } from '../lib/levelUnlock';
import type { Paper, Chapter, Routine, Transaction, Exam, MockScore, FocusSession, DiaryEntry, Lesson } from '../lib/types';
import { chapterProgressScore, paperProgressScore, levelProgressScore, getGreeting, getCurriculumTree, formatCurrency, daysUntil, formatTime, todayISO, levelIsReady } from '../lib/utils';
import { CheckCircle2, Lock, Circle, Flame, Clock, TrendingUp, Calendar, BookOpen, Target, Award, FileText } from 'lucide-react';

const LEVELS: ('Foundation' | 'Intermediate' | 'Final')[] = ['Foundation', 'Intermediate', 'Final'];

export default function Home() {
  const { profile, refreshKey, refreshProfile, refreshAll } = useApp();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [mocks, setMocks] = useState<MockScore[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [diary, setDiary] = useState<DiaryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [p, c, l, r, t, e, s, d, m] = await Promise.all([
        getAll<Paper>('papers'),
        getAll<Chapter>('chapters'),
        getAll<Lesson>('lessons'),
        getAll<Routine>('routines'),
        getAll<Transaction>('transactions'),
        getAll<Exam>('exams'),
        getAll<FocusSession>('focus_sessions'),
        getAll<DiaryEntry>('diary_entries'),
        getAll<MockScore>('mock_scores'),
      ]);
      setPapers(p); setChapters(c); setLessons(l); setRoutines(r); setTransactions(t);
      setExams(e); setSessions(s); setDiary(d); setMocks(m.sort((a, b) => b.date.localeCompare(a.date)));
      setLoading(false);
    })();
  }, [refreshKey]);

  if (loading) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#A8DFFF] border-t-transparent" /></div>;
  }

  const currentLevel = profile?.ca_level || 'Foundation';
  const currentLevelIdx = LEVELS.indexOf(currentLevel);

  // Current level stats
  const levelPapers = papers.filter(p => p.level === currentLevel);
  const levelChapters = chapters.filter(c => levelPapers.some(p => p.id === c.paper_id));
  const levelLessons = lessons.filter(l => levelChapters.some(c => c.id === l.chapter_id));
  const levelScore = levelProgressScore(levelPapers, chapters);
  const completedChapters = levelChapters.filter(c => c.status === 'completed').length;
  const inProgressChapters = levelChapters.filter(c => c.status === 'in_progress').length;
  const completedLessons = levelLessons.filter(l => l.completion >= 100).length;
  const totalRevisions = levelChapters.reduce((s, c) => s + c.revision_count, 0);
  const totalTime = levelChapters.reduce((s, c) => s + c.time_spent, 0) + levelLessons.reduce((s, l) => s + l.time_spent, 0);

  const foundationPapers = papers.filter(p => p.level === 'Foundation');
  const foundationReady = levelIsReady(foundationPapers, chapters, lessons);
  const isLevelComplete = levelIsReady(levelPapers, chapters, lessons);
  const canOpenIntermediate = (currentLevel === 'Foundation') && foundationReady;

  const openIntermediate = async () => {
    if (!profile || !canOpenIntermediate) return;
    await ensureIntermediatePapers();
    await updateRecord('profile', profile.id, { ca_level: 'Intermediate' });
    await refreshProfile();
    refreshAll();
  };

  const today = todayISO();
  const dayOfWeek = new Date().getDay();
  const todayRoutines = routines.filter(r => {
    if (r.date === today) return true;
    if (r.repeat_type === 'daily') return !r.repeat_exceptions?.includes(today);
    if (r.repeat_type === 'weekly') return r.repeat_days?.includes(dayOfWeek) && !r.repeat_exceptions?.includes(today);
    return false;
  }).sort((a, b) => a.start_time.localeCompare(b.start_time));

  const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;

  const upcomingExams = exams.filter(ex => daysUntil(ex.date) >= 0).sort((a, b) => daysUntil(a.date) - daysUntil(b.date));
  const nextExam = upcomingExams[0];
  const examDaysLeft = nextExam ? daysUntil(nextExam.date) : null;
  const examLabel = nextExam ? nextExam.name : 'No exam date';
  const examDateLabel = nextExam ? nextExam.date : null;
  const recentMocks = mocks.slice(0, 6);

  const todaySessions = sessions.filter(s => s.completed_at.startsWith(today));
  const todayFocusMin = todaySessions.reduce((s, sess) => s + sess.duration, 0);
  const todayDiary = diary.find(d => d.date === today);

  const curriculum = getCurriculumTree(currentLevel);

  const ringSize = 120;
  const ringStroke = 10;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (levelScore / 100) * ringCirc;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="y-page-title">
          {getGreeting()}, {profile?.name}
        </h1>
        <p className="text-sm text-[#8B9BB8] mt-1">
          ICAI CA {currentLevel} · {levelPapers.length} papers · {levelChapters.length} chapters · {levelLessons.length} lessons
        </p>
      </div>

      {/* Current Level Progress Overview */}
      <div className="y-panel p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BookOpen size={18} className="text-[#A8DFFF]" />
            <h3 className="text-sm font-semibold text-[#F7FBFF]">CA {currentLevel} — Current Level Progress</h3>
          </div>
          {canOpenIntermediate && (
            <button
              type="button"
              onClick={openIntermediate}
              className="rounded-full bg-[#7DDFC3] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[#9ae8d2]"
            >
              Open CA Intermediate
            </button>
          )}
          {isLevelComplete && !canOpenIntermediate && (
            <span className="rounded-full bg-[#7DDFC3]/10 px-3 py-1 text-xs font-medium text-[#7DDFC3] flex items-center gap-1">
              <CheckCircle2 size={12} /> Ready to advance
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Progress Ring */}
          <div className="flex flex-col items-center justify-center rounded-xl bg-black/25 p-4">
            <div className="relative" style={{ width: ringSize, height: ringSize }}>
              <svg width={ringSize} height={ringSize} className="-rotate-90">
                <circle cx={ringSize/2} cy={ringSize/2} r={ringRadius} fill="none" stroke="#1A2740" strokeWidth={ringStroke} />
                <circle cx={ringSize/2} cy={ringSize/2} r={ringRadius} fill="none" stroke="#A8DFFF" strokeWidth={ringStroke} strokeDasharray={ringCirc} strokeDashoffset={ringOffset} strokeLinecap="round" style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-[#A8DFFF]">{levelScore}</span>
                <span className="text-[10px] text-[#8B9BB8]">progress</span>
              </div>
            </div>
            <p className="mt-2 text-xs text-[#8B9BB8]">Overall Score</p>
          </div>

          {/* Papers & Chapters */}
          <div className="rounded-xl bg-black/25 p-4 space-y-3">
            <LevelStat icon={<BookOpen size={14} />} label="Papers" value={levelPapers.length} color="#A8DFFF" />
            <LevelStat icon={<FileText size={14} />} label="Chapters" value={`${completedChapters}/${levelChapters.length}`} sub={`${inProgressChapters} in progress`} color="#FF8A9A" />
            <LevelStat icon={<CheckCircle2 size={14} />} label="Lessons Done" value={`${completedLessons}/${levelLessons.length}`} color="#7DDFC3" />
          </div>

          {/* Time & Revisions */}
          <div className="rounded-xl bg-black/25 p-4 space-y-3">
            <LevelStat icon={<Clock size={14} />} label="Total Study Time" value={formatTime(totalTime)} color="#FF8A9A" />
            <LevelStat icon={<Target size={14} />} label="Total Revisions" value={totalRevisions} color="#7DDFC3" />
            <LevelStat icon={<Award size={14} />} label="Avg Chapter Score" value={`${levelChapters.length > 0 ? Math.round(levelChapters.reduce((s, c) => s + chapterProgressScore(c), 0) / levelChapters.length) : 0}%`} color="#A8DFFF" />
          </div>

          {/* Next Exam */}
          <div className="rounded-xl bg-black/25 p-4 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-[#9AADC8]">
              <Calendar size={14} className="text-[#A8DFFF]" />
              <span className="text-xs font-medium">Next Exam</span>
            </div>
            <div className="mt-2">
              <div className="text-3xl font-bold text-[#A8DFFF]">{examDaysLeft != null ? Math.max(0, examDaysLeft) : '—'}</div>
              <div className="text-xs text-[#8B9BB8]">{examDaysLeft != null ? `days to ${examLabel}` : 'Add exam in Settings'}</div>
              <div className="text-[10px] text-[#6E82A4] mt-0.5">{examDateLabel || 'No date set'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Mock results — shared with Settings + Planner */}
      {recentMocks.length > 0 && (
        <div className="y-panel p-5">
          <div className="flex items-center gap-2 mb-3">
            <Award size={16} className="text-[#A8DFFF]" />
            <h3 className="text-sm font-semibold text-[#E6EEF8]">Recent Mocks</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentMocks.map(m => {
              const pct = m.max_score > 0 ? Math.round((m.score / m.max_score) * 100) : 0;
              const neg = (m.wrong_guesses || 0) * 0.25;
              return (
                <div key={m.id} className="rounded-xl bg-black/25 p-3">
                  <div className="text-sm font-medium text-[#F7FBFF] truncate">{m.paper}</div>
                  <div className="text-[10px] text-[#8B9BB8] mt-0.5">{m.date}</div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-xs text-[#8B9BB8]">{m.score}/{m.max_score}</span>
                    <span className={`text-sm font-bold ${pct >= 70 ? 'text-[#7DDFC3]' : pct >= 40 ? 'text-[#A8DFFF]' : 'text-[#FF8A9A]'}`}>{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-[#162033] overflow-hidden">
                    <div className={`h-full rounded-full ${pct >= 70 ? 'bg-[#7DDFC3]' : pct >= 40 ? 'bg-[#A8DFFF]' : 'bg-[#FF8A9A]'}`} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                  {neg > 0 && <div className="mt-1 text-[10px] text-[#FF8A9A]">−{neg} from wrong guesses</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Curriculum Tree — with lock/unlock logic */}
      <div className="y-panel p-5">
        <h3 className="text-sm font-semibold text-[#E6EEF8] mb-1">ICAI CA Curriculum Path</h3>
        <p className="text-xs text-[#8B9BB8] mb-4">
          {canOpenIntermediate
            ? 'Every Foundation chapter and lesson is finished. Open CA Intermediate — nothing already saved will be deleted.'
            : isLevelComplete
            ? `CA ${currentLevel} is complete. You can move to the next level in Settings.`
            : `Finish every chapter and lesson in CA ${currentLevel} to unlock the next level.`}
        </p>
        {canOpenIntermediate && (
          <button
            type="button"
            onClick={openIntermediate}
            className="mb-4 rounded-xl bg-[#A8DFFF] px-4 py-2 text-sm font-semibold text-black hover:bg-[#c5ebff]"
          >
            Open CA Intermediate
          </button>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {curriculum.map((node, i) => {
            const nodeLevelIdx = LEVELS.indexOf(node.level);
            const intermediateOpen = currentLevelIdx >= 1 || foundationReady;
            const isLocked = node.level === 'Intermediate'
              ? !intermediateOpen
              : nodeLevelIdx > currentLevelIdx;
            const isCompleted = nodeLevelIdx < currentLevelIdx;
            const isCurrent = nodeLevelIdx === currentLevelIdx;
            // Check if this specific node can be unlocked
            return (
              <div key={i} className="flex items-center gap-2">
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                    isCompleted
                      ? 'border-[#7DDFC3]/40 bg-[#7DDFC3]/10 text-[#7DDFC3]'
                      : isCurrent
                      ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]'
                      : isLocked
                      ? 'border-[rgba(210,230,255,0.07)] bg-black/25 text-[#6E82A4]'
                      : 'border-[rgba(210,230,255,0.07)] text-[#8B9BB8]'
                  }`}
                  style={isCurrent ? { boxShadow: '0 0 12px rgba(200,169,110,0.3)' } : {}}
                >
                  {isCompleted && <CheckCircle2 size={14} />}
                  {isLocked && <Lock size={14} />}
                  {isCurrent && <Circle size={14} className="fill-[#A8DFFF]" />}
                  {node.label}
                  {isLocked && <span className="text-[9px] text-[#5A7094]">locked</span>}
                </div>
                {i < curriculum.length - 1 && <div className="text-[#5A7094]">→</div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Today's Routines + Finance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="y-panel p-5">
          <h3 className="text-sm font-semibold text-[#E6EEF8] mb-3">Today's Routines</h3>
          {todayRoutines.length === 0 ? (
            <p className="text-sm text-[#6E82A4] py-4">No routines scheduled for today.</p>
          ) : (
            <div className="space-y-2">
              {todayRoutines.slice(0, 5).map(r => {
                const done = r.completed_dates?.includes(today);
                return (
                  <div key={r.id} className="flex items-center gap-3 rounded-lg bg-black/25 px-3 py-2">
                    <div className={`h-2 w-2 rounded-full ${done ? 'bg-[#7DDFC3]' : 'bg-zinc-600'}`} />
                    <span className={`text-sm flex-1 ${done ? 'text-[#8B9BB8] line-through' : 'text-[#E6EEF8]'}`}>{r.title}</span>
                    <span className="text-xs text-[#8B9BB8]">{r.start_time}</span>
                  </div>
                );
              })}
              {todayRoutines.length > 5 && <p className="text-xs text-[#8B9BB8] pt-1">+{todayRoutines.length - 5} more</p>}
            </div>
          )}
        </div>

        <div className="y-panel p-5">
          <h3 className="text-sm font-semibold text-[#E6EEF8] mb-3">Finance Snapshot</h3>
          <div className="text-3xl font-bold text-[#F4F8FF]">{formatCurrency(balance, profile?.currency_symbol || 'रू')}</div>
          <p className="text-xs text-[#8B9BB8] mt-1">Current Balance</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-[#7DDFC3]/10 px-3 py-2">
              <div className="text-xs text-[#7DDFC3]">Income</div>
              <div className="text-sm font-semibold text-[#F7FBFF]">{formatCurrency(income, profile?.currency_symbol || 'रू')}</div>
            </div>
            <div className="rounded-lg bg-[#FF8A9A]/10 px-3 py-2">
              <div className="text-xs text-[#FF8A9A]">Expense</div>
              <div className="text-sm font-semibold text-[#F7FBFF]">{formatCurrency(expense, profile?.currency_symbol || 'रू')}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MiniStat icon={<Clock size={16} />} label="Focus Today" value={formatTime(todayFocusMin)} color="#FF8A9A" />
        <MiniStat icon={<Flame size={16} />} label="Diary Mood" value={todayDiary ? ['😢','😕','😐','🙂','😊'][todayDiary.mood-1] : '—'} color="#A8DFFF" />
        <MiniStat icon={<TrendingUp size={16} />} label="Diary Rating" value={todayDiary ? `${todayDiary.performance_rating}/5` : '—'} color="#7DDFC3" />
        <MiniStat icon={<BookOpen size={16} />} label="Total Papers" value={papers.length} color="#A8DFFF" />
      </div>
    </div>
  );
}

function LevelStat({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: `${color}15` }}>
        <span style={{ color }}>{icon}</span>
      </div>
      <div>
        <div className="text-xs text-[#8B9BB8]">{label}</div>
        <div className="text-sm font-bold text-[#F4F8FF]">{value}</div>
        {sub && <div className="text-[10px] text-[#6E82A4]">{sub}</div>}
      </div>
    </div>
  );
}

function MiniStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: React.ReactNode; color: string }) {
  return (
    <div className="rounded-xl border border-[rgba(210,230,255,0.07)] bg-[#10182A]/90 p-3">
      <div className="flex items-center gap-2 mb-1">
        <span style={{ color }}>{icon}</span>
        <span className="text-[10px] text-[#8B9BB8]">{label}</span>
      </div>
      <div className="text-lg font-bold text-[#F4F8FF]">{value}</div>
    </div>
  );
}
