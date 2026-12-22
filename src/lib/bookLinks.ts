import type { Paper } from './types';

/**
 * ICAI Intermediate study-material ("book") links, from
 * https://www.icai.org/post/intermediate-nset (latest applicable editions).
 * Keyed by paper number — only applied to Intermediate papers (Foundation
 * paper numbers overlap, so callers must check level === 'Intermediate').
 *
 * NOTE: these are LINKS to ICAI's files only. Nothing is hosted by this app
 * (ICAI material is copyrighted; see IPR notice on icai.org).
 */
export interface BookLink {
  label: string;
  url: string;
}

const CDN = 'https://resource.cdn.icai.org';
const pdf = (file: string): string => `${CDN}/${file}`;

export const INTERMEDIATE_BOOK_PAGES: Record<number, BookLink[]> = {
  1: [{ label: 'Book', url: 'https://www.icai.org/post/bos-int-p1-may2027-exam' }],
  2: [{ label: 'Book', url: 'https://www.icai.org/post/sm-inter-p2-may2027' }],
  3: [
    { label: 'Book A · Income-tax', url: 'https://www.icai.org/post/bos-int-course-p3-taxation-msj27-28' },
    { label: 'Book B · GST', url: 'https://www.icai.org/post/sm-intermediate-paper3-secb-msj27-28' },
  ],
  4: [{ label: 'Book', url: 'https://www.icai.org/post/sm-inter-p4-may2027' }],
  5: [{ label: 'Book', url: 'https://www.icai.org/post/sm-inter-p5-may2027' }],
  6: [
    // No May-2027 edition listed for Section A yet — May-2026 edition is the latest ICAI lists.
    { label: 'Book A · FM', url: 'https://www.icai.org/post/sm-inter-p6a-may2026' },
    { label: 'Book B · SM', url: 'https://www.icai.org/post/sm-inter-p6b-may2027' },
  ],
};

/* ------------------------------------------------------------------ */
/* Chapter PDFs (May 2027 editions unless noted)                       */
/* One entry per ICAI book chapter. `urls` holds every PDF of the      */
/* chapter (unit files when ICAI splits a chapter) so the app can    */
/* merge them into a single chapter PDF on the tablet.               */
/* ------------------------------------------------------------------ */

interface ChapterUnit {
  title: string;
  url: string;
  aliases?: string[];
}

interface ChapterEntry {
  title: string;
  urls: string[];
  units?: ChapterUnit[];
}

const CHAPTER_PDFS: Record<number, ChapterEntry[]> = {
  // Paper 1: Advanced Accounting (bos-int-p1-may2027-exam)
  1: [
    { title: 'Introduction to Accounting Standards', urls: [pdf('93350bos-aps5886-ch1.pdf')] },
    { title: 'Framework for Preparation and Presentation of Financial Statements', urls: [pdf('93351bos-aps5886-ch2.pdf')] },
    { title: 'Applicability of Accounting Standards', urls: [pdf('93352bos-aps5886-ch3.pdf')] },
    {
      title: 'Presentation and Disclosures Based Accounting Standards',
      urls: [
        pdf('93353bos-aps5886-ch4u1.pdf'), pdf('93354bos-aps5886-ch4u2.pdf'), pdf('93355bos-aps5886-ch4u3.pdf'),
        pdf('93356bos-aps5886-ch4u4.pdf'), pdf('93357bos-aps5886-ch4u5.pdf'), pdf('93358bos-aps5886-ch4u6.pdf'),
        pdf('93359bos-aps5886-ch4u7.pdf'),
      ],
    },
    {
      title: 'Assets Based Accounting Standards',
      urls: [
        pdf('93641bos-aps5886-ch5u1.pdf'), pdf('93642bos-aps5886-ch5u2.pdf'), pdf('93643bos-aps5886-ch5u3.pdf'),
        pdf('93644bos-aps5886-ch5u4.pdf'), pdf('93645bos-aps5886-ch5u5.pdf'), pdf('93646bos-aps5886-ch5u6.pdf'),
        pdf('93647bos-aps5886-ch5u7.pdf'),
      ],
    },
    {
      title: 'Liabilities Based Accounting Standards',
      urls: [pdf('93648bos-aps5886-ch6u1.pdf'), pdf('93649bos-aps5886-ch6u2.pdf')],
    },
    {
      title: 'Accounting Standards Based on Items Impacting Financial Statement',
      urls: [
        pdf('93650bos-aps5886-ch7u1.pdf'), pdf('93651bos-aps5886-ch7u2.pdf'),
        pdf('93652bos-aps5886-ch7u3.pdf'), pdf('93653bos-aps5886-ch7u4.pdf'),
      ],
    },
    {
      title: 'Revenue Based Accounting Standards',
      urls: [pdf('93654bos-aps5886-ch8u1.pdf'), pdf('93655bos-aps5886-ch8u2.pdf')],
    },
    {
      title: 'Other Accounting Standards',
      urls: [pdf('93662bos-aps5886-ch9u1.pdf'), pdf('93663bos-aps5886-ch9u2.pdf')],
    },
    {
      title: 'Accounting Standards for Consolidated Financial Statement',
      urls: [
        pdf('93664bos-aps5886-ch10u1.pdf'), pdf('93665bos-aps5886-ch10u2.pdf'), pdf('93666bos-aps5886-ch10u3.pdf'),
      ],
    },
    {
      title: 'Financial Statements of Companies',
      urls: [
        pdf('93484bos-aps5886-ch11u1.pdf'), pdf('93485bos-aps5886-ch11u2.pdf'), pdf('93486bos-aps5886-ch11u2-annex.pdf'),
      ],
    },
    { title: 'Buyback of Securities', urls: [pdf('93487bos-aps5886-ch12.pdf')] },
    { title: 'Amalgamation of Companies', urls: [pdf('93488bos-aps5886-ch13.pdf')] },
    { title: 'Internal Reconstruction', urls: [pdf('93489bos-aps5886-ch14.pdf')] },
    { title: 'Accounting for Branches including Foreign Branches', urls: [pdf('93490bos-aps5886-ch15.pdf')] },
  ],

  // Paper 2: Corporate and Other Laws (sm-inter-p2-may2027)
  2: [
    { title: 'Preliminary', urls: [pdf('93466bos-aps5940-p2-ch1.pdf')] },
    { title: 'Incorporation of Company and Matters Incidental Thereto', urls: [pdf('93467bos-aps5940-p2-ch2.pdf')] },
    { title: 'Prospectus and Allotment of Securities', urls: [pdf('93468bos-aps5940-p2-ch3.pdf')] },
    { title: 'Share Capital and Debentures', urls: [pdf('93469bos-aps5940-p2-ch4.pdf')] },
    { title: 'Acceptance of Deposits by Companies', urls: [pdf('93470bos-aps5940-p2-ch5.pdf')] },
    { title: 'Registration of Charges', urls: [pdf('93471bos-aps5940-p2-ch6.pdf')] },
    { title: 'Management and Administration', urls: [pdf('93472bos-aps5940-p2-ch7.pdf')] },
    { title: 'Declaration and Payment of Dividend', urls: [pdf('93473bos-aps5940-p2-ch8.pdf')] },
    { title: 'Accounts of Companies', urls: [pdf('93474bos-aps5940-p2-ch9.pdf')] },
    { title: 'Audit and Auditors', urls: [pdf('93475bos-aps5940-p2-ch10.pdf')] },
    { title: 'Companies Incorporated Outside India', urls: [pdf('93476bos-aps5940-p2-ch11.pdf')] },
    { title: 'The Limited Liability Partnership Act 2008', urls: [pdf('93477bos-aps5940-p2-ch12.pdf')] },
    { title: 'The General Clauses Act 1897', urls: [pdf('93481bos-aps5940-p2-olc1.pdf')] },
    { title: 'Interpretation of Statutes', urls: [pdf('93482bos-aps5940-p2-olc2.pdf')] },
    { title: 'The Foreign Exchange Management Act 1999', urls: [pdf('93483bos-aps5940-p2-olc3.pdf')] },
  ],

  // Paper 3: Taxation — Section A Income-tax (9 ch) followed by Section B GST (15 ch)
  3: [
    { title: 'Basic Concepts', urls: [pdf('93394bos-aps5909-ch1.pdf')] },
    { title: 'Residential Status and Scope of Total Income', urls: [pdf('93395bos-aps5909-ch2.pdf')] },
    {
      title: 'Heads of Income',
      urls: [
        pdf('93396bos-aps5909-ch3u1.pdf'), pdf('93397bos-aps5909-ch3u2.pdf'), pdf('93398bos-aps5909-ch3u3.pdf'),
        pdf('93399bos-aps5909-ch3u4.pdf'), pdf('93400bos-aps5909-ch3u5.pdf'),
      ],
      units: [
        { title: 'Salaries', url: pdf('93396bos-aps5909-ch3u1.pdf') },
        { title: 'Income from House Property', url: pdf('93397bos-aps5909-ch3u2.pdf'), aliases: ['House Property'] },
        { title: 'Profits and Gains of Business or Profession', url: pdf('93398bos-aps5909-ch3u3.pdf') },
        { title: 'Capital Gains', url: pdf('93399bos-aps5909-ch3u4.pdf') },
        { title: 'Income from Other Sources', url: pdf('93400bos-aps5909-ch3u5.pdf'), aliases: ['Other Sources'] },
      ],
    },
    { title: 'Income of Other Persons Included in Total Income of Assessee', urls: [pdf('93401bos-aps5909-ch4.pdf')] },
    { title: 'Set-off or Carry Forward and Set-off of Losses', urls: [pdf('93402bos-aps5909-ch5.pdf')] },
    { title: 'Deductions from Gross Total Income', urls: [pdf('93403bos-aps5909-ch6.pdf')] },
    { title: 'Tax Deduction or Collection at Source and Advance Tax', urls: [pdf('93465bos-aps5909-ch7.pdf')] },
    { title: 'Provisions for Filing Return of Income and Self Assessment', urls: [pdf('93404bos-aps5909-ch8.pdf')] },
    { title: 'Income Tax Liability Computation and Optimisation', urls: [pdf('93405bos-aps5909-ch9.pdf')] },
    // Section B: GST
    { title: 'GST in India An Introduction', urls: [pdf('93618bos-aps6021-p3b-may2027-ch1.pdf')] },
    { title: 'Supply under GST', urls: [pdf('93619bos-aps6021-p3b-may2027-ch2.pdf')] },
    { title: 'Charge of GST', urls: [pdf('93620bos-aps6021-p3b-may2027-ch3.pdf')] },
    { title: 'Place of Supply', urls: [pdf('93621bos-aps6021-p3b-may2027-ch4.pdf')] },
    { title: 'Exemptions from GST', urls: [pdf('93622bos-aps6021-p3b-may2027-ch5.pdf')] },
    { title: 'Time of Supply', urls: [pdf('93623bos-aps6021-p3b-may2027-ch6.pdf')] },
    { title: 'Value of Supply', urls: [pdf('93624bos-aps6021-p3b-may2027-ch7.pdf')] },
    { title: 'Input Tax Credit', urls: [pdf('93797bos-aps6021-p3b-may2027-ch8.pdf')] },
    { title: 'Registration', urls: [pdf('93798bos-aps6021-p3b-may2027-ch9.pdf')] },
    { title: 'Tax Invoice Credit and Debit Notes', urls: [pdf('93799bos-aps6021-p3b-may2027-ch10.pdf')] },
    { title: 'Accounts and Records', urls: [pdf('93800bos-aps6021-p3b-may2027-ch11.pdf')] },
    { title: 'E-Way Bill', urls: [pdf('93801bos-aps6021-p3b-may2027-ch12.pdf')] },
    { title: 'Payment of Tax', urls: [pdf('93802bos-aps6021-p3b-may2027-ch13.pdf')] },
    { title: 'Tax Deduction at Source and Collection of Tax at Source', urls: [pdf('93803bos-aps6021-p3b-may2027-ch14.pdf')] },
    { title: 'Returns', urls: [pdf('93804bos-aps6021-p3b-may2027-ch15.pdf')] },
  ],

  // Paper 4: Cost and Management Accounting (sm-inter-p4-may2027)
  4: [
    { title: 'Introduction to Cost and Management Accounting', urls: [pdf('93304bos-aps5870-ch1.pdf')] },
    { title: 'Material Cost', urls: [pdf('93305bos-aps5870-ch2.pdf')] },
    { title: 'Employee Cost and Direct Expenses', urls: [pdf('93306bos-aps5870-ch3.pdf')] },
    { title: 'Overheads Absorption Costing Method', urls: [pdf('93307bos-aps5870-ch4.pdf')] },
    { title: 'Activity Based Costing', urls: [pdf('93308bos-aps5870-ch5.pdf')] },
    { title: 'Cost Sheet', urls: [pdf('93309bos-aps5870-ch6.pdf')] },
    { title: 'Cost Accounting Systems', urls: [pdf('93310bos-aps5870-ch7.pdf')] },
    { title: 'Unit and Batch Costing', urls: [pdf('93311bos-aps5870-ch8.pdf')] },
    { title: 'Job Costing', urls: [pdf('93312bos-aps5870-ch9.pdf')] },
    { title: 'Process and Operation Costing', urls: [pdf('93313bos-aps5870-ch10.pdf')] },
    { title: 'Joint Products and By Products', urls: [pdf('93314bos-aps5870-ch11.pdf')] },
    { title: 'Service Costing', urls: [pdf('93315bos-aps5870-ch12.pdf')] },
    { title: 'Standard Costing', urls: [pdf('93316bos-aps5870-ch13.pdf')] },
    { title: 'Marginal Costing', urls: [pdf('93317bos-aps5870-ch14.pdf')] },
    { title: 'Budgets and Budgetary Control', urls: [pdf('93318bos-aps5870-ch15.pdf')] },
  ],

  // Paper 5: Auditing and Ethics (sm-inter-p5-may2027) — 11 chapters in the new book
  5: [
    { title: 'Nature Objective and Scope of Audit', urls: [pdf('93332bos-aps5884-ch1.pdf')] },
    { title: 'Audit Strategy Audit Planning and Audit Programme', urls: [pdf('93333bos-aps5884-ch2.pdf')] },
    { title: 'Risk Assessment and Internal Control', urls: [pdf('93334bos-aps5884-ch3.pdf')] },
    { title: 'Audit Evidence', urls: [pdf('93335bos-aps5884-ch4.pdf')] },
    { title: 'Audit of Items of Financial Statements', urls: [pdf('93336bos-aps5884-ch5.pdf')] },
    { title: 'Audit Documentation', urls: [pdf('93337bos-aps5884-ch6.pdf')] },
    { title: 'Completion and Review', urls: [pdf('93338bos-aps5884-ch7.pdf')] },
    { title: 'Audit Report', urls: [pdf('93339bos-aps5884-ch8.pdf')] },
    { title: 'Special Features of Audit of Different Type of Entities', urls: [pdf('93340bos-aps5884-ch9.pdf')] },
    { title: 'Audit of Banks', urls: [pdf('93341bos-aps5884-ch10.pdf')] },
    { title: 'Ethics and Terms of Audit Engagements', urls: [pdf('93342bos-aps5884-ch11.pdf')] },
  ],

  // Paper 6: Section A Financial Management (May 2026 ed.) then Section B Strategic Management (May 2027 ed.)
  6: [
    { title: 'Scope and Objectives of Financial Management', urls: [pdf('87737bos280825-ch1.pdf')] },
    { title: 'Types of Financing', urls: [pdf('87738bos280825-ch2.pdf')] },
    { title: 'Financial Analysis and Planning Ratio Analysis', urls: [pdf('87739bos280825-ch3.pdf')] },
    { title: 'Cost of Capital', urls: [pdf('87740bos-280825-ch4.pdf')] },
    { title: 'Financing Decisions Capital Structure', urls: [pdf('87741bos280825-ch5.pdf')] },
    {
      title: 'Financing Decisions Leverages',
      urls: [pdf('87742bos-28082025-ch6.pdf'), pdf('87743bos280825-appdx.pdf')],
    },
    { title: 'Investment Decisions', urls: [pdf('87745bos280825-ch7.pdf')] },
    { title: 'Dividend Decision', urls: [pdf('87746bos280825-ch8.pdf')] },
    {
      title: 'Management of Working Capital',
      urls: [
        pdf('88440bos280825-cp9u1.pdf'), pdf('87748bos280825-cp9u2.pdf'), pdf('87749bos280825-cp9u3.pdf'),
        pdf('87750bos280825-cp9u4.pdf'), pdf('87751bos280825-cp9u5.pdf'), pdf('87752bos280825-cp9u6.pdf'),
        pdf('87753bos280825-appdx-m2.pdf'),
      ],
    },
    { title: 'Introduction to Strategic Management', urls: [pdf('93344bos-aps5885-ch1.pdf')] },
    { title: 'Strategic Analysis External Environment', urls: [pdf('93345bos-aps5885-ch2.pdf')] },
    { title: 'Strategic Analysis Internal Environment', urls: [pdf('93346bos-aps5885-ch3.pdf')] },
    { title: 'Strategic Choices', urls: [pdf('93347bos-aps5885-ch4.pdf')] },
    { title: 'Strategy Implementation and Evaluation', urls: [pdf('93348bos-aps5885-ch5.pdf')] },
  ],
};

/**
 * Explicit mappings for app chapters whose names differ from (or combine /
 * split) the current ICAI book structure. Key: `${paperNumber}:${normalizedName}`.
 */
const CHAPTER_NAME_OVERRIDES: Record<string, string[]> = {
  // Exempt-incomes chapter is covered inside the Residential Status chapter of the new book.
  '3:incomes which do not form part of total income': [pdf('93395bos-aps5909-ch2.pdf')],
  '3:computation of total income and tax payable': [pdf('93405bos-aps5909-ch9.pdf')],
  '3:advance tax tds and tcs': [pdf('93465bos-aps5909-ch7.pdf')],
  // App combines two ICAI chapters into one — merge both PDFs.
  '3:time and value of supply': [
    pdf('93623bos-aps6021-p3b-may2027-ch6.pdf'),
    pdf('93624bos-aps6021-p3b-may2027-ch7.pdf'),
  ],
  '3:registration tax invoice and e way bill under gst': [
    pdf('93798bos-aps6021-p3b-may2027-ch9.pdf'),
    pdf('93799bos-aps6021-p3b-may2027-ch10.pdf'),
    pdf('93801bos-aps6021-p3b-may2027-ch12.pdf'),
  ],
  '3:payment of tax and returns under gst': [
    pdf('93802bos-aps6021-p3b-may2027-ch13.pdf'),
    pdf('93804bos-aps6021-p3b-may2027-ch15.pdf'),
  ],
};

/** Papers whose app chapter list matches the ICAI book 1:1 in order (safe positional fallback). */
const ORDER_FALLBACK_PAPERS = new Set([1, 4]);

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** 0..1 similarity: token Jaccard, boosted when one name contains the other. */
function nameScore(aNorm: string, bNorm: string): number {
  if (!aNorm || !bNorm) return 0;
  if (aNorm === bNorm) return 1;
  const a = new Set(aNorm.split(' '));
  const b = new Set(bNorm.split(' '));
  let inter = 0;
  a.forEach((t) => { if (b.has(t)) inter += 1; });
  let score = inter / (a.size + b.size - inter);
  if (aNorm.includes(bNorm) || bNorm.includes(aNorm)) score = Math.max(score, 0.9);
  return score;
}

export function getPaperBookLinks(paper: Pick<Paper, 'level' | 'number'>): BookLink[] {
  if (paper.level !== 'Intermediate') return [];
  return INTERMEDIATE_BOOK_PAGES[paper.number] ?? [];
}

/**
 * Direct ICAI PDF(s) for a chapter (all unit PDFs when ICAI splits the chapter),
 * matched to the app's chapter by name first, then by position for papers whose
 * lists align 1:1. Returns null when no confident match exists.
 */
export function getChapterPdfSet(
  paper: Pick<Paper, 'level' | 'number'>,
  chapterName: string,
  chapterIndex?: number,
): string[] | null {
  if (paper.level !== 'Intermediate') return null;
  const entries = CHAPTER_PDFS[paper.number];
  if (!entries || entries.length === 0) return null;

  const dbNorm = normalizeName(chapterName);
  const override = CHAPTER_NAME_OVERRIDES[`${paper.number}:${dbNorm}`];
  if (override) return override;

  let bestEntry: ChapterEntry | null = null;
  let bestEntryScore = 0;
  let bestUnitUrl: string | null = null;
  let bestUnitScore = 0;

  // App splits "Heads of Income" into per-head chapters — match those against unit titles.
  const stripped = dbNorm.replace(/^heads of income\s*/, '');

  for (const entry of entries) {
    const s = nameScore(dbNorm, normalizeName(entry.title));
    if (s > bestEntryScore) { bestEntryScore = s; bestEntry = entry; }
    if (entry.units) {
      for (const unit of entry.units) {
        let us = nameScore(stripped, normalizeName(unit.title));
        for (const alias of unit.aliases ?? []) {
          us = Math.max(us, nameScore(stripped, normalizeName(alias)));
        }
        if (us > bestUnitScore) { bestUnitScore = us; bestUnitUrl = unit.url; }
      }
    }
  }

  if (bestUnitUrl && bestUnitScore >= 0.8 && bestUnitScore >= bestEntryScore) return [bestUnitUrl];
  if (bestEntry && bestEntryScore >= 0.55) return bestEntry.urls;
  if (bestUnitUrl && bestUnitScore >= 0.8) return [bestUnitUrl];
  if (
    ORDER_FALLBACK_PAPERS.has(paper.number) &&
    chapterIndex != null &&
    entries[chapterIndex]
  ) {
    return entries[chapterIndex].urls;
  }
  return null;
}

/** Fallback book page for a chapter (picks the right section for split papers 3 & 6). */
export function getChapterBookPage(paper: Pick<Paper, 'level' | 'number' | 'name'>, chapterName: string): string | null {
  const links = getPaperBookLinks(paper);
  if (links.length === 0) return null;
  if (paper.number === 3) {
    return /gst/i.test(chapterName) ? links[1].url : links[0].url;
  }
  if (paper.number === 6) {
    return /strategic|strategy/i.test(chapterName) ? links[1].url : links[0].url;
  }
  return links[0].url;
}

/* ------------------------------------------------------------------ */
/* Opening books                                                       */
/* ------------------------------------------------------------------ */

/** Try to open in a new tab. Returns false when the popup was blocked. */
function openInNewTab(url: string): boolean {
  try {
    // NOTE: no 'noopener' here — with noopener window.open always returns null,
    // which would hide the "popup blocked" case from us.
    return !!window.open(url, '_blank', 'noreferrer');
  } catch {
    return false;
  }
}

/** Open in a new tab if possible; otherwise navigate this tab (popup blocked, e.g. app embedded in a preview frame). */
function openInNewTabOrSameTab(url: string): void {
  if (!openInNewTab(url)) {
    window.location.href = url;
  }
}

/**
 * Open a URL in the browser: new tab on desktop/iOS; on Android PDFs also get
 * an xnotes-app attempt (deep-link) with a timed browser fallback. Used for
 * ICAI book *pages* and for direct PDFs on non-Android devices.
 */
export function openBookSmart(url: string): void {
  const isPdf = /\.pdf($|[?#])/i.test(url);
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);

  if (isAndroid && isPdf) {
    try {
      const u = new URL(url);
      const intentUrl =
        `intent://${u.host}${u.pathname}${u.search}` +
        `#Intent;scheme=https;type=application/pdf;package=com.xnotes;` +
        `S.browser_fallback_url=${encodeURIComponent(url)};end`;
      window.location.href = intentUrl;
      // If xnotes didn't take over (intent blocked in this browser/PWA, or
      // xnotes failed to load it), the page stays visible — after a short
      // delay, fall back to opening the PDF here. If the user did switch to
      // xnotes, the page hides and we cancel the fallback.
      const timer = window.setTimeout(() => {
        if (!document.hidden) openInNewTabOrSameTab(url);
      }, 2500);
      document.addEventListener(
        'visibilitychange',
        () => { if (document.hidden) window.clearTimeout(timer); },
        { once: true },
      );
      return;
    } catch {
      // fall through to browser tab
    }
  }
  openInNewTabOrSameTab(url);
}

/** Download filename that keeps the tablet library organized: Inter-P1-Advanced-Accounting-Ch04-….pdf */
function chapterFileName(paper: Paper, chapterName: string, chapterIndex?: number): string {
  const clean = (s: string) => s.replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '');
  const paperPart = clean(paper.name || `Paper ${paper.number}`).slice(0, 40);
  const chapPart = clean(chapterName).slice(0, 55);
  const num = chapterIndex != null ? `-Ch${String(chapterIndex + 1).padStart(2, '0')}` : '';
  return `Inter-P${paper.number}-${paperPart}${num}-${chapPart}.pdf`;
}

/**
 * Download a chapter's PDF(s) through our /api/book relay (ICAI's CDN sends no
 * CORS headers), merging unit PDFs into ONE chapter PDF when there are several.
 */
async function fetchChapterBlob(urls: string[], fileName: string): Promise<Blob> {
  const parts: ArrayBuffer[] = [];
  for (const u of urls) {
    const proxied = `/api/book?url=${encodeURIComponent(u)}&name=${encodeURIComponent(fileName)}`;
    const res = await fetch(proxied);
    if (!res.ok) throw new Error(`Download failed (${res.status})`);
    parts.push(await res.arrayBuffer());
  }
  if (parts.length === 1) {
    return new Blob([parts[0]], { type: 'application/pdf' });
  }
  try {
    const { PDFDocument } = await import('pdf-lib');
    const merged = await PDFDocument.create();
    for (const buf of parts) {
      const src = await PDFDocument.load(buf);
      const pages = await merged.copyPages(src, src.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
    }
    const bytes = await merged.save();
    return new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
  } catch {
    // If merging fails for any reason, hand over the first PDF rather than nothing.
    return new Blob([parts[0]], { type: 'application/pdf' });
  }
}

type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

/**
 * Offer the downloaded PDF to other apps (the user picks xnotes in the system
 * share sheet — that's how Android lets a web page hand a *file* to an app).
 * Falls back to saving the file into the device's Downloads folder.
 */
async function shareOrDownload(blob: Blob, fileName: string): Promise<ShareOutcome> {
  const file = new File([blob], fileName, { type: 'application/pdf' });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  if (nav.canShare && nav.share && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: fileName });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'cancelled';
      // fall through to download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

export type ChapterBookResult = 'shared' | 'downloaded' | 'cancelled' | 'opened' | 'none';

/**
 * Open/send a chapter's book:
 * - Android tablet/phone: download the chapter PDF (all units merged into one
 *   file), then open the system share sheet so the user can send it straight
 *   into xnotes, where it is stored permanently for reading/annotating.
 * - Laptop/iOS: open the PDF (or the ICAI book page for multi-unit chapters)
 *   in a new browser tab.
 * Throws when a download fails (caller shows an error note).
 */
export async function openChapterBook(
  paper: Paper,
  chapterName: string,
  chapterIndex?: number,
): Promise<ChapterBookResult> {
  const urls = getChapterPdfSet(paper, chapterName, chapterIndex);
  const page = getChapterBookPage(paper, chapterName);

  if (!urls) {
    if (page) { openBookSmart(page); return 'opened'; }
    return 'none';
  }

  const isAndroid = /Android/i.test(navigator.userAgent || '');

  if (!isAndroid) {
    if (urls.length === 1) { openBookSmart(urls[0]); return 'opened'; }
    if (page) { openBookSmart(page); return 'opened'; }
    openBookSmart(urls[0]);
    return 'opened';
  }

  const fileName = chapterFileName(paper, chapterName, chapterIndex);
  const blob = await fetchChapterBlob(urls, fileName);
  return shareOrDownload(blob, fileName);
}
