import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, FileText, Search } from 'lucide-react';

type PastPaper = { session: string; year: string; group: 'Group I' | 'Group II'; paper: number; subject: string; url: string; answerUrl?: string; answerUrl2?: string };
const sessions = [
  ['September 2026','2026'],['May 2026','2026'],['January 2026','2026'],
  ['September 2025','2025'],['May 2025','2025'],['January 2025','2025'],
  ['September 2024','2024'],['May 2024','2024'],['January 2027','2027'],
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
  [],
];
const suggestedAnswerFiles: Record<string, string[]> = {
  'September 2026': ['https://resource.cdn.icai.org/94853bos-aps6590-sep2026-sa1.pdf','https://resource.cdn.icai.org/94854bos-aps6590-sep2026-sa2.pdf','https://resource.cdn.icai.org/94855bos-aps6590-sep2026-sa3.pdf','https://resource.cdn.icai.org/94856bos-aps6590-sep2026-sa4.pdf','https://resource.cdn.icai.org/94857bos-aps6590-sep2026-sa5.pdf','https://resource.cdn.icai.org/94858bos-aps6590-sep2026-sa6.pdf'],
  'May 2026': ['https://resource.cdn.icai.org/92872bos-sa-int-may2026-p1.pdf','https://resource.cdn.icai.org/92873bos-sa-int-may2026-p2.pdf','https://resource.cdn.icai.org/92874bos-sa-int-may2026-p3.pdf','https://resource.cdn.icai.org/92875bos-sa-int-may2026-p4.pdf','https://resource.cdn.icai.org/92876bos-sa-int-may2026-p5.pdf','https://resource.cdn.icai.org/92877bos-sa-int-may2026-p6.pdf'],
  'January 2026': ['https://resource.cdn.icai.org/91199bos-aps4356-sa-int-p1.pdf','https://resource.cdn.icai.org/91200bos-aps4356-sa-int-p2.pdf','https://resource.cdn.icai.org/91201bos-aps4356-sa-int-p3.pdf','https://resource.cdn.icai.org/91202bos-aps4356-sa-int-p4.pdf','https://resource.cdn.icai.org/91203bos-aps4356-sa-int-p5.pdf','https://resource.cdn.icai.org/91204bos-aps4356-sa-int-p6.pdf'],
  'September 2025': ['https://resource.cdn.icai.org/89270bos-aps3012-int-p1.pdf','https://resource.cdn.icai.org/89271bos-aps3012-int-p2.pdf','https://resource.cdn.icai.org/89272bos-aps3012-int-p3.pdf','https://resource.cdn.icai.org/89273bos-aps3012-int-p4.pdf','https://resource.cdn.icai.org/89274bos-aps3012-int-p5.pdf','https://resource.cdn.icai.org/89275bos-aps3012-int-p6.pdf'],
  'May 2025': ['https://resource.cdn.icai.org/86851bos-sa-int-may2025-g1-p1.pdf','https://resource.cdn.icai.org/86852bos-sa-int-may2025-g1-p2.pdf','https://resource.cdn.icai.org/87255bos-sa-int-may2025-g1-p3a.pdf','https://resource.cdn.icai.org/86854bos-sa-int-may2025-g2-p4.pdf','https://resource.cdn.icai.org/86855bos-sa-int-may2025-g2-p5.pdf','https://resource.cdn.icai.org/87257bos-sa-int-may2025-g2-p6a.pdf'],
  'January 2025': ['https://resource.cdn.icai.org/84875bos68360-p1.pdf','https://resource.cdn.icai.org/84876bos68360-p2.pdf','https://resource.cdn.icai.org/84877bos68360-p3.pdf','https://resource.cdn.icai.org/84878bos68360-p4.pdf','https://resource.cdn.icai.org/84879bos68360-p5.pdf','https://resource.cdn.icai.org/84880bos68360-p6.pdf'],
  'September 2024': ['https://resource.cdn.icai.org/83078bos67152-1.pdf','https://resource.cdn.icai.org/83073bos67152-2.pdf','https://resource.cdn.icai.org/83074bos67152-3.pdf','https://resource.cdn.icai.org/83075bos67152-4.pdf','https://resource.cdn.icai.org/83076bos67152-5.pdf','https://resource.cdn.icai.org/83077bos67152-6.pdf'],
  'May 2024': ['https://resource.cdn.icai.org/81496bos65715-p1.pdf','https://resource.cdn.icai.org/81497bos65715-p2.pdf','https://resource.cdn.icai.org/81498bos65715-p3.pdf','https://resource.cdn.icai.org/81499bos65715-p4.pdf','https://resource.cdn.icai.org/81500bos65715-p5.pdf','https://resource.cdn.icai.org/81501bos65715-p6.pdf'],
};
const suggestedAnswerFiles2: Record<string, Record<number,string>> = {
  'May 2025': {2:'https://resource.cdn.icai.org/87256bos-sa-int-may2025-g1-p3b.pdf',5:'https://resource.cdn.icai.org/87258bos-sa-int-may2025-g2-p6b.pdf'},
};
const papers: PastPaper[] = sessions.flatMap(([session,year],i)=>ids[i].map((file,j)=>({
  session,year,group:j<3?'Group I':'Group II',paper:j+1,subject:subjects[j],
  url:`https://resource.cdn.icai.org/${file}`,
  answerUrl:suggestedAnswerFiles[session]?.[j], answerUrl2:suggestedAnswerFiles2[session]?.[j],
})));

type ExtraResource = { year:string; session:string; kind:'MTP'|'RTP'; series?:string; subject:string; group:string; paperUrl:string; answerUrl?:string };
const extraResources: ExtraResource[] = [
...[['Advanced Accounting','https://resource.cdn.icai.org/94896bos-aps6603-jan2027-p1.pdf','Group I'],['Corporate and Other Laws','https://resource.cdn.icai.org/94897bos-aps6603-jan2027-p2.pdf','Group I'],['Taxation','https://resource.cdn.icai.org/94898bos-aps6603-jan2027-p3.pdf','Group I'],['Cost and Management Accounting','https://resource.cdn.icai.org/94899bos-aps6603-jan2027-p4.pdf','Group II'],['Auditing and Ethics','https://resource.cdn.icai.org/94900bos-aps6603-jan2027-p5.pdf','Group II'],['Financial Management and Strategic Management','https://resource.cdn.icai.org/94901bos-aps6603-jan2027-p6.pdf','Group II']].map(([subject,paperUrl,group])=>({year:'2027',session:'January 2027',kind:'RTP' as const,subject,group,paperUrl})),
...[['Advanced Accounting','https://resource.cdn.icai.org/92943rtp-int-sep2026-1.pdf','Group I'],['Corporate and Other Laws','https://resource.cdn.icai.org/92944rtp-int-sep2026-2.pdf','Group I'],['Taxation','https://resource.cdn.icai.org/93078rtp-int-sep2026-3.pdf','Group I'],['Cost and Management Accounting','https://resource.cdn.icai.org/92945rtp-int-sep2026-4.pdf','Group II'],['Auditing and Ethics','https://resource.cdn.icai.org/92946rtp-int-sep2026-5.pdf','Group II'],['Financial Management and Strategic Management','https://resource.cdn.icai.org/93044rtp-int-sep2026-6.pdf','Group II']].map(([subject,paperUrl,group])=>({year:'2026',session:'September 2026',kind:'RTP' as const,subject,group,paperUrl})),
...[['Advanced Accounting','https://resource.cdn.icai.org/88953bos-aps2810-p1.pdf','Group I'],['Corporate and Other Laws','https://resource.cdn.icai.org/88954bos-aps2810-p2.pdf','Group I'],['Taxation','https://resource.cdn.icai.org/88955bos-aps2810-p3.pdf','Group I'],['Cost and Management Accounting','https://resource.cdn.icai.org/88956bos-aps2810-p4.pdf','Group II'],['Auditing and Ethics','https://resource.cdn.icai.org/88957bos-aps2810-p5.pdf','Group II'],['Financial Management and Strategic Management','https://resource.cdn.icai.org/88958bos-aps2810-p6.pdf','Group II']].map(([subject,paperUrl,group])=>({year:'2026',session:'January 2026',kind:'RTP' as const,subject,group,paperUrl})),
...[['Advanced Accounting','https://resource.cdn.icai.org/86537rtp-int-g1-sep2025-1.pdf','Group I'],['Corporate and Other Laws','https://resource.cdn.icai.org/86538rtp-int-g1-sep2025-2.pdf','Group I'],['Taxation','https://resource.cdn.icai.org/86539rtp-int-g1-sep2025-3.pdf','Group I'],['Cost and Management Accounting','https://resource.cdn.icai.org/86540rtp-int-g2-sep2025-4.pdf','Group II'],['Auditing and Ethics','https://resource.cdn.icai.org/86541rtp-int-g2-sep2025-5.pdf','Group II'],['Financial Management and Strategic Management','https://resource.cdn.icai.org/86542rtp-int-g2-sep2025-6.pdf','Group II']].map(([subject,paperUrl,group])=>({year:'2025',session:'September 2025',kind:'RTP' as const,subject,group,paperUrl})),
{year:'2025',session:'September 2025',kind:'MTP',series:'Series I',subject:'Advanced Accounting',group:'Group I',paperUrl:'https://drive.google.com/file/d/1VZDUM1Q1b3XF4I-ka--Hiqtioki7lefb/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_51_48_ANSWERS_1753159591.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series I',subject:'Corporate and Other Laws',group:'Group I',paperUrl:'https://drive.google.com/file/d/16M8_3_5fyd-cFqxg7tCKxSBNkjvgsouA/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_51_49_ANSWERS_1753331893.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series I',subject:'Cost and Management Accounting',group:'Group II',paperUrl:'https://drive.google.com/file/d/1nfjn8mAJyHbzo6YA-QptQvJ_n4afeXCE/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_51_51_ANSWERS_1753420099.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series I',subject:'Auditing and Ethics',group:'Group II',paperUrl:'https://drive.google.com/file/d/1GDwd9gE8FNO6LgFJoh7OT_XzyR5L1S6i/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_51_52_ANSWERS_1753593347.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series I',subject:'Financial Management and Strategic Management',group:'Group II',paperUrl:'https://drive.google.com/file/d/1Dldt-4AE1OIxjm1VcZ5d0dilv-2dcGeM/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_51_53_ANSWERS_1753613329.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series II',subject:'Advanced Accounting',group:'Group I',paperUrl:'https://drive.google.com/file/d/1tGrlzvPw-i9QdlMl2EZQ6t_FNdaUG5cP/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_52_48_ANSWERS_1754298414.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series II',subject:'Corporate and Other Laws',group:'Group I',paperUrl:'https://drive.google.com/file/d/1NRvlT1oy4rvhBgzKb47BNdc7sMkX0X5B/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_52_49_ANSWERS_1754387550.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series II',subject:'Cost and Management Accounting',group:'Group II',paperUrl:'https://drive.google.com/file/d/1e5wXU96mNcLOyUN22KtbdaArHfm3wJ89/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_52_51_ANSWERS_1754557581.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series II',subject:'Auditing and Ethics',group:'Group II',paperUrl:'https://drive.google.com/file/d/1OJd80VENsyzAZ24Cyl-qa5yymgAoZX-Z/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_52_52_ANSWERS_1754886395.pdf'},
{year:'2025',session:'September 2025',kind:'MTP',series:'Series II',subject:'Financial Management and Strategic Management',group:'Group II',paperUrl:'https://drive.google.com/file/d/17l3WeA3nUpmLbIOgqP5klsJ6GGKoEBKv/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_52_53_ANSWERS_1755072899.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series I',subject:'Advanced Accounting',group:'Group I',paperUrl:'https://drive.google.com/file/d/1MC6Fmoa2PuzQnrp6kCPQjX2820weh-hE/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_44_48_ANSWERS_1741591757.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series I',subject:'Corporate and Other Laws',group:'Group I',paperUrl:'https://drive.google.com/file/d/1MiG0-3DKz2p8seeAIqI3tc_6RDRkfDDa/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_44_49_ANSWERS_1741758445.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series I',subject:'Cost and Management Accounting',group:'Group II',paperUrl:'https://drive.google.com/file/d/1YL6p4qodGvWH1Klx5cZssJGBYvHB9lof/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_44_51_ANSWERS_1742270731.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series I',subject:'Auditing and Ethics',group:'Group II',paperUrl:'https://drive.google.com/file/d/1IOj6TyD8T4dnJ10kQy3BFRnKSfh9FXoQ/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_44_52_ANSWERS_1742441663.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series I',subject:'Financial Management and Strategic Management',group:'Group II',paperUrl:'https://drive.google.com/file/d/13i3K02PaBP6tbaVPax5rin1PsFyA9Tqx/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_44_53_ANSWERS_1742466099.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series II',subject:'Advanced Accounting',group:'Group I',paperUrl:'https://drive.google.com/file/d/1MRAPMhu01gtIHNAC-aW8uA5hTpA9moX-/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_43_48_ANSWERS_1743141400.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series II',subject:'Corporate and Other Laws',group:'Group I',paperUrl:'https://drive.google.com/file/d/1J4KZRiHY-wQT7Ezd-wwIXqDm_mr2PEXw/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_43_49_ANSWERS_1743175041.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series II',subject:'Cost and Management Accounting',group:'Group II',paperUrl:'https://drive.google.com/file/d/1mRmpxKeYNuEHDRiYfzL6wk38lzyAb-7C/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_43_51_ANSWERS_1743741198.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series II',subject:'Auditing and Ethics',group:'Group II',paperUrl:'https://drive.google.com/file/d/1DtqaCZfHncw9ESCZQ8-aUHyBs-JEhVuH/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_43_52_ANSWERS_1744015455.pdf'},
{year:'2025',session:'May 2025',kind:'MTP',series:'Series II',subject:'Financial Management and Strategic Management',group:'Group II',paperUrl:'https://drive.google.com/file/d/1AEfqM7_XK7-skXbdv83FBvWcwMVm1bxg/view',answerUrl:'https://boslive.icai.org/mock_test_paper/MTP_43_53_ANSWERS_1744108798.pdf'}
];
export default function PastPaperLibrary({ onBack }: { onBack?: () => void } = {}) {
  const [year,setYear]=useState('All years');
  const [session,setSession]=useState('All sessions');
  const [subject,setSubject]=useState('All subjects');
  const [group,setGroup]=useState('All groups');
  const [resourceType,setResourceType]=useState('All types');
  const [query,setQuery]=useState('');
  const filtered=useMemo(()=>papers.filter(p=>
    (year==='All years'||p.year===year)&&
    (session==='All sessions'||p.session===session)&&
    (subject==='All subjects'||p.subject===subject)&&
    (group==='All groups'||p.group===group)&&
    (!query||`${p.session} ${p.subject} ${p.group}`.toLowerCase().includes(query.toLowerCase()))&&
    (resourceType!=='Suggested Answers'||!!p.answerUrl)
  ),[year,session,subject,group,query,resourceType]);
  const grouped=useMemo(()=>sessions.map(([name])=>({name,items:filtered.filter(p=>p.session===name)})).filter(g=>g.items.length),[filtered]);
  return <div className="mx-auto max-w-6xl space-y-5 pb-8">
    {onBack && <button onClick={onBack} className="flex items-center gap-2 text-sm text-[#627b96]"><ArrowLeft size={16}/> Back to Mock Test</button>}
    <div><p className="text-xs uppercase tracking-widest text-[#627b96]">CA Intermediate · Official question papers</p><h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#203b55]">Past Question Papers</h1><p className="mt-2 text-sm text-[#627b96]">Attempt-wise PDFs from May 2024 to September 2026. Open the original ICAI PDF or download it from the PDF viewer.</p></div>

    <div className="y-panel rounded-3xl p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-semibold text-[#627b96]">YEAR<select value={year} onChange={e=>{setYear(e.target.value);setSession('All sessions')}} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All years</option>{['2027','2026','2025','2024'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#627b96]">EXAM SESSION<select value={session} onChange={e=>setSession(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All sessions</option>{sessions.filter(s=>year==='All years'||s[1]===year).map(s=><option key={s[0]}>{s[0]}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#627b96]">SUBJECT<select value={subject} onChange={e=>setSubject(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All subjects</option>{subjects.map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#627b96]">GROUP<select value={group} onChange={e=>setGroup(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All groups</option><option>Group I</option><option>Group II</option></select></label>
        <label className="text-xs font-semibold text-[#627b96]">DOCUMENT TYPE<select value={resourceType} onChange={e=>setResourceType(e.target.value)} className="mt-2 w-full rounded-xl border border-current/15 bg-white/70 px-3 py-3 text-sm text-[#203b55]"><option>All types</option><option>Past Question Papers</option><option>Mock Test Papers (MTP)</option><option>Revision Test Papers (RTP)</option><option>Suggested Answers</option><option>Model Test Papers</option></select></label>
      </div>
      <div className="mt-3 relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7890a8]"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search session or subject…" className="w-full rounded-xl border border-current/15 bg-white/70 py-3 pl-9 pr-3 text-sm text-[#203b55] outline-none focus:border-sky-500"/></div>
      <div className="mt-3 flex items-center justify-between text-xs text-[#627b96]"><span>{filtered.length} of {papers.length} papers</span><button onClick={()=>{setYear('All years');setSession('All sessions');setSubject('All subjects');setGroup('All groups');setResourceType('All types');setQuery('')}} className="font-semibold text-sky-700">Clear filters</button></div>
    </div>
    {(resourceType==='All types'||resourceType==='Past Question Papers'||resourceType==='Suggested Answers')&&(grouped.length===0?<div className="y-panel rounded-2xl p-8 text-center text-sm text-[#627b96]">No papers match these filters.</div>:grouped.map(g=><section key={g.name} className="y-panel rounded-2xl p-4 sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-[#203b55]">{g.name}</h2><span className="text-xs text-[#627b96]">{g.items.length} papers</span></div><div className="grid gap-2 sm:grid-cols-2">{g.items.map(p=><div key={p.url} className="flex items-center gap-3 rounded-xl border border-current/10 bg-white/35 p-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-500/10 text-sky-700"><FileText size={19}/></div><div className="min-w-0 flex-1"><p className="text-xs text-[#627b96]">{p.group} · Paper {p.paper}</p><p className="text-sm font-semibold text-[#203b55]">{p.subject}</p></div><div className="flex flex-col gap-1.5"><a href={p.url} target="_blank" rel="noreferrer" aria-label={`Open ${p.session} ${p.subject} question PDF`} className="rounded-lg bg-sky-600 px-3 py-2 text-center text-[11px] font-bold text-white">Question PDF <ExternalLink size={12}/></a>{p.answerUrl&&<a href={p.answerUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-sky-600/30 px-3 py-2 text-center text-[11px] font-bold text-sky-700">Suggested Answer <ExternalLink size={12}/></a>}{p.answerUrl2&&<a href={p.answerUrl2} target="_blank" rel="noreferrer" className="rounded-lg border border-sky-600/30 px-3 py-2 text-center text-[11px] font-bold text-sky-700">{p.paper===3?'GST Answer':'Strategic Management Answer'} <ExternalLink size={12}/></a>}</div></div>)}</div></section>)
    )}
    {(resourceType==='All types'||resourceType==='Mock Test Papers (MTP)'||resourceType==='Revision Test Papers (RTP)'||resourceType==='Suggested Answers')&&(()=>{
      const chosen=extraResources.filter(r=>(year==='All years'||r.year===year)&&(session==='All sessions'||r.session===session)&&(subject==='All subjects'||r.subject===subject)&&(group==='All groups'||r.group===group)&&(resourceType==='All types'||(resourceType==='Mock Test Papers (MTP)'&&r.kind==='MTP')||(resourceType==='Revision Test Papers (RTP)'&&r.kind==='RTP')||(resourceType==='Suggested Answers'&&r.kind==='MTP'&&!!r.answerUrl))&&(!query||(r.year+' '+r.session+' '+r.kind+' '+(r.series||'')+' '+r.subject).toLowerCase().includes(query.toLowerCase())));
      const buckets=Array.from(new Set(chosen.map(r=>r.year+'|'+r.session+'|'+r.kind)));
      return <section className="space-y-4">
        <div><p className="text-xs uppercase tracking-widest text-[#627b96]">Direct PDF links · verified individually</p><h2 className="mt-1 text-xl font-semibold text-[#203b55]">{resourceType==='Suggested Answers'?'MTP Suggested Answers':'MTP & RTP Papers'}</h2><p className="mt-2 text-sm text-[#627b96]">Each entry opens its own PDF. RTP PDFs contain their questions and solutions; MTP question papers and suggested answers have separate links where both were verified.</p></div>
        {buckets.length===0?<div className="y-panel rounded-2xl p-6 text-sm text-[#627b96]">No individually verified PDFs match these filters yet. More papers will appear as their exact links are verified.</div>:buckets.map(bucket=>{
          const parts=bucket.split('|'); const yr=parts[0], sess=parts[1], kind=parts[2];
          const items=chosen.filter(r=>r.year===yr&&r.session===sess&&r.kind===kind);
          return <section key={bucket} className="y-panel rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-[#203b55]">{yr} · {sess}</h3><p className="text-xs text-[#627b96]">{kind==='MTP'?'Mock Test Papers':'Revision Test Papers'} · {items[0]?.series||'ICAI publication'}</p></div><span className="text-xs text-[#627b96]">{items.length} subject PDFs</span></div>
            <div className="grid gap-2 sm:grid-cols-2">{items.map(r=><div key={r.paperUrl} className="rounded-xl border border-current/10 bg-white/40 p-3">
              <div className="flex items-start justify-between gap-2"><div><p className="text-xs text-[#627b96]">{r.group} · {kind}</p><p className="text-sm font-semibold text-[#203b55]">{r.subject}</p></div><span className="rounded-md bg-sky-500/10 px-2 py-1 text-[10px] font-semibold text-sky-700">Source link</span></div>
              <div className="mt-3 flex flex-wrap gap-2"><a href={r.paperUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2.5 text-xs font-bold text-white"><FileText size={14}/>{kind==='RTP'?'Open RTP PDF':'Question PDF'}<ExternalLink size={12}/></a>
              {r.answerUrl?<a href={r.answerUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-600/30 px-3 py-2.5 text-xs font-bold text-sky-700"><CheckCircle2 size={14}/>Suggested Answer<ExternalLink size={12}/></a>:<span className="inline-flex flex-1 items-center justify-center rounded-lg border border-current/10 px-2 py-2 text-center text-[11px] text-[#627b96]">Solutions included in RTP PDF</span>}</div>
            </div>)}</div>
          </section>;
        })}
      </section>;
    })()}
    <div className="rounded-2xl border border-current/10 p-4"><p className="text-xs leading-relaxed text-[#627b96]">Direct PDF links are shown where captured from the saved ShriCasa catalogue. Files are hosted by ICAI or linked third-party sources, so availability and contents may change. Use the full ShriCasa category links above to browse the wider catalogue.</p><a href="https://www.icai.org/post/about-bos-knowledge-portal" target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-sky-700">ICAI BoS Knowledge Portal <ExternalLink size={14}/></a></div>
  </div>;
}
