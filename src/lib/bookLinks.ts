import type { Paper } from './types';

/**
 * ICAI Intermediate study-material ("book") links, from
 * https://www.icai.org/post/intermediate-nset (latest applicable editions).
 * Keyed by paper number — only applied to Intermediate papers (Foundation
 * paper numbers overlap, so callers must check level === 'Intermediate').
 */
export interface BookLink {
  label: string;
  url: string;
}

const CDN = 'https://resource.cdn.icai.org';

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

/**
 * Direct chapter PDFs where ICAI publishes a chapter as a single PDF
 * (key: `${paperNumber}:${normalizedChapterName}`).
 * Chapters that ICAI splits into multiple unit PDFs fall back to the
 * paper book page instead. Extend this map paper by paper.
 */
const CHAPTER_PDF_OVERRIDES: Record<string, string> = {
  // Paper 1 Advanced Accounting (May 2027 edition, bos-int-p1-may2027-exam)
  '1:introduction to accounting standards': `${CDN}/93350bos-aps5886-ch1.pdf`,
  '1:framework for preparation of financial statements': `${CDN}/93351bos-aps5886-ch2.pdf`,
  '1:applicability of accounting standards': `${CDN}/93352bos-aps5886-ch3.pdf`,
  '1:buyback of securities and equity shares with differential rights': `${CDN}/93487bos-aps5886-ch12.pdf`,
  '1:amalgamation of companies': `${CDN}/93488bos-aps5886-ch13.pdf`,
  '1:internal reconstruction': `${CDN}/93489bos-aps5886-ch14.pdf`,
  '1:accounting for branches including foreign branches': `${CDN}/93490bos-aps5886-ch15.pdf`,
};

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Book page links for a paper (empty unless Intermediate with a known number). */
export function getPaperBookLinks(paper: Pick<Paper, 'level' | 'number'>): BookLink[] {
  if (paper.level !== 'Intermediate') return [];
  return INTERMEDIATE_BOOK_PAGES[paper.number] ?? [];
}

/** Direct chapter PDF if ICAI publishes that chapter as one PDF, else null. */
export function getChapterPdfUrl(paper: Pick<Paper, 'level' | 'number'>, chapterName: string): string | null {
  if (paper.level !== 'Intermediate') return null;
  return CHAPTER_PDF_OVERRIDES[`${paper.number}:${normalizeName(chapterName)}`] ?? null;
}

/** Fallback book page for a chapter (picks the right section for split papers 3 & 6). */
export function getChapterBookPage(paper: Pick<Paper, 'level' | 'number' | 'name'>, chapterName: string): string | null {
  const links = getPaperBookLinks(paper);
  if (links.length === 0) return null;
  if (paper.number === 3) {
    return /gst/i.test(chapterName) ? links[1].url : links[0].url;
  }
  if (paper.number === 6) {
    return /strategic/i.test(chapterName) ? links[1].url : links[0].url;
  }
  return links[0].url;
}

/**
 * Open a book/PDF the right way for this device:
 * - Android (tablet/phone): try to open the PDF directly in the xnotes app
 *   (com.xnotes — verified it registers an ACTION_VIEW handler for
 *   application/pdf). If xnotes can't handle the link or isn't installed,
 *   Chrome falls back to opening the PDF in the browser.
 * - Laptop/desktop/iOS: open in a new browser tab (PDF viewer there).
 * Non-PDF ICAI pages always open in a new tab.
 */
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

/** Open the right book for a chapter: direct chapter PDF when available, else the paper book page. */
export function openChapterBook(paper: Paper, chapterName: string): void {
  const pdf = getChapterPdfUrl(paper, chapterName);
  if (pdf) {
    openBookSmart(pdf);
    return;
  }
  const page = getChapterBookPage(paper, chapterName);
  if (page) openBookSmart(page);
}
