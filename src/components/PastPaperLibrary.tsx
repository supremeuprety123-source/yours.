import { useMemo, useState } from 'react';
import { ArrowLeft, Download, ExternalLink, FileText, Search } from 'lucide-react';

type PastPaper = { session: string; year: string; group: 'Group I' | 'Group II'; paper: number; subject: string; url: string };
const sessions = [
  ['September 2026','2026'],['May 2026','2026'],['January 2026','2026'],
  ['September 2025','2025'],['May 2025','2025'],['January 2025','2025'],
  ['September 2024','2024'],['May 2024','2024'],
] as const;
const subjects = [
  'Advanced Accounting','Corporate and Other Laws','Taxation',
  'Cost and Management Accounting','Auditing and Ethics',
  'Financial Management and Strategic Management',
];
const ids = [
  ['94131bos-aps4903-int-sep2026-p1.pdf','94157bos-aps4903-int-sep2026-p2.pdf','94185bos-aps4903-int-sep2026-p3.pdf','94186bos-aps4903-int-sep2026-p4.pdf','94207bos-aps4903-int-sep2026-p5.pdf','94309bos-aps4903-int-sep2026-p6.pdf'],
  ['92099bos-aps4903-int-may2026-p1.pdf','92143bos-aps4903-int-may2026-p2.pdf','92144bos-aps4903-int-may2026-p3.pdf','92190bos-aps4903-int-may2026-p4.pdf','92223bos-aps4903-int-may2026-p5.pdf','92261bos-aps4903-int-may2026-p6.pdf'],
  ['90276bos-aps3856-int-jan2026-p1.pdf','90277bos-aps3856-int-jan2026-p2.pdf','90292bos-aps3856-int-jan2026-p3.pdf','90301bos-aps3856-int-jan2026-p4.pdf','90667bos-aps3856-int-jan2026-p5.pdf','90369bos-aps3856-int-jan2026-p6.pdf'],
  ['88187bos-aps2271-int-p1-sep2025.pdf','88188bos-aps2271-int-p2-sep2025.pdf','88227bos-aps2271-int-p3-sep2025.pdf','88318bos-aps2271-int-p4-sep2025.pdf','88273bos-aps2271-int-p5-sep2025.pdf','88294bos160925.pdf'],
  ['85767bos-aps471-int-p1.pdf','85778bos-aps471-int-p2.pdf','85835bos-aps471-int-p3.pdf','86049bos-aps471-int-p4.pdf','86050bos-aps471-int-p5.pdf','86051bos-aps471-int-p6.pdf'],
  ['84035bos67735.pdf','84075bos67789.pdf','84221bos67894-p3.pdf','84222bos67894-p4.pdf','84223bos67894-p5.pdf','84224bos67894-p6.pdf'],
  ['82175bos66213.pdf','82193bos66232.pdf','82205bos66245.pdf','82219bos66270.pdf','82232bos66294.pdf','82246bos66313.pdf'],
  ['80139bos64251.pdf','80143bos64255.pdf','80214bos64362.pdf','80257bos64413.pdf','80289bos64445.pdf','80550bos64734.pdf'],
];
const papers: PastPaper[] = sessions.flatMap(([session,year],i)=>ids[i].map((file,j)=>({
  session,year,group:j<3?'Group I':'Group II',paper:j+1,subject:subjects[j],
  url:`https://resource.cdn.icai.org/${file}`,
})));

export default function PastPaperLibrary({ onBack }: { onBack: () => void }) {
  const [year,setYear]=useState('All years');
  const [session,setSession]=useState('All sessions');
  const [subject,setSubject]=useState('All subjects');
  const [group,setGroup]=useState('All groups');
  const [query,setQuery]=useState('');
  const filtered=useMemo(()=>papers.filter(p=>
    (year==='All years'||p.year===year)&&
    (session==='All sessions'||p.session===session)&&
    (subject==='All subjects'||p.subject===subject)&&
    (group==='All groups'||p.group===group)&&
    (!query||`${p.session} ${p.subject} ${p.group}`.toLowerCase().includes(query.toLowerCase()))
  ),[year,session,subject,group,query]);
  const grouped=useMemo(()=>sessions.map(([name])=>({name,items:filtered.filter(p=>p.session===name)})).filter(g=>g.items.length),[filtered]);
  return <div className="mx-auto max-w-6xl space-y-5 pb-8">
    <button onClick={onBack} className="flex items-center gap-2 text-sm text-[#627b96]"><ArrowLeft size={16}/> Back to Mock Test</button>
    <div><p className="text-xs uppercase tracking-widest text-[#627b96]">CA Intermediate · Official question papers</p><h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#203b55]">Past Question Papers</h1><p className="mt-2 text-sm text-[#627b96]">Attempt-wise PDFs from May 2024 to September 2026. Open the original ICAI PDF or download it from the PDF viewer.</p></div>
    <div className="y-panel rounded-3xl p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-[#627b96]">YEAR<select value={year} onChange={e=>{setYear(e.target.value);setSession('All sessions')}} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All years</option>{['2026','2025','2024'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#627b96]">EXAM SESSION<select value={session} onChange={e=>setSession(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All sessions</option>{sessions.filter(s=>year==='All years'||s[1]===year).map(s=><option key={s[0]}>{s[0]}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#627b96]">SUBJECT<select value={subject} onChange={e=>setSubject(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All subjects</option>{subjects.map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#627b96]">GROUP<select value={group} onChange={e=>setGroup(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All groups</option><option>Group I</option><option>Group II</option></select></label>
      </div>
      <div className="mt-3 relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7890a8]"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search session or subject…" className="w-full rounded-xl border border-current/15 bg-white/70 py-3 pl-9 pr-3 text-sm text-[#203b55] outline-none focus:border-sky-500"/></div>
      <div className="mt-3 flex items-center justify-between text-xs text-[#627b96]"><span>{filtered.length} of {papers.length} papers</span><button onClick={()=>{setYear('All years');setSession('All sessions');setSubject('All subjects');setGroup('All groups');setQuery('')}} className="font-semibold text-sky-700">Clear filters</button></div>
    </div>
    {grouped.length===0?<div className="y-panel rounded-2xl p-8 text-center text-sm text-[#627b96]">No papers match these filters.</div>:grouped.map(g=><section key={g.name} className="y-panel rounded-2xl p-4 sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-[#203b55]">{g.name}</h2><span className="text-xs text-[#627b96]">{g.items.length} papers</span></div><div className="grid gap-2 sm:grid-cols-2">{g.items.map(p=><div key={p.url} className="flex items-center gap-3 rounded-xl border border-current/10 bg-white/35 p-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-500/10 text-sky-700"><FileText size={19}/></div><div className="min-w-0 flex-1"><p className="text-xs text-[#627b96]">{p.group} · Paper {p.paper}</p><p className="text-sm font-semibold text-[#203b55]">{p.subject}</p></div><a href={p.url} target="_blank" rel="noreferrer" aria-label={`Open ${p.session} ${p.subject} PDF`} className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white"><ExternalLink size={14}/></a></div>)}</div></section>)}
    <div className="rounded-2xl border border-current/10 p-4"><p className="text-xs leading-relaxed text-[#627b96]">Source: ICAI official Intermediate question-paper archive. This library covers the current six-paper scheme from May 2024 onward. Older syllabus papers are not mixed into this list.</p><a href="https://www.icai.org/post/question-papers-intermediate-course" target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-sky-700">Open ICAI question-paper archive <ExternalLink size={14}/></a></div>
  </div>;
}
