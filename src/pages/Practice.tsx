import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, BookOpen, CheckCircle2, Clock3, FileText, Flag, RotateCcw, Target, Timer, Trophy, XCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { addRecord, getAll } from '../lib/store';
import type { Paper, PracticeAttempt, PracticeAnswer, Chapter } from '../lib/types';
import { PRACTICE_QUESTIONS, type PracticeQuestion, type PracticeLevel } from '../data/practiceQuestions';
import PastPaperLibrary from '../components/PastPaperLibrary';

type Mode = 'chapter' | 'mock' | 'saved';
type Screen = 'home' | 'setup' | 'exam' | 'result' | 'papers';
const LEGACY_SAVED_KEY = 'yours_practice_bookmarks_v2';
const LEGACY_IMPORTANT_KEY = 'yours_practice_important_v2';
const LEGACY_MISTAKES_KEY = 'yours_practice_mistakes_v2';
const LEVELS: PracticeLevel[] = ['Foundation', 'Intermediate', 'Final'];
const scopedKey = (kind: string, level: PracticeLevel) => `yours_practice_${kind}_${level.toLowerCase()}_v3`;
const readScopedIds = (kind: string, level: PracticeLevel, legacyKey: string) => {
  const key = scopedKey(kind, level);
  try {
    if (localStorage.getItem(key) !== null) return readIds(key);
    if (level !== 'Foundation' && level !== 'Intermediate') return [];
    return readIds(legacyKey).filter(id => {
      const question = PRACTICE_QUESTIONS.find(item => item.id === id);
      return question ? question.level === level : level === 'Foundation';
    });
  } catch { return []; }
};
const readAllLevelIds = (kind: string, legacyKey: string) => Object.fromEntries(LEVELS.map(level => [level, readScopedIds(kind, level, legacyKey)])) as Record<PracticeLevel, string[]>;
const saveAllLevelIds = (kind: string, values: Record<PracticeLevel, string[]>) => {
  try { LEVELS.forEach(level => localStorage.setItem(scopedKey(kind, level), JSON.stringify(values[level] || []))); } catch { /* local storage may be unavailable */ }
};
const isCorrectOption = (question: PracticeQuestion, option: string) => (question.accepted_options || [question.correct_option]).includes(option);
const correctOptionLabel = (question: PracticeQuestion) => (question.accepted_options || [question.correct_option]).join(' / ');
const fmt = (s:number) => { const v=Math.max(0,s); return `${Math.floor(v/60).toString().padStart(2,'0')}:${(v%60).toString().padStart(2,'0')}`; };
const shuffle = <T,>(items:T[]) => [...items].sort(() => Math.random() - .5);
const readIds = (key:string):string[] => { try { const v=JSON.parse(localStorage.getItem(key)||'[]'); return Array.isArray(v)?v:[]; } catch { return []; } };
const subjectKey = (name:string) => {
  const n=name.toLowerCase();
  if(n.includes('account')) return 'account';
  if(n.includes('law')) return 'law';
  if(n.includes('quant') || n.includes('aptitude')) return 'qa';
  if(n.includes('economic')) return 'eco';
  return n;
};
const matchesPaper = (q:PracticeQuestion,p:Paper) => {
  const key=subjectKey(p.name);
  return key==='account' ? /account/i.test(q.subject) : key==='law' ? /law/i.test(q.subject) : key==='qa' ? /quantitative|aptitude/i.test(q.subject) : key==='eco' ? /economic/i.test(q.subject) : q.paper_id===p.id;
};
// Cloud chapter names and bank chapter names differ (syllabus renames / wording variants).
// Match by alias map first, then token-subset equality on normalized names.
const chapterTokens=(s:string)=>s.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!['and','of','the','in','to'].includes(w));
const normChapter=(s:string)=>[...chapterTokens(s)].sort().join(' ');
const CHAPTER_ALIASES=new Map<string,string>();
[['Mathematics of Finance','Time Value of Money'],['Basic Applications of Differential and Integral Calculus in Business and Economics','Basic Calculus'],['Blood Relations','Logical Reasoning'],['Direction Sense Test','Logical Reasoning'],['Number Series, Coding and Decoding and Odd Man Out','Logical Reasoning'],['Seating Arrangements','Logical Reasoning'],['Measures of Central Tendency and Dispersion','Statistical Description of Data'],['Nature & Scope of Business Economics','Introduction to Business Economics'],['Indian Economy','Economic Development']].forEach(([cloud,bank])=>CHAPTER_ALIASES.set(normChapter(cloud),bank));
const matchesChapterName=(bankChapter:string,selected:string)=>{
  if(!selected||selected==='__all__')return false;
  if(bankChapter===selected)return true;
  if(CHAPTER_ALIASES.get(normChapter(selected))===bankChapter)return true;
  const a=new Set(chapterTokens(bankChapter));const b=new Set(chapterTokens(selected));
  return [...a].every(w=>b.has(w))||[...b].every(w=>a.has(w));
};
export default function Practice() {
  const { profile, registerBackHandler, activePage, refreshKey } = useApp();
  const level=(profile?.ca_level || 'Foundation') as PracticeLevel;
  const [papers,setPapers]=useState<Paper[]>([]);
  const [chapters,setChapters]=useState<Chapter[]>([]);
  const [attempts,setAttempts]=useState<PracticeAttempt[]>([]);
  const [mode,setMode]=useState<Mode>('chapter');
  const [savedFilter,setSavedFilter]=useState<'revision'|'important'|'mistakes'>('revision');
  const [screen,setScreen]=useState<Screen>('home');
  const [paperId,setPaperId]=useState('');
  const [chapterName,setChapterName]=useState('');
  const [autoPractice,setAutoPractice]=useState(true);
  const [questions,setQuestions]=useState<PracticeQuestion[]>([]);
  const [index,setIndex]=useState(0);
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [checked,setChecked]=useState<Record<string,boolean>>({});
  const [flags,setFlags]=useState<string[]>([]);
  const [revisionByLevel,setRevisionByLevel]=useState<Record<PracticeLevel,string[]>>(()=>readAllLevelIds('bookmarks',LEGACY_SAVED_KEY));
  const [importantByLevel,setImportantByLevel]=useState<Record<PracticeLevel,string[]>>(()=>readAllLevelIds('important',LEGACY_IMPORTANT_KEY));
  const [mistakesByLevel,setMistakesByLevel]=useState<Record<PracticeLevel,string[]>>(()=>readAllLevelIds('mistakes',LEGACY_MISTAKES_KEY));
  const revision=revisionByLevel[level]||[];
  const important=importantByLevel[level]||[];
  const mistakes=mistakesByLevel[level]||[];
  const setRevision=(next:React.SetStateAction<string[]>)=>setRevisionByLevel(prev=>({...prev,[level]:typeof next==='function'?next(prev[level]||[]):next}));
  const setImportant=(next:React.SetStateAction<string[]>)=>setImportantByLevel(prev=>({...prev,[level]:typeof next==='function'?next(prev[level]||[]):next}));
  const setMistakes=(next:React.SetStateAction<string[]>)=>setMistakesByLevel(prev=>({...prev,[level]:typeof next==='function'?next(prev[level]||[]):next}));
  const [questionSeconds,setQuestionSeconds]=useState(0);
  const [questionTimes,setQuestionTimes]=useState<Record<string,number>>({});
  const [examSeconds,setExamSeconds]=useState(0);
  const [practiceSeconds,setPracticeSeconds]=useState(0);
  const [saving,setSaving]=useState(false);
  const [submitted,setSubmitted]=useState<PracticeAttempt|null>(null);
  const [loading,setLoading]=useState(true);
  const [startedAt,setStartedAt]=useState('');
  const question=questions[index];
  const levelAttempts=attempts.filter(a=>a.level===level);
  const selectedPaper=papers.find(p=>p.id===paperId && p.level===level);
  const levelPapers=papers.filter(p=>p.level===level).sort((a,b)=>a.number-b.number);
  const bankForPaper=PRACTICE_QUESTIONS.filter(q=>q.level===level && selectedPaper && matchesPaper(q,selectedPaper));
  const mockBankForPaper=bankForPaper.filter(q=>q.source_type!=='practice_example'&&!q.exclude_from_mock);
  const chapterChoices=useMemo(()=>{
    if(!selectedPaper) return [];
    const saved=chapters.filter(c=>c.paper_id===selectedPaper.id).map(c=>c.name);
    return [...new Set([...saved,...bankForPaper.map(q=>q.chapter)])];
  },[chapters,selectedPaper,bankForPaper]);
  const currentPool=mode==='saved'
    ? PRACTICE_QUESTIONS.filter(q=>q.level===level && (savedFilter==='revision'?revision.includes(q.id):savedFilter==='important'?important.includes(q.id):mistakes.includes(q.id)))
    : bankForPaper;
  const chapterPool=chapterName==='__all__'?bankForPaper:bankForPaper.filter(q=>matchesChapterName(q.chapter,chapterName));
  const attempted=Object.keys(answers).length;
  const currentIsChecked=!!checked[question?.id];
  const currentCorrect=question ? isCorrectOption(question,answers[question.id]||'') : false;
  const isMock=mode==='mock';
  const timeLimit=level==='Foundation' && selectedPaper && selectedPaper.number>=3 ? 2*60*60 : 3*60*60;

  useEffect(()=>{ (async()=>{ const [p,c,a]=await Promise.all([getAll<Paper>('papers'),getAll<Chapter>('chapters'),getAll<PracticeAttempt>('practice_attempts')]); setPapers(p.sort((x,y)=>x.number-y.number));setChapters(c);setAttempts(a.sort((x,y)=>y.started_at.localeCompare(x.started_at)));setLoading(false); })(); },[refreshKey]);
  useEffect(()=>{ if(screen!=='exam') return; const id=window.setInterval(()=>{setQuestionSeconds(v=>v+1);setPracticeSeconds(v=>v+1);if(isMock)setExamSeconds(v=>Math.max(0,v-1));},1000);return()=>window.clearInterval(id); },[screen,isMock]);
  useEffect(()=>{saveAllLevelIds('bookmarks',revisionByLevel);},[revisionByLevel]);
  useEffect(()=>{saveAllLevelIds('important',importantByLevel);},[importantByLevel]);
  useEffect(()=>{saveAllLevelIds('mistakes',mistakesByLevel);},[mistakesByLevel]);
  useEffect(()=>{setScreen('home');setPaperId('');setChapterName('');setQuestions([]);setSubmitted(null);},[level]);
  useEffect(()=>{
    if(activePage!=='practice') return;
    registerBackHandler(()=>{
      if(screen==='exam'){setScreen('setup');return true;}
      if(screen==='papers'){setScreen('home');return true;}
      if(screen==='result'){setScreen('home');return true;}
      if(screen==='setup'){setScreen('home');return true;}
      return false;
    });
    return ()=>registerBackHandler(null);
  },[activePage,screen,registerBackHandler]);

  const begin=()=>{
    const pool=mode==='saved'?currentPool:mode==='chapter'?chapterPool:mockBankForPaper;
    const ordered=mode==='mock'?shuffle(pool):pool;
    if(!ordered.length)return;
    setQuestions(ordered);setAnswers({});setChecked({});setFlags([]);setQuestionTimes({});setIndex(0);setQuestionSeconds(0);setPracticeSeconds(0);setExamSeconds(timeLimit);
    setStartedAt(new Date().toISOString());setSubmitted(null);setScreen('exam');
  };
  const toggleId=(setter:React.Dispatch<React.SetStateAction<string[]>>,id:string)=>setter(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  const selectAnswer=(option:string)=>{
    if(checked[question.id])return;
    setAnswers(prev=>({...prev,[question.id]:option}));
    if(!isMock && autoPractice) {
      setChecked(prev=>({...prev,[question.id]:true}));
      if(!isCorrectOption(question,option))setMistakes(prev=>prev.includes(question.id)?prev:[...prev,question.id]);
    }
  };
  const submitAnswer=()=>{
    if(!question || !answers[question.id])return;
    setChecked(prev=>({...prev,[question.id]:true}));
    if(!isCorrectOption(question,answers[question.id]))setMistakes(prev=>prev.includes(question.id)?prev:[...prev,question.id]);
  };
  const move=(next:number)=>{if(question)setQuestionTimes(prev=>({...prev,[question.id]:(prev[question.id]||0)+questionSeconds}));setIndex(Math.max(0,Math.min(questions.length-1,next)));setQuestionSeconds(0);};
  const finish=async()=>{
    if(!profile?.id||saving)return;
    setSaving(true);
    const now=new Date().toISOString();
    const response:PracticeAnswer[]=questions.map(q=>({question_id:q.id,selected_option:answers[q.id]||null,is_correct:answers[q.id]?isCorrectOption(q,answers[q.id]):null,time_spent_seconds:(questionTimes[q.id]||0)+(q.id===question?.id?questionSeconds:0),flagged:flags.includes(q.id)}));
    const right=response.filter(a=>a.is_correct).length,done=response.filter(a=>a.selected_option).length;
    const wrongQuestionIds=response.filter(a=>a.is_correct===false).map(a=>a.question_id);
    if(wrongQuestionIds.length)setMistakes(prev=>Array.from(new Set([...prev,...wrongQuestionIds])));
    const matchedChapter = mode === 'chapter' ? chapters.find(c => c.paper_id === paperId && (c.name===chapterName||normChapter(c.name)===normChapter(chapterName)||CHAPTER_ALIASES.get(normChapter(c.name))===chapterName||CHAPTER_ALIASES.get(normChapter(chapterName))===c.name)) : undefined;
    const attempt=await addRecord<PracticeAttempt>('practice_attempts',{user_id:profile.id,mode:mode==='saved'?'chapter':mode,level,paper_id:paperId||null,chapter_id:matchedChapter?.id || null,question_count:questions.length,answers:response,score:right,correct_count:right,wrong_count:done-right,skipped_count:questions.length-done,duration_seconds:practiceSeconds,started_at:startedAt,submitted_at:now,created_at:now});
    setSubmitted(attempt);setScreen('result');setSaving(false);
    const all=await getAll<PracticeAttempt>('practice_attempts');setAttempts(all.sort((a,b)=>b.started_at.localeCompare(a.started_at)));
  };
  useEffect(()=>{ if(screen==='exam'&&isMock&&examSeconds===0&&questions.length>0&&!saving) void finish(); },[screen,isMock,examSeconds,questions.length,saving]);

  if(loading)return <div className="flex justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#A8DFFF] border-t-transparent"/></div>;
  if(screen==='papers')return <PastPaperLibrary onBack={()=>setScreen('setup')}/>;
  if(screen==='exam'&&question)return <div className="mx-auto max-w-5xl space-y-4 pb-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><button onClick={()=>setScreen('setup')} className="flex items-center gap-2 text-sm text-[#627b96]"><ArrowLeft size={16}/> Exit {isMock?'mock':'practice'}</button><div className="flex items-center gap-3 text-sm"><span className="flex items-center gap-2 rounded-xl border border-current/10 px-3 py-2 text-[#247fbd]"><Timer size={15}/>{isMock?'Exam remaining':'Question'} {fmt(isMock?examSeconds:questionSeconds)}</span>{isMock&&<span className="text-xs text-[#627b96]">Question {fmt(questionSeconds)}</span>}</div></div>
    <div className="y-panel rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-[.16em] text-[#627b96]">{isMock?'ICAI-style mock exam':'Chapter practice'} · CA {level}</p><h1 className="mt-1 text-xl font-semibold text-[#203b55]">{selectedPaper?.name||'Saved questions'}</h1><p className="mt-1 text-xs text-[#627b96]">{question.chapter} · {question.topic}</p></div><span className="rounded-full bg-[#A8DFFF]/20 px-3 py-1.5 text-xs font-bold text-[#247fbd]">{index+1} / {questions.length}</span></div>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-300/40"><div className="h-full rounded-full bg-[#159bd6]" style={{width:`${(index+1)/questions.length*100}%`}}/></div>
      <div className="mt-6 flex flex-wrap items-center gap-2"><button onClick={()=>toggleId(setRevision,question.id)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs ${revision.includes(question.id)?'border-sky-500 bg-sky-500/10 text-sky-600':'border-current/15 text-[#627b96]'}`}><Bookmark size={14}/> Revision</button><button onClick={()=>toggleId(setImportant,question.id)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs ${important.includes(question.id)?'border-amber-500 bg-amber-500/10 text-amber-600':'border-current/15 text-[#627b96]'}`}><Flag size={14}/> Important</button>{question.source_type==='practice_example'&&<span className="rounded-lg bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-700">Practice example · not an ICAI PYQ</span>}<span className="ml-auto text-xs text-[#627b96]">{question.difficulty==='Unrated'?'Difficulty not rated':question.difficulty}</span></div>
      {question.verification_note&&<div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs leading-relaxed text-[#8b6b35]">Verification note: {question.verification_note}</div>}
      <h2 className="mt-6 text-lg font-semibold leading-relaxed text-[#203b55]">{question.question}</h2>
      <div className="mt-5 grid gap-3">{question.options.map(o=><button key={o.id} onClick={()=>selectAnswer(o.id)} disabled={!!checked[question.id]||isMock&&!!answers[question.id]} className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${answers[question.id]===o.id?'border-sky-500 bg-sky-500/10 text-[#174d73]':'border-current/15 bg-white/50 text-[#294863] hover:border-sky-400'} `}><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-current/20 text-xs font-bold">{o.id}</span><span className="pt-0.5 text-sm leading-relaxed">{o.text}</span></button>)}</div>
      {isMock?<p className="mt-4 text-xs text-[#627b96]">Mock mode: answers are not revealed until you submit the paper.</p>:<div className="mt-5 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-xs text-[#627b96]"><input type="checkbox" checked={autoPractice} onChange={e=>setAutoPractice(e.target.checked)}/> Auto-check when I choose an option</label>{!currentIsChecked&&<button onClick={submitAnswer} disabled={!answers[question.id]} className="rounded-xl bg-[#087fbd] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">Submit answer</button>}</div>}
      {!isMock&&currentIsChecked&&<div className={`mt-5 rounded-2xl border p-4 ${currentCorrect?'border-emerald-500/30 bg-emerald-500/10':'border-rose-500/30 bg-rose-500/10'}`}><div className="flex items-center gap-2 font-semibold">{currentCorrect?<CheckCircle2 size={18} className="text-emerald-600"/>:<XCircle size={18} className="text-rose-600"/>}<span className={currentCorrect?'text-emerald-700':'text-rose-700'}>{currentCorrect?'Correct answer':'Not quite — review this answer'}</span></div><p className="mt-2 text-sm font-semibold text-[#203b55]">Correct option: {correctOptionLabel(question)}</p><p className="mt-2 text-sm leading-relaxed text-[#294863]">{question.explanation}</p></div>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-current/10 pt-4"><button onClick={()=>toggleId(setFlags,question.id)} className="text-xs text-[#627b96]">{flags.includes(question.id)?'Unmark for review':'Mark for review'}</button><div className="flex gap-2"><button disabled={index===0} onClick={()=>move(index-1)} className="rounded-xl border border-current/15 px-4 py-2 text-sm text-[#294863] disabled:opacity-30"><ArrowLeft size={15}/></button>{index===questions.length-1?<button onClick={finish} disabled={saving} className="rounded-xl bg-[#087fbd] px-5 py-2 text-sm font-bold text-white disabled:opacity-40">{saving?'Saving…':'Submit paper'}</button>:<button onClick={()=>move(index+1)} className="flex items-center gap-2 rounded-xl bg-[#087fbd] px-4 py-2 text-sm font-semibold text-white">Next <ArrowRight size={15}/></button>}</div></div>
    </div>
    {isMock&&<div className="y-panel rounded-2xl p-4"><p className="mb-3 text-sm font-semibold text-[#203b55]">Question paper navigator</p><div className="flex flex-wrap gap-2">{questions.map((q,i)=><button key={q.id} onClick={()=>move(i)} className={`h-9 w-9 rounded-lg text-xs font-bold ${i===index?'bg-sky-600 text-white':answers[q.id]?'bg-emerald-500/15 text-emerald-700':'bg-slate-400/15 text-[#627b96]'}`}>{i+1}</button>)}</div><p className="mt-3 text-xs text-[#627b96]">{attempted} answered · {questions.length-attempted} unanswered</p></div>}
  </div>;

  if(screen==='result'&&submitted)return <div className="mx-auto max-w-4xl space-y-5 pb-8"><button onClick={()=>setScreen('home')} className="flex items-center gap-2 text-sm text-[#627b96]"><ArrowLeft size={16}/> Practice home</button><div className="y-panel rounded-3xl p-6"><div className="flex items-center gap-3"><Trophy className="text-sky-600"/><div><p className="text-xs uppercase tracking-widest text-[#627b96]">Session complete</p><h1 className="text-2xl font-semibold text-[#203b55]">Your result</h1></div></div><div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Score',`${submitted.score}/${submitted.question_count}`],['Correct',String(submitted.correct_count)],['Wrong',String(submitted.wrong_count)],['Skipped',String(submitted.skipped_count)]].map(([k,v])=><div key={k} className="rounded-2xl bg-sky-500/5 p-4"><p className="text-xs text-[#627b96]">{k}</p><p className="mt-1 text-2xl font-semibold text-[#203b55]">{v}</p></div>)}</div><p className="mt-4 text-sm text-[#627b96]">Time taken: {fmt(submitted.duration_seconds)} · Attempt saved.</p></div><div className="y-panel rounded-3xl p-5"><h2 className="mb-4 font-semibold text-[#203b55]">Answer review</h2><div className="space-y-4">{questions.map((q,i)=><div key={q.id} className="border-b border-current/10 pb-4 last:border-0"><p className="text-sm font-semibold text-[#203b55]">Q{i+1}. {q.question}</p><p className="mt-2 text-xs text-[#627b96]">Your answer: {answers[q.id]||'Not answered'} · Correct: {correctOptionLabel(q)}</p><p className="mt-2 text-sm leading-relaxed text-[#294863]">{q.explanation}</p></div>)}</div></div><button onClick={()=>setScreen('setup')} className="rounded-xl bg-[#087fbd] px-5 py-3 text-sm font-bold text-white">Start another session</button></div>;

  if(screen==='setup')return <div className="mx-auto max-w-4xl space-y-5 pb-8"><button onClick={()=>setScreen('home')} className="flex items-center gap-2 text-sm text-[#627b96]"><ArrowLeft size={16}/> Back</button><div><p className="text-xs uppercase tracking-widest text-[#627b96]">CA {level} · level loaded from Settings</p><h1 className="mt-1 text-2xl font-semibold text-[#203b55]">{mode==='chapter'?'Chapter practice':mode==='mock'?'Mock exam':savedFilter==='revision'?'Revision practice':savedFilter==='important'?'Important questions':'Mistake practice'}</h1></div><div className="y-panel rounded-3xl p-5">{levelPapers.length===0&&<p className="mb-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-sm text-[#627b96]">No CA {level} papers have been set up yet. No questions from another level will be substituted.</p>}{mode==='mock'&&level==='Intermediate'&&<button onClick={()=>setScreen('papers')} className="mb-5 flex w-full items-center justify-between gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/5 p-4 text-left"><span><span className="block text-sm font-semibold text-[#203b55]">Browse official past question PDFs</span><span className="mt-1 block text-xs text-[#627b96]">Filter by year, session, subject and group · PDF only</span></span><FileText className="shrink-0 text-sky-600" size={21}/></button>}{mode!=='saved'&&<label className="block text-xs font-bold text-[#627b96]">SUBJECT<select value={paperId} onChange={e=>{setPaperId(e.target.value);setChapterName('');}} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option value="">Choose subject</option>{levelPapers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}{mode==='chapter'&&<label className="mt-5 block text-xs font-bold text-[#627b96]">CHAPTER<select value={chapterName} onChange={e=>setChapterName(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option value="">Choose chapter</option><option value="__all__">All chapters · {bankForPaper.length} questions</option>{chapterChoices.map(x=><option key={x}>{x}</option>)}</select></label>}{level==='Foundation'&&selectedPaper?.number===4&&<p className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-[#8b6b35]">Business Economics wording was taken from ICAI suggested-answer restatements because the original question-paper PDF could not be fetched during extraction. Individual uncertain questions are flagged.</p>}<div className="mt-5 rounded-2xl bg-sky-500/5 p-4"><p className="text-sm font-semibold text-[#203b55]">{mode==='chapter'?(chapterName==='__all__'?bankForPaper.length+' questions · all chapters':chapterName?chapterPool.length+' questions in this chapter':bankForPaper.length+' questions in this subject — choose a chapter'):mode==='saved'?currentPool.length+' saved questions available':mockBankForPaper.length+' verified question-bank entries available'}</p><p className="mt-1 text-xs leading-relaxed text-[#627b96]">This timed session uses only the CA {level} question bank. Official PDF libraries are shown only when available for this CA level.</p></div><button disabled={mode==='saved'?!currentPool.length:(!paperId||(mode==='mock'?!mockBankForPaper.length:!bankForPaper.length)||(mode==='chapter'&&(!chapterName||!chapterPool.length)))} onClick={begin} className="mt-5 w-full rounded-xl bg-[#087fbd] px-5 py-3.5 text-sm font-bold text-white disabled:opacity-40">Start {mode==='mock'?'mock exam':mode==='saved'?'revision':'chapter practice'}</button></div></div>;

  const totalQuestions=levelAttempts.reduce((n,a)=>n+a.question_count,0),totalCorrect=levelAttempts.reduce((n,a)=>n+a.correct_count,0);
  return <div className="mx-auto max-w-6xl space-y-6 pb-8">
    <div><p className="text-xs uppercase tracking-widest text-[#627b96]">Your CA workspace · {level}</p><h1 className="mt-1 text-3xl font-semibold text-[#203b55]">Practice</h1><p className="mt-2 text-sm text-[#627b96]">Choose a chapter to learn or sit a timed mock paper.</p></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Attempts',String(levelAttempts.length)],['Questions',String(totalQuestions)],['Accuracy',totalQuestions?`${Math.round(totalCorrect/totalQuestions*100)}%`:'0%'],['Mistakes',String(mistakes.length)]].map(([k,v])=><div key={k} className="y-panel rounded-2xl p-4"><p className="text-xs text-[#627b96]">{k}</p><p className="mt-1 text-2xl font-semibold text-[#203b55]">{v}</p></div>)}</div>
    <div className="grid gap-3 sm:grid-cols-2"><button onClick={()=>{setMode('chapter');setPaperId('');setChapterName('');setScreen('setup');}} className="y-panel rounded-2xl p-5 text-left"><BookOpen className="text-sky-600" size={24}/><h2 className="mt-4 font-semibold text-[#203b55]">Chapter MCQ</h2><p className="mt-1 text-sm text-[#627b96]">Select subject → chapter → practise every available question with instant explanations.</p></button><button onClick={()=>{setMode('mock');setPaperId('');setScreen('setup');}} className="y-panel rounded-2xl p-5 text-left"><FileText className="text-sky-600" size={24}/><h2 className="mt-4 font-semibold text-[#203b55]">Mock Exam</h2><p className="mt-1 text-sm text-[#627b96]">Select subject and paper source, then attempt the timed paper.</p></button></div>
    <div className="y-panel rounded-2xl p-5"><h2 className="font-semibold text-[#203b55]">Revision & mistakes</h2><p className="mt-1 text-xs text-[#627b96]">Saved questions stay available for later revision.</p><div className="mt-4 grid grid-cols-3 gap-2"><button onClick={()=>{setMode('saved');setSavedFilter('revision');setPaperId('');setScreen('setup');}} className="rounded-xl bg-sky-500/10 p-3 text-sm font-semibold text-sky-700">Revision · {revision.length}</button><button onClick={()=>{setMode('saved');setSavedFilter('important');setPaperId('');setScreen('setup');}} className="rounded-xl bg-amber-500/10 p-3 text-sm font-semibold text-amber-700">Important · {important.length}</button><button onClick={()=>{setMode('saved');setSavedFilter('mistakes');setPaperId('');setScreen('setup');}} className="rounded-xl bg-rose-500/10 p-3 text-sm font-semibold text-rose-700">Mistakes · {mistakes.length}</button></div></div>
    <div className="y-panel rounded-2xl p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-[#203b55]">Recent attempts</h2><p className="mt-1 text-xs text-[#627b96]">Synced to your practice history.</p></div><Clock3 className="text-sky-600"/></div>{levelAttempts.length===0?<p className="py-8 text-center text-sm text-[#627b96]">No attempts yet for CA {level}.</p>:<div className="mt-4 space-y-2">{levelAttempts.slice(0,6).map(a=><div key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-sky-500/5 p-3"><div><p className="text-sm font-medium text-[#203b55]">{a.mode==='mock'?'Mock exam':'Chapter practice'} · {a.level}</p><p className="mt-1 text-xs text-[#627b96]">{new Date(a.submitted_at).toLocaleString()} · {fmt(a.duration_seconds)}</p></div><p className="font-semibold text-sky-700">{a.score}/{a.question_count}</p></div>)}</div>}</div>
  </div>;
}
