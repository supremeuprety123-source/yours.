import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, FileText, Search } from 'lucide-react';
import { DESCRIPTIVE_PYQ, type DescriptivePyqQuestion } from '../data/descriptivePyq';
import { useApp } from '../contexts/AppContext';
import PastPaperLibrary from '../components/PastPaperLibrary';

const PAPERS = [
  { id: 'found-p1', label: 'Paper 1 · Accounting' },
  { id: 'found-p2', label: 'Paper 2 · Business Laws' },
];

export default function PyqViewer() {
  const { profile } = useApp();
  const level = profile?.ca_level || 'Foundation';
  const [paperId, setPaperId] = useState('found-p1');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const questions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DESCRIPTIVE_PYQ.filter((item) => item.paper_id === paperId).filter((item) =>
      q === '' ||
      item.question.toLowerCase().includes(q) ||
      item.chapter.toLowerCase().includes(q) ||
      item.topic.toLowerCase().includes(q) ||
      item.question_number.toLowerCase().includes(q),
    );
  }, [paperId, query]);

  const toggle = (id: string) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

  if (level === 'Intermediate') return <PastPaperLibrary />;
  if (level === 'Final') return <div className="mx-auto max-w-4xl p-6"><div className="y-panel rounded-2xl p-8 text-center"><h1 className="text-2xl font-semibold text-[#203b55]">CA Final PYQ Library</h1><p className="mt-3 text-sm text-[#627b96]">No Final-level papers have been added yet. Other CA levels are kept separate and will not appear here.</p></div></div>;

  const renderCard = (item: DescriptivePyqQuestion) => {
    const isOpen = !!open[item.id];
    const hasAnswer = item.answer_outline.trim().length > 0;
    return (
      <div key={item.id} className="y-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-700">Q{item.question_number}</span>
          <span className="rounded-lg bg-slate-500/10 px-2.5 py-1 text-xs font-medium text-[#627b96]">{item.chapter}</span>
          <span className="rounded-lg bg-slate-500/10 px-2.5 py-1 text-xs font-medium text-[#627b96]">{item.topic}</span>
          {item.marks !== null && <span className="ml-auto text-xs font-medium text-[#627b96]">{item.marks} marks</span>}
        </div>
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#203b55]">{item.question}</p>
        <button
          type="button"
          onClick={() => toggle(item.id)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-sky-500/10 px-3.5 py-2 text-sm font-semibold text-sky-700"
        >
          {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {isOpen ? 'Hide answer outline' : 'Show answer outline'}
        </button>
        {isOpen && (
          <div className="mt-4 rounded-xl bg-sky-500/5 p-4">
            {hasAnswer ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#33475e]">{item.answer_outline}</p>
            ) : (
              <p className="text-sm text-[#627b96]">
                Suggested-answer outline for this question has not been extracted yet (it sits beyond the fetched pages of the ICAI suggested answers). The question itself is complete — check the official PDF in Past Paper Library.
              </p>
            )}
            {item.verification_status !== 'verified' && (
              <p className="mt-2 text-xs font-medium text-amber-600">
                {item.verification_status === 'matched'
                  ? 'Status: matched to the suggested answer, but still flagged for manual review.'
                  : 'Status: answer pending verification against ICAI suggested answers.'}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#627b96]">CA Foundation · September 2026</p>
        <h1 className="mt-1 text-3xl font-semibold text-[#203b55]">PYQ Papers</h1>
        <p className="mt-2 text-sm text-[#627b96]">
          Previous-year descriptive questions (Papers 1–2) extracted from the official ICAI question papers, with answer outlines from the ICAI suggested answers where available.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PAPERS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPaperId(p.id)}
            className={`y-panel rounded-2xl p-5 text-left ${paperId === p.id ? 'ring-2 ring-sky-500/60' : ''}`}
          >
            <FileText className="text-sky-600" size={24} />
            <h2 className="mt-3 font-semibold text-[#203b55]">{p.label}</h2>
            <p className="mt-1 text-sm text-[#627b96]">
              {DESCRIPTIVE_PYQ.filter((i) => i.paper_id === p.id).length} questions · Sep 2026 session
            </p>
          </button>
        ))}
      </div>

      <div className="y-panel flex items-center gap-3 rounded-2xl px-4 py-3">
        <Search size={18} className="shrink-0 text-[#627b96]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions, chapters or topics…"
          className="w-full bg-transparent text-sm text-[#203b55] outline-none placeholder:text-[#93a7bd]"
        />
      </div>

      <p className="flex items-center gap-2 text-sm text-[#627b96]">
        <BookOpen size={16} />
        {questions.length} question{questions.length === 1 ? '' : 's'} shown
      </p>

      {questions.length === 0 ? (
        <div className="y-panel rounded-2xl p-8 text-center text-sm text-[#627b96]">No questions match your search.</div>
      ) : (
        <div className="space-y-3">{questions.map(renderCard)}</div>
      )}
    </div>
  );
}
