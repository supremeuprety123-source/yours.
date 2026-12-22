import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, Award, Bookmark, BookOpen, CheckCircle2, Clock3, FileText, Flame, Layers3, Play, RotateCcw, Target, Timer, Trophy, XCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { addRecord, getAll } from '../lib/store';
import type { Paper, PracticeAttempt, PracticeAnswer, Chapter } from '../lib/types';
import { PRACTICE_QUESTIONS, type PracticeQuestion, type PracticeLevel } from '../data/practiceQuestions';

type Mode = 'quick' | 'topic' | 'chapter' | 'mock';
type Screen = 'home' | 'setup' | 'exam' | 'result';
const MODES: { id: Mode; title: string; description: string; icon: typeof Play; tag: string }[] = [
  { id:'quick', title:'Quick MCQ', description:'Jump into a short mixed question set.', icon:Play, tag:'Fast practice' },
  { id:'topic', title:'Topic-wise', description:'Focus on one concept and build accuracy.', icon:Target, tag:'Focused learning' },
  { id:'chapter', title:'Chapter-wise', description:'Practise questions from a selected chapter.', icon:BookOpen, tag:'Chapter drill' },
  { id:'mock', title:'Mock exam', description:'Attempt a timed paper and review your result.', icon:FileText, tag:'Exam simulation' },
];
const shuffle = <T,>(items:T[]) => [...items].sort(() => Math.random() - 0.5);
const fmt = (s:number) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;

export default function Practice() {
  const { profile } = useApp();
  const [papers,setPapers] = useState<Paper[]>([]);
  const [chapters,setChapters] = useState<Chapter[]>([]);
  const [attempts,setAttempts] = useState<PracticeAttempt[]>([]);
  const [mode,setMode] = useState<Mode>('quick');
  const [screen,setScreen] = useState<Screen>('home');
  const [level,setLevel] = useState<PracticeLevel>(profile?.ca_level === 'Intermediate' ? 'Intermediate' : 'Foundation');
  const [paperId,setPaperId] = useState('');
  const [chapter,setChapter] = useState('');
  const [topic,setTopic] = useState('');
  const [questionTimes,setQuestionTimes] = useState<Record<string,number>>({});
  const [count,setCount] = useState(10);
  const [questions,setQuestions] = useState<PracticeQuestion[]>([]);
  const [index,setIndex] = useState(0);
  const [answers,setAnswers] = useState<Record<string,string>>({});
  const [flags,setFlags] = useState<string[]>([]);
  const [elapsed,setElapsed] = useState(0);
  const [questionElapsed,setQuestionElapsed] = useState(0);
  const [submitted,setSubmitted] = useState<PracticeAttempt|null>(null);
  const [saving,setSaving] = useState(false);
  const [loading,setLoading] = useState(true);
  const startedAt = useRef('');
  const questionStarted = useRef(Date.now());
  const question = questions[index];

  const load = async () => {
    const [p,c,a] = await Promise.all([getAll<Paper>('papers'),getAll<Chapter>('chapters'),getAll<PracticeAttempt>('practice_attempts')]);
    setPapers(p.sort((a,b)=>a.number-b.number));
    setChapters(c);
    setAttempts(a.sort((a,b)=>b.started_at.localeCompare(a.started_at)));
    setLoading(false);
  };
  useEffect(()=>{ load(); },[]);
  useEffect(()=>{
    if(screen!=='exam') return;
    const id=window.setInterval(()=>{setElapsed(v=>v+1);setQuestionElapsed(v=>v+1);},1000);
    return ()=>window.clearInterval(id);
  },[screen]);

  const levelPapers = papers.filter(p=>p.level===level);
  const selectedPaper = levelPapers.find(p=>p.id===paperId);
  const available = useMemo(()=>PRACTICE_QUESTIONS.filter(q=>q.level===level && (!paperId || q.paper_id===paperId) && (mode!=='chapter' || !chapter || q.chapter===chapter) && (mode!=='topic' || !topic || q.topic===topic)),[level,paperId,mode,chapter,topic]);
  const chaptersForPaper = [...new Set(PRACTICE_QUESTIONS.filter(q=>q.level===level && (!paperId || q.paper_id===paperId)).map(q=>q.chapter))];
  const topicsForPaper = [...new Set(PRACTICE_QUESTIONS.filter(q=>q.level===level && (!paperId || q.paper_id===paperId)).map(q=>q.topic))];
  const correct = questions.filter(q=>answers[q.id]===q.correct_option).length;
  const attempted = Object.keys(answers).length;
  const wrong = attempted-correct;
  const progress = questions.length ? ((index+1)/questions.length)*100 : 0;

  const begin = () => {
    const pool=shuffle(available).slice(0,Math.min(count,available.length));
    if(!pool.length) return;
    setQuestions(pool);setAnswers({});setFlags([]);setQuestionTimes({});setIndex(0);setElapsed(0);setQuestionElapsed(0);
    startedAt.current=new Date().toISOString();questionStarted.current=Date.now();setSubmitted(null);setScreen('exam');
  };
  const move = (next:number) => { setQuestionTimes(prev=>({...prev,[question.id]:(prev[question.id]||0)+questionElapsed}));setIndex(Math.max(0,Math.min(questions.length-1,next)));setQuestionElapsed(0);questionStarted.current=Date.now(); };
  const choose = (option:string) => setAnswers(prev=>({...prev,[question.id]:option}));
  const toggleFlag = () => setFlags(prev=>prev.includes(question.id)?prev.filter(x=>x!==question.id):[...prev,question.id]);
  const finish = async () => {
    if(!profile?.id || saving) return;
    setSaving(true);
    const now=new Date().toISOString();
    const response:PracticeAnswer[]=questions.map(q=>({question_id:q.id,selected_option:answers[q.id]||null,is_correct:answers[q.id]?answers[q.id]===q.correct_option:null,time_spent_seconds:(questionTimes[q.id]||0)+(q.id===question.id?questionElapsed:0),flagged:flags.includes(q.id)}));
    const right=response.filter(a=>a.is_correct).length;
    const attemptedCount=response.filter(a=>a.selected_option).length;
    const attempt=await addRecord<PracticeAttempt>('practice_attempts',{
      user_id:profile.id,mode,level,paper_id:paperId||null,chapter_id:null,question_count:questions.length,
      answers:response,score:right,correct_count:right,wrong_count:attemptedCount-right,skipped_count:questions.length-attemptedCount,
      duration_seconds:elapsed,started_at:startedAt.current,submitted_at:now,created_at:now
    });
    setSubmitted(attempt);setScreen('result');setSaving(false);await load();
  };

  if(loading) return <div className="flex justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#A8DFFF] border-t-transparent"/></div>;

  if(screen==='exam' && question) return <div className="mx-auto max-w-5xl space-y-5 pb-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><button onClick={()=>setScreen('setup')} className="flex items-center gap-2 text-sm text-[#9aadc8] hover:text-white"><ArrowLeft size={16}/> Exit practice</button><div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-sm"><Timer size={16} className="text-[#A8DFFF]"/> {fmt(elapsed)}</div></div>
    <div className="y-panel rounded-3xl p-4 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-[.18em] text-[#8B9BB8]">{mode==='mock'?'Mock exam':'Practice session'} · {level}</p><h1 className="mt-1 text-xl font-semibold text-white">{selectedPaper?.name||'Mixed practice'}</h1></div><span className="rounded-full bg-[#A8DFFF]/10 px-3 py-1.5 text-xs font-semibold text-[#A8DFFF]">{index+1} / {questions.length}</span></div><div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#A8DFFF]" style={{width:`${progress}%`}}/></div>
      <div className="mt-6 flex flex-wrap gap-2 text-xs text-[#8B9BB8]"><span className="rounded-full bg-white/[0.05] px-3 py-1.5">{question.chapter}</span><span className="rounded-full bg-white/[0.05] px-3 py-1.5">{question.topic}</span><span className="rounded-full bg-white/[0.05] px-3 py-1.5">{question.difficulty}</span></div>
      <h2 className="mt-5 text-lg font-semibold leading-relaxed text-white sm:text-xl">{question.question}</h2>
      <div className="mt-5 grid gap-3">{question.options.map(o=><button key={o.id} onClick={()=>choose(o.id)} className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${answers[question.id]===o.id?'border-[#A8DFFF]/70 bg-[#A8DFFF]/10 text-white':'border-white/10 bg-white/[0.025] text-[#c5d1e4] hover:border-white/25 hover:bg-white/[0.05]'}`}><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-current/20 text-xs font-bold">{o.id}</span><span className="pt-0.5 text-sm leading-relaxed">{o.text}</span></button>)}</div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4"><button onClick={toggleFlag} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${flags.includes(question.id)?'text-[#A8DFFF]':'text-[#8B9BB8]'}`}><Bookmark size={16} fill={flags.includes(question.id)?'currentColor':'none'}/>{flags.includes(question.id)?'Marked for review':'Mark for review'}</button><div className="flex gap-2"><button disabled={index===0} onClick={()=>move(index-1)} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white disabled:opacity-30"><ArrowLeft size={15}/></button>{index===questions.length-1?<button onClick={finish} disabled={saving} className="rounded-xl bg-[#A8DFFF] px-5 py-2 text-sm font-bold text-[#07111e] disabled:opacity-50">{saving?'Saving…':'Submit test'}</button>:<button onClick={()=>move(index+1)} className="flex items-center gap-2 rounded-xl bg-white/[0.08] px-4 py-2 text-sm font-semibold text-white">Next <ArrowRight size={15}/></button>}</div></div>
    </div>
    <div className="y-panel rounded-2xl p-4"><div className="mb-3 flex items-center justify-between"><p className="text-sm font-semibold text-white">Question navigator</p><p className="text-xs text-[#8B9BB8]">{attempted} answered · {flags.length} marked</p></div><div className="flex flex-wrap gap-2">{questions.map((q,i)=><button key={q.id} onClick={()=>move(i)} className={`h-9 w-9 rounded-xl text-xs font-bold ${i===index?'bg-[#A8DFFF] text-[#07111e]':answers[q.id]?'bg-[#7DDFC3]/15 text-[#7DDFC3]':'bg-white/[0.06] text-[#9aadc8]'}`}>{i+1}</button>)}</div></div>
  </div>;

  if(screen==='result' && submitted) return <div className="mx-auto max-w-4xl space-y-5 pb-8"><button onClick={()=>setScreen('home')} className="flex items-center gap-2 text-sm text-[#9aadc8]"><ArrowLeft size={16}/> Practice home</button><div className="y-panel rounded-3xl p-6 sm:p-8"><div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#7DDFC3]/10 text-[#7DDFC3]"><Trophy size={24}/></div><div><p className="text-xs uppercase tracking-[.18em] text-[#8B9BB8]">Session complete</p><h1 className="text-2xl font-semibold text-white">Your result</h1></div></div><div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Score',`${submitted.score}/${submitted.question_count}`],['Correct',String(submitted.correct_count)],['Wrong',String(submitted.wrong_count)],['Skipped',String(submitted.skipped_count)]].map(([k,v])=><div key={k} className="rounded-2xl bg-white/[0.045] p-4"><p className="text-xs text-[#8B9BB8]">{k}</p><p className="mt-1 text-2xl font-semibold text-white">{v}</p></div>)}</div><p className="mt-4 text-sm text-[#9aadc8]">Time taken: {fmt(submitted.duration_seconds)} · Answers and attempt saved to your practice history.</p></div><div className="y-panel rounded-3xl p-5"><h2 className="mb-4 font-semibold text-white">Review answers</h2><div className="space-y-4">{questions.map((q,i)=>{const picked=answers[q.id];const ok=picked===q.correct_option;return <div key={q.id} className="border-b border-white/10 pb-4 last:border-0"><div className="flex gap-2"><span className="text-xs text-[#8B9BB8]">Q{i+1}</span><p className="text-sm font-medium text-white">{q.question}</p></div><p className={`mt-2 text-xs ${ok?'text-[#7DDFC3]':'text-[#FF8A9A]'}`}>{picked?`Your answer: ${picked}`:'Not answered'} · Correct answer: {q.correct_option}</p><p className="mt-2 text-sm leading-relaxed text-[#9aadc8]">{q.explanation}</p></div>})}</div></div><button onClick={()=>setScreen('setup')} className="rounded-xl bg-[#A8DFFF] px-5 py-3 text-sm font-bold text-[#07111e]">Start another session</button></div>;

  if(screen==='setup') return <div className="mx-auto max-w-4xl space-y-5 pb-8"><button onClick={()=>setScreen('home')} className="flex items-center gap-2 text-sm text-[#9aadc8]"><ArrowLeft size={16}/> Back</button><div><p className="text-xs uppercase tracking-[.2em] text-[#8B9BB8]">Build your session</p><h1 className="mt-1 text-2xl font-semibold text-white">Practice setup</h1></div><div className="y-panel rounded-3xl p-5 sm:p-6"><div className="grid gap-5 sm:grid-cols-2"><label className="text-xs font-semibold text-[#9aadc8]">CA LEVEL<select value={level} onChange={e=>{setLevel(e.target.value as PracticeLevel);setPaperId('');setChapter('');}} className="mt-2 w-full rounded-xl border border-white/10 bg-[#101a2b] px-3 py-3 text-sm text-white"><option>Foundation</option><option>Intermediate</option></select></label><label className="text-xs font-semibold text-[#9aadc8]">SUBJECT / PAPER<select value={paperId} onChange={e=>{setPaperId(e.target.value);setChapter('');setTopic('');}} className="mt-2 w-full rounded-xl border border-white/10 bg-[#101a2b] px-3 py-3 text-sm text-white"><option value="">All subjects</option>{levelPapers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{mode==='topic'&&<label className="text-xs font-semibold text-[#9aadc8]">TOPIC<select value={topic} onChange={e=>setTopic(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#101a2b] px-3 py-3 text-sm text-white"><option value="">Choose a topic</option>{topicsForPaper.map(x=><option key={x}>{x}</option>)}</select></label>}{mode==='chapter'&&<label className="text-xs font-semibold text-[#9aadc8]">CHAPTER<select value={chapter} onChange={e=>setChapter(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#101a2b] px-3 py-3 text-sm text-white"><option value="">Choose a chapter</option>{chaptersForPaper.map(x=><option key={x}>{x}</option>)}</select></label>}<label className="text-xs font-semibold text-[#9aadc8]">NUMBER OF QUESTIONS<select value={count} onChange={e=>setCount(Number(e.target.value))} className="mt-2 w-full rounded-xl border border-white/10 bg-[#101a2b] px-3 py-3 text-sm text-white"><option value="5">5 questions</option><option value="10">10 questions</option><option value="20">20 questions</option><option value="30">30 questions</option></select></label></div><div className="mt-5 rounded-2xl border border-[#A8DFFF]/15 bg-[#A8DFFF]/[0.05] p-4"><p className="text-sm font-semibold text-[#C8E9FF]">{available.length} demo questions available</p><p className="mt-1 text-xs leading-relaxed text-[#8B9BB8]">The current bank is sample content to test the system. Your real ICAI Foundation and Intermediate question bank can be added later without changing your attempt history.</p></div><button disabled={!available.length || (mode==='chapter'&&!chapter)||(mode==='topic'&&!topic)} onClick={begin} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#A8DFFF] px-5 py-3.5 text-sm font-bold text-[#07111e] disabled:opacity-40"><Play size={16}/> Start {mode==='mock'?'mock exam':'practice'}</button></div></div>;

  const totalQuestions=attempts.reduce((n,a)=>n+a.question_count,0);
  const totalCorrect=attempts.reduce((n,a)=>n+a.correct_count,0);
  const accuracy=totalQuestions?Math.round(totalCorrect/totalQuestions*100):0;
  return <div className="mx-auto max-w-6xl space-y-6 pb-8">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[.2em] text-[#8B9BB8]">Train with purpose</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">Practice</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9aadc8]">MCQs, chapter drills and timed mock exams — all your attempts in one place.</p></div><span className="rounded-full border border-[#7DDFC3]/20 bg-[#7DDFC3]/[0.07] px-3 py-1.5 text-xs font-semibold text-[#7DDFC3]">{profile?.ca_level||'Foundation'} workspace</span></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[{label:'Attempts',value:String(attempts.length),icon:Activity},{label:'Questions tried',value:String(totalQuestions),icon:Layers3},{label:'Accuracy',value:`${accuracy}%`,icon:Target},{label:'Correct answers',value:String(totalCorrect),icon:CheckCircle2}].map(x=><div key={x.label} className="y-panel rounded-2xl p-4"><x.icon size={18} className="text-[#A8DFFF]"/><p className="mt-3 text-xs text-[#8B9BB8]">{x.label}</p><p className="mt-1 text-2xl font-semibold text-white">{x.value}</p></div>)}</div>
    <div><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold text-white">Choose your practice</h2><span className="text-xs text-[#8B9BB8]">4 practice modes</span></div><div className="grid gap-3 sm:grid-cols-2">{MODES.map(m=><button key={m.id} onClick={()=>{setMode(m.id);setScreen('setup');}} className="y-panel group rounded-2xl p-5 text-left transition hover:-translate-y-0.5 hover:border-[#A8DFFF]/30"><div className="flex items-start justify-between"><div className="grid h-11 w-11 place-items-center rounded-xl bg-[#A8DFFF]/10 text-[#A8DFFF]"><m.icon size={21}/></div><span className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[10px] text-[#9aadc8]">{m.tag}</span></div><h3 className="mt-4 font-semibold text-white">{m.title}</h3><p className="mt-1 text-sm text-[#8B9BB8]">{m.description}</p></button>)}</div></div>
    <div className="y-panel rounded-2xl p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-white">Recent attempts</h2><p className="mt-1 text-xs text-[#8B9BB8]">Your practice history is synced with Supabase.</p></div><Clock3 size={19} className="text-[#A8DFFF]"/></div>{attempts.length===0?<p className="py-8 text-center text-sm text-[#8B9BB8]">No attempts yet. Start a session to build your history.</p>:<div className="mt-4 space-y-2">{attempts.slice(0,6).map(a=><div key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.035] p-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-white">{a.mode==='mock'?'Mock exam':a.mode==='chapter'?'Chapter practice':a.mode==='topic'?'Topic practice':'Quick MCQ'} · {a.level}</p><p className="mt-1 text-xs text-[#8B9BB8]">{new Date(a.submitted_at).toLocaleString()} · {fmt(a.duration_seconds)}</p></div><div className="shrink-0 text-right"><p className="font-semibold text-[#A8DFFF]">{a.score}/{a.question_count}</p><p className="text-[10px] text-[#8B9BB8]">{a.correct_count} correct</p></div></div>)}</div>}</div>
    <p className="text-center text-[11px] text-[#657895]">Demo question bank · Results and timing are saved per attempt · Question content lives in Git.</p>
  </div>;
}
