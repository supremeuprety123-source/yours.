import { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { getAll, addRecord, updateRecord, removeRecord, removeWithChildren } from '../lib/store';
import type { Paper, Chapter, Lesson, RevisionHistory, ConfidenceLevel } from '../lib/types';
import { chapterProgressScore, paperProgressScore, levelProgressScore, formatTime, formatDate } from '../lib/utils';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { Plus, Edit2, Trash2, Star, Clock, RotateCw, BookOpen, Award, CheckCircle2, Circle, ChevronRight, ArrowUp, ArrowDown, Target, FileText, Loader2 } from 'lucide-react';
import { getPaperBookLinks, getChapterPdfSet, getChapterBookPage, openBookSmart, openChapterBook } from '../lib/bookLinks';

export default function Study() {
  const { profile, refreshKey, refreshAll, registerBackHandler, activePage, goBackPage } = useApp();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [revisions, setRevisions] = useState<RevisionHistory[]>([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState<'list' | 'paper' | 'chapter'>('list');
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [busyChapterId, setBusyChapterId] = useState<string | null>(null);
  const [bookNotice, setBookNotice] = useState<string | null>(null);
  const isAndroidDevice = /Android/i.test(navigator.userAgent || '');

  // Chapter book button: on tablet this downloads the chapter PDF (units merged)
  // and offers it to the share sheet (pick xnotes to store it there permanently).
  const handleChapterBook = async (paper: Paper, ch: Chapter, idx?: number) => {
    setBookNotice(null);
    setBusyChapterId(ch.id);
    try {
      const result = await openChapterBook(paper, ch.name, idx);
      if (result === 'downloaded') {
        setBookNotice('PDF downloaded to this tablet (Downloads folder). Open that file from Downloads with xnotes (“Open with”) to save it into your xnotes library.');
      } else if (result === 'shared') {
        setBookNotice('Sent — if you chose xnotes, the PDF is now saved in your xnotes library for reading and writing.');
      }
    } catch {
      setBookNotice('Could not download the PDF just now. Please check your internet connection and try again.');
    } finally {
      setBusyChapterId(null);
    }
  };

  const [paperModal, setPaperModal] = useState(false);
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [chapterModal, setChapterModal] = useState(false);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [chapterPaperId, setChapterPaperId] = useState<string>('');
  const [lessonModal, setLessonModal] = useState(false);
  const [lessonChapterId, setLessonChapterId] = useState<string>('');
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; name: string } | null>(null);

  const loadData = async () => {
    const [p, c, l, r] = await Promise.all([
      getAll<Paper>('papers'),
      getAll<Chapter>('chapters'),
      getAll<Lesson>('lessons'),
      getAll<RevisionHistory>('revision_history'),
    ]);
    setPapers(p.sort((a, b) => a.number - b.number));
    setChapters(c.sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999)));
    setLessons(l.sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999)));
    setRevisions(r);
    setLoading(false);
  };

  useEffect(() => { loadData(); }, [refreshKey]);

  useEffect(() => {
    if (activePage !== 'study') return;
    registerBackHandler(() => {
      if (deleteTarget) { setDeleteTarget(null); return true; }
      if (lessonModal) { setLessonModal(false); return true; }
      if (chapterModal) { setChapterModal(false); return true; }
      if (paperModal) { setPaperModal(false); return true; }
      if (view === 'chapter') { setView('paper'); return true; }
      if (view === 'paper') { setView('list'); setSelectedPaperId(null); return true; }
      // At the Study root, Back returns to the previous main app section.
      goBackPage();
      return true;
    });
    return () => registerBackHandler(null);
  }, [activePage, view, deleteTarget, lessonModal, chapterModal, paperModal, registerBackHandler, goBackPage]);

  // ── Reorder helpers ──────────────────────────────────────────
  const reorderChapters = async (paperId: string, fromIdx: number, toIdx: number) => {
    const paperChaps = chapters
      .filter(c => c.paper_id === paperId)
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
    const reordered = [...paperChaps];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    // assign new sort_order values 1..n
    await Promise.all(reordered.map((ch, i) => updateRecord('chapters', ch.id, { sort_order: i + 1 })));
    await loadData();
  };

  const reorderLessons = async (chapterId: string, fromIdx: number, toIdx: number) => {
    const chLess = lessons
      .filter(l => l.chapter_id === chapterId)
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
    const reordered = [...chLess];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    await Promise.all(reordered.map((l, i) => updateRecord('lessons', l.id, { sort_order: i + 1 })));
    await loadData();
  };
  // ────────────────────────────────────────────────────────────

  const levelPapers = papers.filter(p => p.level === profile?.ca_level);
  const levelScore = levelProgressScore(levelPapers, chapters);
  const selectedPaper = papers.find(p => p.id === selectedPaperId);
  const selectedChapter = chapters.find(c => c.id === selectedChapterId);

  if (loading) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#A8DFFF] border-t-transparent" /></div>;
  }

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'paper') {
      await removeWithChildren('papers', deleteTarget.id, [
        { table: 'chapters', fk: 'paper_id', grandChildren: [{ table: 'lessons', fk: 'chapter_id' }, { table: 'revision_history', fk: 'chapter_id' }] },
      ]);
      if (selectedPaperId === deleteTarget.id) { setSelectedPaperId(null); setView('list'); }
    } else if (deleteTarget.type === 'chapter') {
      await removeWithChildren('chapters', deleteTarget.id, [
        { table: 'lessons', fk: 'chapter_id' },
        { table: 'revision_history', fk: 'chapter_id' },
      ]);
      if (selectedChapterId === deleteTarget.id) { setSelectedChapterId(null); setView('paper'); }
    } else {
      await removeRecord(deleteTarget.type === 'lesson' ? 'lessons' : 'papers', deleteTarget.id);
    }
    setDeleteTarget(null);
    loadData();
    refreshAll();
  };

  // ─── CHAPTER DETAIL VIEW ───
  if (view === 'chapter' && selectedChapter) {
    const chLessons = lessons
      .filter(l => l.chapter_id === selectedChapter.id)
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
    const chRevisions = revisions
      .filter(r => r.chapter_id === selectedChapter.id)
      .sort((a, b) => b.revised_at.localeCompare(a.revised_at));
    const chScore = chapterProgressScore(selectedChapter);

    return (
      <div className="space-y-5">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => setView('list')} className="text-[#8B9BB8] hover:text-[#E6EEF8]">Study</button>
          <ChevronRight size={14} className="text-[#5A7094]" />
          <button onClick={() => setView('paper')} className="text-[#8B9BB8] hover:text-[#E6EEF8]">{selectedPaper?.name || 'Paper'}</button>
          <ChevronRight size={14} className="text-[#5A7094]" />
          <span className="text-[#E6EEF8]">{selectedChapter.name}</span>
        </div>

        {bookNotice && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-[#A8DFFF]/30 bg-[#A8DFFF]/10 px-4 py-3 text-sm text-[#E6EEF8]">
            <span>{bookNotice}</span>
            <button onClick={() => setBookNotice(null)} className="shrink-0 text-[#8B9BB8] hover:text-white" aria-label="Dismiss">✕</button>
          </div>
        )}

        {/* Chapter Header */}
        <div className="y-panel p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                  selectedChapter.status === 'completed' ? 'bg-[#7DDFC3]/10 text-[#7DDFC3]' :
                  selectedChapter.status === 'in_progress' ? 'bg-[#FF8A9A]/10 text-[#FF8A9A]' :
                  'bg-[#162033] text-[#8B9BB8]'
                }`}>{selectedChapter.status.replace('_', ' ')}</span>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={12} className={i < selectedChapter.difficulty ? 'fill-[#A8DFFF] text-[#A8DFFF]' : 'text-[#5A7094]'} />
                  ))}
                </div>
              </div>
              <h2 className="text-xl font-bold text-[#F4F8FF]">{selectedChapter.name}</h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="text-2xl font-bold text-[#A8DFFF]">{chScore}%</div>
                <div className="text-[10px] text-[#8B9BB8]">progress</div>
              </div>
              {selectedPaper && getChapterBookPage(selectedPaper, selectedChapter.name) && (
                <button
                  onClick={() => {
                    const sibs = chapters
                      .filter(c => c.paper_id === selectedPaper.id)
                      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
                    void handleChapterBook(selectedPaper, selectedChapter, sibs.findIndex(c => c.id === selectedChapter.id));
                  }}
                  disabled={busyChapterId === selectedChapter.id}
                  title={getChapterPdfSet(selectedPaper, selectedChapter.name) ? 'Chapter PDF — on tablet: download & send to xnotes' : 'Open ICAI book page'}
                  className="rounded-lg p-2 text-[#A8DFFF] hover:bg-[#A8DFFF]/10 bg-[#A8DFFF]/10 disabled:opacity-60"
                >{busyChapterId === selectedChapter.id ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}</button>
              )}
              <button onClick={() => { setEditingChapter(selectedChapter); setChapterModal(true); }} className="rounded-lg p-2 text-[#8B9BB8] hover:text-[#E6EEF8] hover:bg-[#162033]"><Edit2 size={16} /></button>
              <button onClick={() => setDeleteTarget({ type: 'chapter', id: selectedChapter.id, name: selectedChapter.name })} className="rounded-lg p-2 text-[#8B9BB8] hover:text-[#FF8A9A] hover:bg-[#162033]"><Trash2 size={16} /></button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            <ChapterStat icon={<Circle size={14} />} label="Completion" value={`${selectedChapter.completion}%`} color="#A8DFFF" />
            <ChapterStat icon={<Clock size={14} />} label="Time Spent" value={formatTime(selectedChapter.time_spent)} color="#FF8A9A" />
            <ChapterStat icon={<RotateCw size={14} />} label="Revisions" value={selectedChapter.revision_count} color="#7DDFC3" />
            <ChapterStat icon={<Award size={14} />} label="Marks" value={selectedChapter.marks_total > 0 ? `${selectedChapter.marks_obtained}/${selectedChapter.marks_total}` : '—'} color="#A8DFFF" />
          </div>

          {/* Confidence + Phase tracking */}
          <div className="mt-4 rounded-xl border border-[rgba(210,230,255,0.07)] bg-black/25 p-3 space-y-3">
            <div>
              <div className="text-[10px] font-medium text-[#8B9BB8] mb-1.5">Confidence (after revision)</div>
              <div className="flex gap-2">
                {([
                  { key: 'red' as ConfidenceLevel, label: '🔴 Weak', color: '#FF8A9A' },
                  { key: 'yellow' as ConfidenceLevel, label: '🟡 OK', color: '#F5C451' },
                  { key: 'green' as ConfidenceLevel, label: '🟢 Solid', color: '#7DDFC3' },
                ]).map(c => (
                  <button
                    key={String(c.key)}
                    onClick={async () => {
                      const next = selectedChapter.confidence === c.key ? null : c.key;
                      await updateRecord('chapters', selectedChapter.id, { confidence: next });
                      loadData(); refreshAll();
                    }}
                    className={`flex-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition-all ${
                      selectedChapter.confidence === c.key
                        ? 'border-current bg-opacity-10'
                        : 'border-[rgba(210,230,255,0.1)] text-[#8B9BB8]'
                    }`}
                    style={selectedChapter.confidence === c.key ? { borderColor: c.color, color: c.color, background: c.color + '15' } : {}}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  await updateRecord('chapters', selectedChapter.id, { phase1_done: !selectedChapter.phase1_done });
                  loadData(); refreshAll();
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium ${
                  selectedChapter.phase1_done
                    ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]'
                    : 'border-[rgba(210,230,255,0.1)] text-[#8B9BB8]'
                }`}
              >
                {selectedChapter.phase1_done ? <CheckCircle2 size={12} /> : <Circle size={12} />} Phase 1
              </button>
              <button
                onClick={async () => {
                  await updateRecord('chapters', selectedChapter.id, { phase2_done: !selectedChapter.phase2_done });
                  loadData(); refreshAll();
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium ${
                  selectedChapter.phase2_done
                    ? 'border-[#7DDFC3] bg-[#7DDFC3]/10 text-[#7DDFC3]'
                    : 'border-[rgba(210,230,255,0.1)] text-[#8B9BB8]'
                }`}
              >
                {selectedChapter.phase2_done ? <CheckCircle2 size={12} /> : <Circle size={12} />} Phase 2
              </button>
            </div>
            {selectedChapter.phase1_done && selectedChapter.phase2_done && selectedChapter.confidence === 'green' && (
              <div className="flex items-center gap-1.5 text-[11px] text-[#7DDFC3]">
                <Target size={12} /> Exam-ready
              </div>
            )}
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#8B9BB8]">Completion</span>
              <span className="text-[#A8DFFF] font-medium">{selectedChapter.completion}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#162033] overflow-hidden">
              <div className="h-full bg-[#A8DFFF] rounded-full transition-all" style={{ width: `${selectedChapter.completion}%` }} />
            </div>
          </div>

          {selectedChapter.last_revised && (
            <div className="mt-3 text-xs text-[#8B9BB8]">Last revised: {formatDate(selectedChapter.last_revised)}</div>
          )}
          {selectedChapter.notes && (
            <div className="mt-4 rounded-xl bg-black/25 p-3">
              <div className="text-xs font-medium text-[#8B9BB8] mb-1">Notes</div>
              <p className="text-sm text-[#9AADC8] whitespace-pre-wrap">{selectedChapter.notes}</p>
            </div>
          )}
        </div>

        {/* Lessons */}
        <div className="y-panel p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-[#E6EEF8]">Lessons ({chLessons.length})</h3>
            <button onClick={() => { setLessonChapterId(selectedChapter.id); setLessonModal(true); }} className="flex items-center gap-1 text-xs text-[#A8DFFF] hover:underline"><Plus size={14} /> Add Lesson</button>
          </div>
          {chLessons.length === 0 ? (
            <p className="text-sm text-[#6E82A4] py-3">No lessons yet. Add your first lesson for this chapter.</p>
          ) : (
            <div className="space-y-2">
              {chLessons.map((l, idx) => (
                <div key={l.id} className="rounded-xl border border-[rgba(210,230,255,0.05)] bg-black/20 px-4 py-3">
                  <div className="flex items-center gap-3">
                    {/* Up/Down reorder buttons */}
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        disabled={idx === 0}
                        onClick={() => reorderLessons(selectedChapter.id, idx, idx - 1)}
                        className="rounded p-0.5 text-[#6E82A4] hover:text-[#A8DFFF] disabled:opacity-20 disabled:cursor-not-allowed"
                      ><ArrowUp size={12} /></button>
                      <button
                        disabled={idx === chLessons.length - 1}
                        onClick={() => reorderLessons(selectedChapter.id, idx, idx + 1)}
                        className="rounded p-0.5 text-[#6E82A4] hover:text-[#A8DFFF] disabled:opacity-20 disabled:cursor-not-allowed"
                      ><ArrowDown size={12} /></button>
                    </div>

                    <div className={`flex h-7 w-7 items-center justify-center rounded-full shrink-0 ${l.completion >= 100 ? 'bg-[#7DDFC3]/10' : l.completion > 0 ? 'bg-[#FF8A9A]/10' : 'bg-[#162033]'}`}>
                      {l.completion >= 100
                        ? <CheckCircle2 size={15} className="text-[#7DDFC3]" />
                        : <span className="text-[10px] font-bold text-[#8B9BB8]">{idx + 1}</span>
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-[#F7FBFF]">{l.name}</div>
                      <div className="text-xs text-[#8B9BB8]">{l.completion}% complete · {formatTime(l.time_spent)}</div>
                    </div>
                    <div className="w-20 h-1.5 rounded-full bg-[#162033] overflow-hidden">
                      <div className={`h-full rounded-full ${l.completion >= 100 ? 'bg-[#7DDFC3]' : 'bg-[#FF8A9A]'}`} style={{ width: `${l.completion}%` }} />
                    </div>
                    <button onClick={() => { setEditingLesson(l); setLessonModal(true); }} className="text-[#8B9BB8] hover:text-[#E6EEF8]"><Edit2 size={14} /></button>
                    <button onClick={() => setDeleteTarget({ type: 'lesson', id: l.id, name: l.name })} className="text-[#6E82A4] hover:text-[#FF8A9A]"><Trash2 size={14} /></button>
                  </div>
                  {l.notes && (
                    <div className="mt-2 ml-10 rounded-lg bg-[#162033]/30 p-2 text-xs text-[#9AADC8] whitespace-pre-wrap">{l.notes}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Revision History */}
        <div className="y-panel p-5">
          <h3 className="text-sm font-semibold text-[#E6EEF8] mb-3">Revision History ({chRevisions.length})</h3>
          {chRevisions.length === 0 ? (
            <p className="text-sm text-[#6E82A4] py-3">No revisions recorded yet.</p>
          ) : (
            <div className="space-y-1.5">
              {chRevisions.map((r, i) => (
                <div key={r.id} className="flex items-center gap-3 rounded-lg bg-black/25 px-3 py-2">
                  <span className="text-xs text-[#6E82A4] w-6">#{chRevisions.length - i}</span>
                  <RotateCw size={12} className="text-[#7DDFC3]" />
                  <span className="text-sm text-[#E6EEF8]">{formatDate(r.revised_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {chapterModal && (
          <ChapterModal open={chapterModal} editing={editingChapter} paperId={editingChapter?.paper_id || chapterPaperId} onClose={() => setChapterModal(false)} onSaved={() => { setChapterModal(false); loadData(); refreshAll(); }} />
        )}
        {lessonModal && (
          <LessonModal open={lessonModal} editing={editingLesson} chapterId={editingLesson?.chapter_id || lessonChapterId} onClose={() => { setLessonModal(false); setEditingLesson(null); }} onSaved={() => { setLessonModal(false); setEditingLesson(null); loadData(); refreshAll(); }} />
        )}
        <ConfirmDialog open={!!deleteTarget} title="Confirm Delete" message={`Delete "${deleteTarget?.name}"? This cannot be undone.`} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
      </div>
    );
  }

  // ─── PAPER DETAIL VIEW ───
  if (view === 'paper' && selectedPaper) {
    const paperChapters = chapters
      .filter(c => c.paper_id === selectedPaper.id)
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
    const score = paperProgressScore(paperChapters);

    return (
      <div className="space-y-5">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => setView('list')} className="text-[#8B9BB8] hover:text-[#E6EEF8]">Study</button>
          <ChevronRight size={14} className="text-[#5A7094]" />
          <span className="text-[#E6EEF8]">{selectedPaper.name}</span>
        </div>

        {/* Paper Header */}
        <div className="y-panel p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="rounded-md bg-[#A8DFFF]/10 px-2 py-0.5 text-xs font-medium text-[#A8DFFF]">Paper {selectedPaper.number}</span>
                {selectedPaper.group && <span className="rounded-md bg-[#162033] px-2 py-0.5 text-xs text-[#9AADC8]">{selectedPaper.group}</span>}
              </div>
              <h2 className="text-xl font-bold text-[#F4F8FF]">{selectedPaper.name}</h2>
              <p className="text-xs text-[#8B9BB8] mt-1">ICAI CA {selectedPaper.level} · {paperChapters.length} chapters · {formatTime(paperChapters.reduce((s, c) => s + c.time_spent, 0))}</p>
              {getPaperBookLinks(selectedPaper).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {getPaperBookLinks(selectedPaper).map((b) => (
                    <button
                      key={b.url}
                      onClick={() => openBookSmart(b.url)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#A8DFFF]/10 px-2.5 py-1.5 text-xs font-medium text-[#A8DFFF] hover:bg-[#A8DFFF]/20 transition-colors"
                    >
                      <FileText size={13} /> {b.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="text-2xl font-bold text-[#A8DFFF]">{score}%</div>
                <div className="text-[10px] text-[#8B9BB8]">progress</div>
              </div>
              <button onClick={() => { setEditingPaper(selectedPaper); setPaperModal(true); }} className="rounded-lg p-2 text-[#8B9BB8] hover:text-[#E6EEF8] hover:bg-[#162033]"><Edit2 size={16} /></button>
              <button onClick={() => setDeleteTarget({ type: 'paper', id: selectedPaper.id, name: selectedPaper.name })} className="rounded-lg p-2 text-[#8B9BB8] hover:text-[#FF8A9A] hover:bg-[#162033]"><Trash2 size={16} /></button>
            </div>
          </div>
        </div>

        {isAndroidDevice && getPaperBookLinks(selectedPaper).length > 0 && (
          <p className="text-xs text-[#8B9BB8]">
            📱 <span className="font-medium text-[#A8DFFF]">Tablet tip:</span> tap 📄 on a chapter → choose <span className="font-medium text-[#E6EEF8]">xnotes</span> in the share sheet.
            The chapter PDF (all units merged into one file) is then saved inside your xnotes library.
          </p>
        )}
        {bookNotice && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-[#A8DFFF]/30 bg-[#A8DFFF]/10 px-4 py-3 text-sm text-[#E6EEF8]">
            <span>{bookNotice}</span>
            <button onClick={() => setBookNotice(null)} className="shrink-0 text-[#8B9BB8] hover:text-white" aria-label="Dismiss">✕</button>
          </div>
        )}

        {/* Chapters */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-[#E6EEF8]">Chapters</h3>
            <button onClick={() => { setEditingChapter(null); setChapterPaperId(selectedPaper.id); setChapterModal(true); }} className="flex items-center gap-1.5 rounded-xl bg-[#A8DFFF] px-3 py-2 text-sm font-semibold text-black hover:bg-[#C9ECFF]"><Plus size={16} /> Add Chapter</button>
          </div>
          {paperChapters.length === 0 ? (
            <EmptyState icon={<BookOpen size={36} />} message="No chapters yet. Add your first chapter to start tracking progress." />
          ) : (
            <div className="space-y-2">
              {paperChapters.map((ch, idx) => {
                const chScore = chapterProgressScore(ch);
                return (
                  <div key={ch.id} className="flex items-center gap-2">
                    {/* Up/Down reorder buttons */}
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        disabled={idx === 0}
                        onClick={() => reorderChapters(selectedPaper.id, idx, idx - 1)}
                        className="rounded p-1 text-[#6E82A4] hover:text-[#A8DFFF] disabled:opacity-20 disabled:cursor-not-allowed"
                      ><ArrowUp size={14} /></button>
                      <button
                        disabled={idx === paperChapters.length - 1}
                        onClick={() => reorderChapters(selectedPaper.id, idx, idx + 1)}
                        className="rounded p-1 text-[#6E82A4] hover:text-[#A8DFFF] disabled:opacity-20 disabled:cursor-not-allowed"
                      ><ArrowDown size={14} /></button>
                    </div>

                    <button
                      onClick={() => { setSelectedChapterId(ch.id); setView('chapter'); }}
                      className="flex-1 flex items-center gap-3 y-panel px-5 py-4 hover:border-[#A8DFFF]/30 hover:bg-black/20 transition-all text-left"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#162033] text-xs font-bold text-[#9AADC8] shrink-0">
                        {idx + 1}
                      </div>
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                        ch.status === 'completed' ? 'bg-[#7DDFC3]/10' : ch.status === 'in_progress' ? 'bg-[#FF8A9A]/10' : 'bg-[#162033]'
                      }`}>
                        {ch.status === 'completed' ? <CheckCircle2 size={18} className="text-[#7DDFC3]" /> : <BookOpen size={18} className="text-[#8B9BB8]" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[#F7FBFF]">{ch.name}</div>
                        <div className="flex items-center gap-3 mt-0.5 text-[10px] text-[#8B9BB8]">
                          <span className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }).map((_, i) => <Star key={i} size={8} className={i < ch.difficulty ? 'fill-[#A8DFFF] text-[#A8DFFF]' : 'text-[#5A7094]'} />)}
                          </span>
                          <span>{ch.completion}%</span>
                          <span>{ch.revision_count} rev</span>
                          <span>{formatTime(ch.time_spent)}</span>
                          <span className={`px-1.5 rounded ${ch.status === 'completed' ? 'text-[#7DDFC3]' : ch.status === 'in_progress' ? 'text-[#FF8A9A]' : 'text-[#8B9BB8]'}`}>{ch.status.replace('_', ' ')}</span>
                          {ch.confidence === 'red' && <span className="text-[10px]">🔴</span>}
                          {ch.confidence === 'yellow' && <span className="text-[10px]">🟡</span>}
                          {ch.confidence === 'green' && <span className="text-[10px]">🟢</span>}
                          {ch.phase1_done && <span className="text-[9px] text-[#A8DFFF]">P1</span>}
                          {ch.phase2_done && <span className="text-[9px] text-[#7DDFC3]">P2</span>}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-lg font-bold text-[#A8DFFF]">{chScore}%</div>
                      </div>
                      <ChevronRight size={18} className="text-[#5A7094] shrink-0" />
                    </button>

                    {/* Open ICAI book / chapter PDF (tablet: download → send to xnotes) */}
                    {getChapterBookPage(selectedPaper, ch.name) && (
                      <button
                        onClick={(e) => { e.stopPropagation(); void handleChapterBook(selectedPaper, ch, idx); }}
                        disabled={busyChapterId === ch.id}
                        title={getChapterPdfSet(selectedPaper, ch.name, idx) ? 'Chapter PDF — on tablet: download & send to xnotes' : 'Open ICAI book page'}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#A8DFFF]/10 text-[#A8DFFF] hover:bg-[#A8DFFF]/20 transition-colors disabled:opacity-60"
                      >
                        {busyChapterId === ch.id ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {paperModal && (
          <PaperModal open={paperModal} editing={editingPaper} level={profile?.ca_level || 'Foundation'} onClose={() => setPaperModal(false)} onSaved={() => { setPaperModal(false); loadData(); refreshAll(); }} />
        )}
        {chapterModal && (
          <ChapterModal open={chapterModal} editing={editingChapter} paperId={chapterPaperId || editingChapter?.paper_id || ''} onClose={() => setChapterModal(false)} onSaved={() => { setChapterModal(false); loadData(); refreshAll(); }} />
        )}
        <ConfirmDialog open={!!deleteTarget} title="Confirm Delete" message={`Delete "${deleteTarget?.name}"? This will also delete all chapters and lessons inside. This cannot be undone.`} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
      </div>
    );
  }

  // ─── PAPER LIST VIEW ───
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="y-page-title">Study</h1>
          <p className="text-sm text-[#8B9BB8] mt-1">ICAI CA {profile?.ca_level} · Level progress: <span className="text-[#A8DFFF] font-semibold">{levelScore}%</span></p>
        </div>
        <button onClick={() => { setEditingPaper(null); setPaperModal(true); }} className="y-btn y-btn-primary flex items-center gap-2 transition-colors">
          <Plus size={18} /> Add Paper
        </button>
      </div>

      {levelPapers.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={40} />}
          message="No papers yet. Add your first ICAI CA paper to start tracking."
          action={<button onClick={() => setPaperModal(true)} className="rounded-xl bg-[#A8DFFF] px-4 py-2 text-sm font-semibold text-black hover:bg-[#C9ECFF]">Add Paper</button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {levelPapers.map(paper => {
            const paperChapters = chapters
              .filter(c => c.paper_id === paper.id)
              .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
            const score = paperProgressScore(paperChapters);
            const completed = paperChapters.filter(c => c.status === 'completed').length;
            const bookLinks = getPaperBookLinks(paper);
            return (
              <button
                key={paper.id}
                onClick={() => { setSelectedPaperId(paper.id); setView('paper'); }}
                className="text-left y-panel p-5 hover:border-[#A8DFFF]/30 hover:bg-black/20 transition-all"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="rounded-md bg-[#A8DFFF]/10 px-2 py-0.5 text-xs font-medium text-[#A8DFFF]">P{paper.number}</span>
                      {paper.group && <span className="rounded-md bg-[#162033] px-2 py-0.5 text-xs text-[#9AADC8]">{paper.group}</span>}
                    </div>
                    <h3 className="text-sm font-semibold text-[#F4F8FF]">{paper.name}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-[#A8DFFF]">{score}%</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#8B9BB8]">
                  <span className="flex items-center gap-1"><BookOpen size={12} /> {paperChapters.length} chapters</span>
                  <span className="flex items-center gap-1"><CheckCircle2 size={12} /> {completed} done</span>
                  <span className="flex items-center gap-1"><Clock size={12} /> {formatTime(paperChapters.reduce((s, c) => s + c.time_spent, 0))}</span>
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-[#162033] overflow-hidden">
                  <div className="h-full bg-[#A8DFFF] rounded-full transition-all" style={{ width: `${score}%` }} />
                </div>
                {bookLinks.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {bookLinks.map((b) => (
                      <span
                        key={b.url}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); openBookSmart(b.url); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); openBookSmart(b.url); } }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#A8DFFF]/10 px-2.5 py-1.5 text-xs font-medium text-[#A8DFFF] hover:bg-[#A8DFFF]/20 cursor-pointer"
                      >
                        <FileText size={13} /> {b.label}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {paperModal && (
        <PaperModal open={paperModal} editing={editingPaper} level={profile?.ca_level || 'Foundation'} onClose={() => setPaperModal(false)} onSaved={() => { setPaperModal(false); loadData(); refreshAll(); }} />
      )}
      {chapterModal && (
        <ChapterModal open={chapterModal} editing={editingChapter} paperId={chapterPaperId || editingChapter?.paper_id || ''} onClose={() => setChapterModal(false)} onSaved={() => { setChapterModal(false); loadData(); refreshAll(); }} />
      )}
      {lessonModal && (
        <LessonModal open={lessonModal} editing={editingLesson} chapterId={editingLesson?.chapter_id || lessonChapterId} onClose={() => { setLessonModal(false); setEditingLesson(null); }} onSaved={() => { setLessonModal(false); setEditingLesson(null); loadData(); refreshAll(); }} />
      )}
      <ConfirmDialog open={!!deleteTarget} title="Confirm Delete" message={`Delete "${deleteTarget?.name}"? This cannot be undone.`} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}

function ChapterStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: React.ReactNode; color: string }) {
  return (
    <div className="rounded-xl bg-black/25 p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <span style={{ color }}>{icon}</span>
        <span className="text-[10px] text-[#8B9BB8]">{label}</span>
      </div>
      <div className="text-sm font-bold text-[#F4F8FF]">{value}</div>
    </div>
  );
}

function PaperModal({ open, editing, level, onClose, onSaved }: { open: boolean; editing: Paper | null; level: string; onClose: () => void; onSaved: () => void }) {
  const [number, setNumber] = useState(editing?.number || 1);
  const [name, setName] = useState(editing?.name || '');
  const [grp, setGrp] = useState<string>(editing?.group || 'G1');

  useEffect(() => {
    if (open) {
      setNumber(editing?.number || 1);
      setName(editing?.name || '');
      setGrp(editing?.group || (level === 'Foundation' ? '' : 'G1'));
    }
  }, [open, editing, level]);

  const save = async () => {
    if (!name.trim()) return;
    if (editing) {
      await updateRecord('papers', editing.id, { number, name: name.trim(), group: grp });
    } else {
      await addRecord('papers', { number, name: name.trim(), level: level as any, group: grp, created_at: new Date().toISOString() });
    }
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Paper' : 'Add Paper'}>
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Paper Number</label>
          <input type="number" min={1} value={number} onChange={e => setNumber(+e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Paper Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Principles of Accounting" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>
        {level !== 'Foundation' && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Group</label>
            <div className="grid grid-cols-2 gap-2">
              {['G1', 'G2'].map(g => (
                <button key={g} onClick={() => setGrp(g)} className={`rounded-xl border px-3 py-2 text-sm font-medium ${grp === g ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]' : 'border-[rgba(210,230,255,0.1)] text-[#9AADC8]'}`}>{g}</button>
              ))}
            </div>
          </div>
        )}
        <button onClick={save} disabled={!name.trim()} className="y-btn y-btn-primary w-full disabled:opacity-40">{editing ? 'Save Changes' : 'Add Paper'}</button>
      </div>
    </Modal>
  );
}

function ChapterModal({ open, editing, paperId, onClose, onSaved }: { open: boolean; editing: Chapter | null; paperId: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(editing?.name || '');
  const [difficulty, setDifficulty] = useState(editing?.difficulty || 3);
  const [status, setStatus] = useState(editing?.status || 'not_started');
  const [completion, setCompletion] = useState(editing?.completion || 0);
  const [timeSpent, setTimeSpent] = useState(editing?.time_spent || 0);
  const [revisionCount, setRevisionCount] = useState(editing?.revision_count || 0);
  const [marksObtained, setMarksObtained] = useState(editing?.marks_obtained || 0);
  const [marksTotal, setMarksTotal] = useState(editing?.marks_total || 0);
  const [notes, setNotes] = useState(editing?.notes || '');

  useEffect(() => {
    if (open) {
      setName(editing?.name || '');
      setDifficulty(editing?.difficulty || 3);
      setStatus(editing?.status || 'not_started');
      setCompletion(editing?.completion || 0);
      setTimeSpent(editing?.time_spent || 0);
      setRevisionCount(editing?.revision_count || 0);
      setMarksObtained(editing?.marks_obtained || 0);
      setMarksTotal(editing?.marks_total || 0);
      setNotes(editing?.notes || '');
    }
  }, [open, editing]);

  const save = async () => {
    if (!name.trim()) return;
    const data = {
      paper_id: paperId, name: name.trim(), difficulty, status, completion,
      time_spent: timeSpent, revision_count: revisionCount,
      marks_obtained: marksObtained, marks_total: marksTotal,
      notes, last_revised: editing?.last_revised || null,
    };
    if (editing) {
      await updateRecord('chapters', editing.id, data);
    } else {
      await addRecord('chapters', { ...data, created_at: new Date().toISOString() });
    }
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Chapter' : 'Add Chapter'}>
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Chapter Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Partnership Accounts" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Difficulty</label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} onClick={() => setDifficulty(n)} className="p-1">
                <Star size={22} className={n <= difficulty ? 'fill-[#A8DFFF] text-[#A8DFFF]' : 'text-[#5A7094]'} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Status</label>
          <div className="grid grid-cols-3 gap-2">
            {(['not_started', 'in_progress', 'completed'] as const).map(s => (
              <button key={s} onClick={() => setStatus(s)} className={`rounded-xl border px-3 py-2 text-xs font-medium capitalize ${status === s ? 'border-[#A8DFFF] bg-[#A8DFFF]/10 text-[#A8DFFF]' : 'border-[rgba(210,230,255,0.1)] text-[#9AADC8]'}`}>{s.replace('_', ' ')}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Completion: {completion}%</label>
          <input type="range" min={0} max={100} value={completion} onChange={e => setCompletion(+e.target.value)} className="w-full accent-[#A8DFFF]" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Time Spent (min)</label>
            <input type="number" value={timeSpent} onChange={e => setTimeSpent(+e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Revisions</label>
            <div className="flex items-center gap-2">
              <button onClick={() => setRevisionCount(Math.max(0, revisionCount - 1))} className="rounded-lg border border-[rgba(210,230,255,0.1)] px-3 py-2 text-[#E6EEF8]">-</button>
              <span className="flex-1 text-center text-[#F4F8FF]">{revisionCount}</span>
              <button onClick={() => setRevisionCount(revisionCount + 1)} className="rounded-lg border border-[rgba(210,230,255,0.1)] px-3 py-2 text-[#E6EEF8]">+</button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Marks Obtained</label>
            <input type="number" value={marksObtained} onChange={e => setMarksObtained(+e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Marks Total</label>
            <input type="number" value={marksTotal} onChange={e => setMarksTotal(+e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-3 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Notes</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Chapter notes..." className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF] resize-none" />
        </div>
        <button onClick={save} disabled={!name.trim()} className="y-btn y-btn-primary w-full disabled:opacity-40">{editing ? 'Save Changes' : 'Add Chapter'}</button>
      </div>
    </Modal>
  );
}

function LessonModal({ open, editing, chapterId, onClose, onSaved }: { open: boolean; editing: Lesson | null; chapterId: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [completion, setCompletion] = useState(0);
  const [timeSpent, setTimeSpent] = useState(0);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setName(editing?.name || '');
      setCompletion(editing?.completion || 0);
      setTimeSpent(editing?.time_spent || 0);
      setNotes(editing?.notes || '');
    }
  }, [open, editing]);

  const save = async () => {
    if (!name.trim()) return;
    if (editing) {
      await updateRecord('lessons', editing.id, { name: name.trim(), completion, time_spent: timeSpent, notes });
    } else {
      await addRecord('lessons', { chapter_id: chapterId, name: name.trim(), completion, time_spent: timeSpent, notes, created_at: new Date().toISOString() });
    }
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Lesson' : 'Add Lesson'} maxWidth="max-w-md">
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Lesson Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Goodwill Valuation" className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Completion: {completion}%</label>
          <input type="range" min={0} max={100} value={completion} onChange={e => setCompletion(+e.target.value)} className="w-full accent-[#A8DFFF]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Time Spent (minutes)</label>
          <input type="number" min={0} value={timeSpent} onChange={e => setTimeSpent(+e.target.value)} className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-[#F4F8FF] outline-none focus:border-[#A8DFFF]" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#E6EEF8]">Notes</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Lesson notes..." className="w-full rounded-xl border border-[rgba(210,230,255,0.1)] bg-[#080B12] px-4 py-2.5 text-sm text-[#F7FBFF] outline-none focus:border-[#A8DFFF] resize-none" />
        </div>
        <button onClick={save} disabled={!name.trim()} className="y-btn y-btn-primary w-full disabled:opacity-40">{editing ? 'Save Changes' : 'Add Lesson'}</button>
      </div>
    </Modal>
  );
}