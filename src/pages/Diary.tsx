import { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../contexts/AppContext';
import { getAll, addRecord, updateRecord, removeRecord } from '../lib/store';
import type { DiaryEntry, LifeNote } from '../lib/types';
import { formatDate, todayISO } from '../lib/utils';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { Plus, Edit2, Trash2, Pin, Search, BookHeart, StickyNote, Calendar, Save, Utensils, Droplets, Dumbbell, Footprints, Timer } from 'lucide-react';

type DiaryView = 'log' | 'notes';
type ActivityLogItem = { id: string; category: 'Gym' | 'Run' | 'Walk' | 'Cycling' | 'Sports' | 'Other'; muscle_group?: 'Chest' | 'Back' | 'Shoulders' | 'Biceps' | 'Triceps' | 'Legs' | 'Core' | 'Full body'; activity: string; duration_min: number; distance_km?: number; sets?: number; reps?: number; weight_kg?: number; notes?: string };
type FoodLogItem = { id: string; food: string; amount: number; unit: 'g' | 'ml' | 'portion'; grams: number; calories: number; protein: number; carbs: number; fat: number; fibre: number };

// Approximate values per 100 g/ml; actual values vary by brand and preparation.
const FOOD_DATA: Record<string, { label: string; unit: 'g' | 'ml'; kcal: number; protein: number; carbs: number; fat: number; fibre: number; portion: number }> = {
  egg: { label: 'Egg (whole)', unit: 'g', kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, fibre: 0, portion: 50 },
  chicken: { label: 'Chicken breast, cooked', unit: 'g', kcal: 165, protein: 31, carbs: 0, fat: 3.6, fibre: 0, portion: 100 },
  rice: { label: 'Rice, cooked', unit: 'g', kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fibre: 0.4, portion: 150 },
  milk: { label: 'Milk', unit: 'ml', kcal: 61, protein: 3.2, carbs: 4.8, fat: 3.3, fibre: 0, portion: 250 },
  banana: { label: 'Banana', unit: 'g', kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fibre: 2.6, portion: 118 },
  oats: { label: 'Oats, dry', unit: 'g', kcal: 389, protein: 16.9, carbs: 66.3, fat: 6.9, fibre: 10.6, portion: 40 },
  peanuts: { label: 'Peanuts', unit: 'g', kcal: 567, protein: 25.8, carbs: 16.1, fat: 49.2, fibre: 8.5, portion: 30 },
  roti: { label: 'Roti / chapati', unit: 'g', kcal: 297, protein: 9.8, carbs: 49.6, fat: 7.5, fibre: 10.7, portion: 40 },
  apple: { label: 'Apple', unit: 'g', kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fibre: 2.4, portion: 180 },
  potato: { label: 'Potato, boiled', unit: 'g', kcal: 87, protein: 1.9, carbs: 20.1, fat: 0.1, fibre: 1.8, portion: 150 },
};

const MOODS = ['😢', '😕', '😐', '🙂', '😊'];
const MOOD_LABELS = ['Terrible', 'Low', 'Okay', 'Good', 'Great'];
const MENTAL_TAGS = ['Focused', 'Tired', 'Motivated', 'Anxious', 'Calm', 'Stressed', 'Confident', 'Distracted', 'Grateful', 'Frustrated'];

export default function Diary() {
  const { refreshKey, refreshAll } = useApp();
  const [view, setView] = useState<DiaryView>('log');
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [notes, setNotes] = useState<LifeNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [noteModal, setNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<LifeNote | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'entry' | 'note'; id: string; name: string } | null>(null);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');

  const loadData = async () => {
    const [e, n] = await Promise.all([getAll<DiaryEntry>('diary_entries'), getAll<LifeNote>('life_notes')]);
    setEntries(e.sort((a,b) => b.date.localeCompare(a.date)));
    setNotes(n.sort((a,b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updated_at.localeCompare(a.updated_at)));
    setLoading(false);
  };

  useEffect(() => { loadData(); }, [refreshKey]);

  if (loading) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#A8DFFF] border-t-transparent" /></div>;
  }

  const todayEntry = entries.find(e => e.date === selectedDate);
  const noteCats = [...new Set(notes.map(n => n.category).filter(Boolean))];
  const filteredNotes = notes.filter(n => {
    if (filterCat !== 'all' && n.category !== filterCat) return false;
    if (search) {
      const s = search.toLowerCase();
      if (!n.title.toLowerCase().includes(s) && !n.content.toLowerCase().includes(s) && !n.tags.some(t => t.toLowerCase().includes(s))) return false;
    }
    return true;
  });

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'entry') await removeRecord('diary_entries', deleteTarget.id);
    else await removeRecord('life_notes', deleteTarget.id);
    setDeleteTarget(null);
    loadData();
    refreshAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="y-page-title">Diary</h1>
          <p className="text-sm text-[#8B9BB8] mt-1">Your thoughts, your journey</p>
        </div>
        {view === 'notes' && (
          <button onClick={() => { setEditingNote(null); setNoteModal(true); }} className="y-btn y-btn-primary flex items-center gap-2"><Plus size={18} /> Add Note</button>
        )}
      </div>

      <div className="flex gap-1 rounded-xl border border-[rgba(210,230,255,0.07)] bg-[#10182A]/90 p-1 w-fit">
        {(['log','notes'] as DiaryView[]).map(v => (
          <button key={v} onClick={() => setView(v)} className={`rounded-lg px-5 py-1.5 text-sm font-medium capitalize transition-colors ${view === v ? 'bg-[#A8DFFF] text-black' : 'text-[#9AADC8] hover:text-[#F7FBFF]'}`}>{v === 'log' ? 'Daily Log' : 'Life Notes'}</button>
        ))}
      </div>

      {view === 'log' && (
        <DailyLog
          entries={entries}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          todayEntry={todayEntry}
          onChanged={() => { loadData(); refreshAll(); }}
          onDelete={(entry: DiaryEntry) => setDeleteTarget({ type: 'entry', id: entry.id, name: entry.date })}
        />
      )}

      {view === 'notes' && (
        <div className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B9BB8]" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes..." className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#10182A]/90 pl-9 pr-4 py-2.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF]" />
            </div>
            {noteCats.length > 0 && (
              <select value={filterCat} onChange={e => setFilterCat(e.target.value)} className="rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#10182A]/90 px-3 py-2.5 text-sm text-[#F7FBFF] outline-none">
                <option value="all">All Categories</option>
                {noteCats.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
          </div>

          {filteredNotes.length === 0 ? (
            <EmptyState icon={<StickyNote size={36} />} message="No life notes yet. Capture your thoughts, ideas, and reflections." action={<button onClick={() => setNoteModal(true)} className="rounded-xl bg-[#A8DFFF] px-4 py-2 text-sm font-semibold text-black hover:bg-[#C9ECFF]">Add Note</button>} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredNotes.map(note => (
                <div key={note.id} className={`rounded-2xl border bg-[#10182A]/90 p-4 flex flex-col ${note.pinned ? 'border-[#A8DFFF]/40' : 'border-[rgba(210,230,255,0.07)]'}`}>
                  <div className="flex items-start gap-2 mb-2">
                    <h3 className="text-sm font-semibold text-[#F4F8FF] flex-1 line-clamp-2">{note.title}</h3>
                    {note.pinned && <Pin size={14} className="text-[#A8DFFF] fill-[#A8DFFF]" />}
                  </div>
                  <p className="text-xs text-[#9AADC8] flex-1 line-clamp-4 mb-3 whitespace-pre-wrap">{note.content}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap gap-1">
                      {note.category && <span className="rounded-md bg-[#162033] px-1.5 py-0.5 text-[10px] text-[#9AADC8]">{note.category}</span>}
                      {note.tags.slice(0, 2).map(t => <span key={t} className="rounded-md bg-[#A8DFFF]/10 px-1.5 py-0.5 text-[10px] text-[#A8DFFF]">#{t}</span>)}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => { setEditingNote(note); setNoteModal(true); }} className="text-[#8B9BB8] hover:text-[#E6EEF8]"><Edit2 size={13} /></button>
                      <button onClick={() => setDeleteTarget({ type: 'note', id: note.id, name: note.title })} className="text-[#8B9BB8] hover:text-[#FF8A9A]"><Trash2 size={13} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {noteModal && (
        <NoteModal open={noteModal} editing={editingNote} onClose={() => setNoteModal(false)} onSaved={() => { setNoteModal(false); loadData(); refreshAll(); }} />
      )}

      <ConfirmDialog open={!!deleteTarget} title="Confirm Delete" message={`Delete "${deleteTarget?.name}"? This cannot be undone.`} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}

function DailyLog({ entries, selectedDate, setSelectedDate, todayEntry, onChanged, onDelete }: any) {
  const [mood, setMood] = useState(todayEntry?.mood || 3);
  const [tags, setTags] = useState<string[]>(todayEntry?.mental_tags || []);
  const [rating, setRating] = useState(todayEntry?.performance_rating || 3);
  const [journal, setJournal] = useState(todayEntry?.journal_text || '');
  const [learned, setLearned] = useState(todayEntry?.learned || '');
  const [planned, setPlanned] = useState(todayEntry?.planned || '');
  const [foods, setFoods] = useState<FoodLogItem[]>(todayEntry?.nutrition_log?.foods || []);
  const [waterMl, setWaterMl] = useState<number>(todayEntry?.nutrition_log?.water_ml || 0);
  const [activities, setActivities] = useState<ActivityLogItem[]>(todayEntry?.activity_log || []);
  const [activityCategory, setActivityCategory] = useState<ActivityLogItem['category']>('Gym');
  const [activityName, setActivityName] = useState('Bench press');
  const [muscleGroup, setMuscleGroup] = useState<'Chest' | 'Back' | 'Shoulders' | 'Biceps' | 'Triceps' | 'Legs' | 'Core' | 'Full body'>('Chest');
  const [activityWeight, setActivityWeight] = useState('');
  const [activityDuration, setActivityDuration] = useState('45');
  const [activityDistance, setActivityDistance] = useState('');
  const [activitySets, setActivitySets] = useState('');
  const [activityReps, setActivityReps] = useState('');
  const [activityNotes, setActivityNotes] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [foodKey, setFoodKey] = useState('egg');
  const [foodAmount, setFoodAmount] = useState('2');
  const [foodUnit, setFoodUnit] = useState<'g' | 'ml' | 'portion'>('portion');
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const entryId = useRef(todayEntry?.id || null);
  const isSaving = useRef(false);

  // Reset form when date changes or entry changes
  useEffect(() => {
    setMood(todayEntry?.mood || 3);
    setTags(todayEntry?.mental_tags || []);
    setRating(todayEntry?.performance_rating || 3);
    setJournal(todayEntry?.journal_text || '');
    setLearned(todayEntry?.learned || '');
    setPlanned(todayEntry?.planned || '');
    setFoods(todayEntry?.nutrition_log?.foods || []);
    setWaterMl(todayEntry?.nutrition_log?.water_ml || 0);
    setActivities(todayEntry?.activity_log || []);
    entryId.current = todayEntry?.id || null;
    setDirty(false);
  }, [todayEntry?.id, selectedDate]);

  const doSave = useCallback(async () => {
    if (isSaving.current) return;
    // Don't save if nothing meaningful has been entered and no existing entry
    if (!journal && !learned && !planned && foods.length === 0 && waterMl === 0 && activities.length === 0 && mood === 3 && tags.length === 0 && rating === 3 && !entryId.current) {
      return;
    }
    isSaving.current = true;
    const data = { date: selectedDate, mood, mental_tags: tags, performance_rating: rating, journal_text: journal, learned, planned, nutrition_log: { foods, water_ml: waterMl }, activity_log: activities };
    try {
      if (entryId.current) {
        await updateRecord('diary_entries', entryId.current, data);
      } else {
        const rec = await addRecord('diary_entries', data);
        entryId.current = rec.id;
      }
      setSaved(true);
      setSaveError(false);
      setDirty(false);
      setTimeout(() => setSaved(false), 2000);
      onChanged();
    } catch (error) {
      console.error('[diary] Save failed:', error);
      setSaveError(true);
      setDirty(true);
    } finally {
      isSaving.current = false;
    }
  }, [selectedDate, mood, tags, rating, journal, learned, planned, foods, waterMl, activities, onChanged]);

  // Auto-save shortly after edits so entries are less likely to be lost
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      doSave();
    }, 3000);
    return () => clearTimeout(timer);
  }, [dirty, doSave]);

  // Save on unmount (when navigating away)
  useEffect(() => {
    return () => {
      if (dirty) {
        doSave();
      }
    };
  }, [dirty, doSave]);

  const markDirty = () => { if (!dirty) setDirty(true); setSaveError(false); };

  const addActivity = () => {
    const duration = Math.max(0, Number(activityDuration) || 0);
    if (!activityName.trim() || duration <= 0) return;
    const distance = activityDistance.trim() ? Math.max(0, Number(activityDistance) || 0) : undefined;
    const weight = activityWeight.trim() ? Math.max(0, Number(activityWeight) || 0) : undefined;
    setActivities(prev => [...prev, { id: crypto.randomUUID(), category: activityCategory, ...(activityCategory === 'Gym' ? { muscle_group: muscleGroup } : {}), activity: activityName.trim(), duration_min: duration, ...(distance !== undefined ? { distance_km: distance } : {}), ...(activitySets.trim() ? { sets: Number(activitySets) } : {}), ...(activityReps.trim() ? { reps: Number(activityReps) } : {}), ...(weight !== undefined ? { weight_kg: weight } : {}), ...(activityNotes.trim() ? { notes: activityNotes.trim() } : {}) }]);
    setActivityNotes(''); setActivityWeight('');
    markDirty();
  };
  const totalExerciseMinutes = activities.reduce((sum, item) => sum + item.duration_min, 0);
  const totalDistanceKm = activities.reduce((sum, item) => sum + (item.distance_km || 0), 0);
  const totalPushups = activities.reduce((sum, item) => /push[ -]?ups?/i.test(item.activity) ? sum + ((item.sets || 1) * (item.reps || 0)) : sum, 0);
  const changeDate = async (date: string) => { if (dirty) await doSave(); setSelectedDate(date); };

  const addFood = () => {
    const food = FOOD_DATA[foodKey];
    const amount = Math.max(0, Number(foodAmount));
    if (!food || !amount) return;
    const grams = foodUnit === 'portion' ? amount * food.portion : amount;
    const factor = grams / 100;
    setFoods(prev => [...prev, { id: crypto.randomUUID(), food: food.label, amount, unit: foodUnit, grams, calories: Math.round(food.kcal * factor), protein: Number((food.protein * factor).toFixed(1)), carbs: Number((food.carbs * factor).toFixed(1)), fat: Number((food.fat * factor).toFixed(1)), fibre: Number((food.fibre * factor).toFixed(1)) }]);
    markDirty();
  };
  const nutritionTotals = foods.reduce((t, f) => ({ calories: t.calories + f.calories, protein: t.protein + f.protein, carbs: t.carbs + f.carbs, fat: t.fat + f.fat, fibre: t.fibre + f.fibre }), { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 });

  const toggleTag = (tag: string) => {
    setTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
    markDirty();
  };

  // Mood calendar
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const entryMap: Record<string, DiaryEntry> = {};
  entries.forEach((e: DiaryEntry) => { entryMap[e.date] = e; });

  return (
    <div className="space-y-4">
      {/* Date selector + Save */}
      <div className="flex items-center gap-3 flex-wrap">
        <Calendar size={18} className="text-[#A8DFFF]" />
        <input type="date" value={selectedDate} onChange={e => { void changeDate(e.target.value); }} className="rounded-lg border border-[rgba(210,230,255,0.1)] bg-[#10182A]/90 px-3 py-1.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF]" />
        <button
          onClick={doSave}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            dirty ? 'bg-[#A8DFFF] text-black hover:bg-[#C9ECFF]' : 'bg-[#162033] text-[#8B9BB8]'
          }`}
        >
          <Save size={13} /> Save
        </button>
        {saved && <span className="text-xs text-[#7DDFC3]">Saved ✓</span>}
        {dirty && <span className="text-xs text-[#FF8A9A]">Unsaved changes</span>}
        {saveError && <span role="alert" className="text-xs text-[#FF8A9A]">Save failed — your changes are still pending. Tap Save to retry.</span>}
        {todayEntry && <button onClick={() => onDelete(todayEntry)} className="ml-auto text-xs text-[#8B9BB8] hover:text-[#FF8A9A]">Delete entry</button>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Mood + Tags + Rating */}
        <div className="y-panel p-5 space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-[#E6EEF8]">Mood</label>
            <div className="flex justify-between">
              {MOODS.map((emoji, i) => (
                <button key={i} onClick={() => { setMood(i + 1); markDirty(); }} className={`flex flex-col items-center gap-1 rounded-xl p-2 transition-all ${mood === i + 1 ? 'bg-[#A8DFFF]/10 scale-110' : ''}`}>
                  <span className="text-2xl">{emoji}</span>
                  <span className={`text-[9px] ${mood === i + 1 ? 'text-[#A8DFFF]' : 'text-[#6E82A4]'}`}>{MOOD_LABELS[i]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-[#E6EEF8]">Mental State</label>
            <div className="flex flex-wrap gap-1.5">
              {MENTAL_TAGS.map(tag => (
                <button key={tag} onClick={() => toggleTag(tag)} className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${tags.includes(tag) ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]' : 'border-[rgba(210,230,255,0.1)] text-[#8B9BB8]'}`}>{tag}</button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-[#E6EEF8]">Performance Rating</label>
            <div className="flex gap-1">
              {[1,2,3,4,5].map(n => (
                <button key={n} onClick={() => { setRating(n); markDirty(); }} className="text-2xl">
                  <span className={n <= rating ? 'text-[#A8DFFF]' : 'text-[#5A7094]'}>★</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Journal entries */}
        <div className="y-panel p-5 space-y-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Journal</label>
            <textarea value={journal} onChange={e => { setJournal(e.target.value); markDirty(); }} rows={4} placeholder="How was your day?" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] resize-none" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">What I Learned</label>
            <textarea value={learned} onChange={e => { setLearned(e.target.value); markDirty(); }} rows={2} placeholder="Today's key learning..." className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] resize-none" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">What I Planned</label>
            <textarea value={planned} onChange={e => { setPlanned(e.target.value); markDirty(); }} rows={2} placeholder="Tomorrow's plan..." className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] resize-none" />
          </div>
          <p className="text-[10px] text-[#6E82A4] text-right">Auto-saves after 3 seconds · Click Save to save now</p>
        </div>
      </div>

      {/* Food and hydration diary */}
      <section className="y-panel p-5 space-y-4">
        <div className="flex items-center gap-2"><Utensils size={18} className="text-[#A8DFFF]" /><h3 className="text-sm font-semibold text-[#E6EEF8]">Food & Nutrition</h3><span className="text-[10px] text-[#6E82A4]">Estimated values</span></div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[[ 'Calories', `${nutritionTotals.calories} kcal` ], ['Protein', `${nutritionTotals.protein.toFixed(1)} g`], ['Carbs', `${nutritionTotals.carbs.toFixed(1)} g`], ['Fat', `${nutritionTotals.fat.toFixed(1)} g`], ['Fibre', `${nutritionTotals.fibre.toFixed(1)} g`]].map(([label, value]) => <div key={label} className="rounded-xl bg-[#080B12] p-3"><p className="text-[10px] text-[#8B9BB8]">{label}</p><p className="text-sm font-semibold text-[#F4F8FF]">{value}</p></div>)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_100px_110px_auto] gap-2 items-end">
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Food</label><select value={foodKey} onChange={e => setFoodKey(e.target.value)} className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white">{Object.entries(FOOD_DATA).map(([key, f]) => <option key={key} value={key}>{f.label}</option>)}</select></div>
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Quantity</label><input type="number" min="0" step="0.1" value={foodAmount} onChange={e => setFoodAmount(e.target.value)} className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /></div>
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Measure</label><select value={foodUnit} onChange={e => setFoodUnit(e.target.value as 'g'|'ml'|'portion')} className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white"><option value="portion">Portion(s)</option><option value="g">Grams</option><option value="ml">Millilitres</option></select></div>
          <button onClick={addFood} className="y-btn y-btn-primary flex items-center justify-center gap-1"><Plus size={15}/> Add food</button>
        </div>
        {foods.length > 0 ? <div className="space-y-2">{foods.map(f => <div key={f.id} className="flex items-center gap-2 rounded-lg bg-[#080B12] p-3"><div className="min-w-0 flex-1"><p className="text-sm text-[#F4F8FF]">{f.food}</p><p className="text-[10px] text-[#8B9BB8]">{f.amount} {f.unit === 'portion' ? 'portion(s)' : f.unit} · {f.grams} g approx. · {f.calories} kcal · P {f.protein}g · C {f.carbs}g · F {f.fat}g · Fibre {f.fibre}g</p></div><button aria-label="Remove food" onClick={() => { setFoods(prev => prev.filter(x => x.id !== f.id)); markDirty(); }} className="text-[#8B9BB8] hover:text-[#FF8A9A]"><Trash2 size={15}/></button></div>)}</div> : <p className="text-xs text-[#6E82A4]">No food entries yet. Add your first food above.</p>}
        <div className="border-t border-white/10 pt-4 space-y-2">
          <div className="flex items-center gap-2"><Droplets size={17} className="text-[#A8DFFF]"/><span className="text-sm font-medium text-[#E6EEF8]">Water intake</span><span className="ml-auto text-sm font-semibold text-[#A8DFFF]">{(waterMl / 1000).toFixed(2)} L</span></div>
          <div className="flex flex-wrap gap-2"><button onClick={() => { setWaterMl(v => v + 250); markDirty(); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#D8E6F8]">+250 ml glass</button><button onClick={() => { setWaterMl(v => v + 500); markDirty(); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#D8E6F8]">+500 ml bottle</button><button onClick={() => { setWaterMl(v => Math.max(0, v - 250)); markDirty(); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#D8E6F8]">−250 ml</button><input aria-label="Water intake in millilitres" type="number" min="0" step="50" value={waterMl} onChange={e => { setWaterMl(Math.max(0, Number(e.target.value) || 0)); markDirty(); }} className="w-28 rounded-lg bg-[#080B12] border border-white/10 px-3 py-2 text-xs text-white" /></div>
        </div>
        <p className="text-[10px] text-[#6E82A4]">Food values are estimates. Select grams/ml for closer estimates; portion sizes are approximate. Water is tracked separately from calories.</p>
      </section>

      {/* Exercise and activity diary */}
      <section className="y-panel p-5 space-y-4">
        <div className="flex items-center gap-2"><Dumbbell size={18} className="text-[#A8DFFF]" /><h3 className="text-sm font-semibold text-[#E6EEF8]">Exercise & Activity</h3></div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-[#080B12] p-3"><p className="text-[10px] text-[#8B9BB8]">Activities</p><p className="text-sm font-semibold text-[#F4F8FF]">{activities.length}</p></div>
          <div className="rounded-xl bg-[#080B12] p-3"><p className="text-[10px] text-[#8B9BB8]">Total time</p><p className="text-sm font-semibold text-[#F4F8FF]">{totalExerciseMinutes} min</p></div>
          <div className="rounded-xl bg-[#080B12] p-3"><p className="text-[10px] text-[#8B9BB8]">Distance</p><p className="text-sm font-semibold text-[#F4F8FF]">{totalDistanceKm.toFixed(2)} km</p></div>
          <div className="rounded-xl bg-[#080B12] p-3"><p className="text-[10px] text-[#8B9BB8]">Push-ups</p><p className="text-sm font-semibold text-[#F4F8FF]">{totalPushups} reps</p></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Type</label><select value={activityCategory} onChange={e => setActivityCategory(e.target.value as ActivityLogItem['category'])} className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white">{['Gym','Run','Walk','Cycling','Sports','Other'].map(x => <option key={x}>{x}</option>)}</select></div>
          {activityCategory === 'Gym' && <div><label className="mb-1 block text-xs text-[#9AADC8]">Muscle group</label><select value={muscleGroup} onChange={e => setMuscleGroup(e.target.value as typeof muscleGroup)} className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white">{['Chest','Back','Shoulders','Biceps','Triceps','Legs','Core','Full body'].map(x => <option key={x}>{x}</option>)}</select></div>}
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Exercise / activity</label><input value={activityName} onChange={e => setActivityName(e.target.value)} placeholder="e.g. Bench press, squats, push-ups" className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /></div>
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Duration (minutes)</label><input type="number" min="1" value={activityDuration} onChange={e => setActivityDuration(e.target.value)} className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /></div>
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Distance (km, optional)</label><input type="number" min="0" step="0.01" value={activityDistance} onChange={e => setActivityDistance(e.target.value)} placeholder="e.g. 3.5" className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /></div>
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Sets (optional)</label><input type="number" min="0" value={activitySets} onChange={e => setActivitySets(e.target.value)} placeholder="e.g. 3" className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /></div>
          <div><label className="mb-1 block text-xs text-[#9AADC8]">Reps per set (optional)</label><input type="number" min="0" value={activityReps} onChange={e => setActivityReps(e.target.value)} placeholder="e.g. 12" className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /></div>
          {activityCategory === 'Gym' && <div><label className="mb-1 block text-xs text-[#9AADC8]">Weight (kg, optional)</label><input type="number" min="0" step="0.5" value={activityWeight} onChange={e => setActivityWeight(e.target.value)} placeholder="Bodyweight / leave blank" className="w-full rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /></div>}
        </div>
        <div className="flex flex-col sm:flex-row gap-2"><input value={activityNotes} onChange={e => setActivityNotes(e.target.value)} placeholder="Notes: exercises, weights used, how it felt..." className="min-w-0 flex-1 rounded-lg bg-[#080B12] border border-white/10 p-2.5 text-sm text-white" /><button onClick={addActivity} className="y-btn y-btn-primary flex items-center justify-center gap-1"><Plus size={15}/> Add activity</button></div>
        {activities.length ? <div className="space-y-2">{activities.map(item => <div key={item.id} className="flex items-start gap-2 rounded-lg bg-[#080B12] p-3"><div className="pt-0.5 text-[#A8DFFF]">{item.category === 'Run' || item.category === 'Walk' ? <Footprints size={16}/> : <Dumbbell size={16}/>}</div><div className="min-w-0 flex-1"><p className="text-sm font-medium text-[#F4F8FF]">{item.category}{item.muscle_group ? ` · ${item.muscle_group}` : ''} · {item.activity}</p><p className="text-[10px] text-[#8B9BB8] flex items-center gap-2 flex-wrap"><span><Timer size={11} className="inline"/> {item.duration_min} min</span>{item.distance_km !== undefined && <span>{item.distance_km} km</span>}{item.sets !== undefined && <span>{item.sets} sets</span>}{item.reps !== undefined && <span>{item.reps} reps/set</span>}{item.reps !== undefined && item.sets !== undefined && <span>{item.reps * item.sets} total reps</span>}{item.weight_kg !== undefined && <span>{item.weight_kg} kg</span>}</p>{item.notes && <p className="mt-1 text-xs text-[#9AADC8]">{item.notes}</p>}</div><button aria-label="Remove activity" onClick={() => { setActivities(prev => prev.filter(x => x.id !== item.id)); markDirty(); }} className="text-[#8B9BB8] hover:text-[#FF8A9A]"><Trash2 size={15}/></button></div>)}</div> : <p className="text-xs text-[#6E82A4]">No exercise recorded for this day yet.</p>}
        <p className="text-[10px] text-[#6E82A4]">Add each exercise separately, so you can log chest and back (or any other groups) on the same day. Record sets, reps and optional weight. For push-ups, enter sets and reps to total them automatically.</p>
      </section>

      {/* Mood Calendar */}
      <div className="y-panel p-5">
        <h3 className="text-sm font-semibold text-[#E6EEF8] mb-3">Mood Calendar — {now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
        <div className="grid grid-cols-7 gap-1 mb-1">
          {['S','M','T','W','T','F','S'].map((d, i) => <div key={i} className="text-center text-[10px] text-[#6E82A4] py-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
            const entry = entryMap[dateStr];
            const isToday = dateStr === todayISO();
            const isSelected = dateStr === selectedDate;
            return (
              <button
                key={day}
                onClick={() => { void changeDate(dateStr); }}
                className={`aspect-square rounded-lg flex flex-col items-center justify-center text-xs transition-all hover:ring-1 hover:ring-[#A8DFFF]/40 ${isSelected ? 'ring-2 ring-[#A8DFFF]' : isToday ? 'border border-[#A8DFFF]/40' : ''} ${entry ? '' : 'bg-black/20'}`}
                style={entry ? { background: `${['#FF8A9A','#FF8A9A','#8B9BB8','#7DDFC3','#A8DFFF'][entry.mood - 1]}20` } : {}}
              >
                <span className={isToday ? 'text-[#A8DFFF] font-bold' : 'text-[#8B9BB8]'}>{day}</span>
                {entry && <span className="text-sm leading-none">{MOODS[entry.mood - 1]}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NoteModal({ open, editing, onClose, onSaved }: any) {
  const [title, setTitle] = useState(editing?.title || '');
  const [content, setContent] = useState(editing?.content || '');
  const [category, setCategory] = useState(editing?.category || '');
  const [tagsStr, setTagsStr] = useState(editing?.tags?.join(', ') || '');
  const [pinned, setPinned] = useState(editing?.pinned || false);

  useEffect(() => {
    if (open) {
      setTitle(editing?.title || '');
      setContent(editing?.content || '');
      setCategory(editing?.category || '');
      setTagsStr(editing?.tags?.join(', ') || '');
      setPinned(editing?.pinned || false);
    }
  }, [open, editing]);

  const save = async () => {
    if (!title.trim()) return;
    const data = {
      title: title.trim(),
      content: content.trim(),
      category: category.trim(),
      tags: tagsStr.split(',').map((t: string) => t.trim()).filter(Boolean),
      pinned,
    };
    if (editing) await updateRecord('life_notes', editing.id, data);
    else await addRecord('life_notes', { ...data, created_at: new Date().toISOString() });
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Note' : 'Add Note'}>
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Title</label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Note title" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Content</label>
          <textarea value={content} onChange={e => setContent(e.target.value)} rows={6} placeholder="Write your thoughts..." className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] resize-none" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Category</label>
            <input value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g. Ideas" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Tags (comma-separated)</label>
            <input value={tagsStr} onChange={e => setTagsStr(e.target.value)} placeholder="tag1, tag2" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
        </div>
        <button onClick={() => setPinned(!pinned)} className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium ${pinned ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]' : 'border-[rgba(210,230,255,0.1)] text-[#9AADC8]'}`}>
          <Pin size={16} className={pinned ? 'fill-[#A8DFFF]' : ''} /> {pinned ? 'Pinned' : 'Pin note'}
        </button>
        <button onClick={save} disabled={!title.trim()} className="y-btn y-btn-primary w-full disabled:opacity-40">{editing ? 'Save Changes' : 'Add Note'}</button>
      </div>
    </Modal>
  );
}
