# CA Intermediate past-paper extraction — status & pipeline

_Last updated: 2026-12-22. Source of truth for URLs: `src/components/PastPaperLibrary.tsx` (on `main`)._

## What exists now

| Artifact | Purpose |
| --- | --- |
| `data/paperSources.json` | Machine-readable manifest of **all 162 PDF sources / 92 entries**, generated from `PastPaperLibrary.tsx` by `scripts/build_manifest.py`. |
| `scripts/build_manifest.py` | Regenerates the manifest from the library component (run after any library link change). |
| `scripts/extract_papers.py` | Phase-1 downloader + text extractor (run on a machine with normal internet; outputs to gitignored `extraction/`). |
| `src/data/practiceQuestions.ts` | Existing app practice format (`PracticeQuestion` type) that extracted MCQs must map into. |

## Source counts (verified against the library code)

| Kind | Question PDFs | Separate answer PDFs |
| --- | --- | --- |
| PYQ (8 sessions, Sep 2026 → May 2024) | 48 | 50 (May 2025 P3 & P6 have 2 files each) |
| RTP (Jan 2027, Sep 2026, Jan 2026, Sep 2025) | 24 | 0 — solutions are inside the RTP PDF |
| MTP (Sep 2025 & May 2025, Series I/II) | 20 | 20 |
| **Total** | **92** | **70** → **162 sources** |

This matches the hand-written manifest totals exactly (spot-checks passed).

## Corrections to the hand-written manifest

1. **MTP URLs are not missing** — the library code stores them: question papers are
   Google Drive links (`drive.google.com/file/d/…`) and answers are
   `boslive.icai.org/mock_test_paper/…` PDFs. These are now in `paperSources.json`.
2. **MTP Paper 3 (Taxation) really is absent** from the library (only P1, P2, P4, P5, P6
   for each of the 4 series). Recorded as a gap in the manifest metadata.
3. **No January 2027 PYQ yet** — that session's row in the library is empty (Jan 2027
   entries are RTP only).
4. Branch note: this session's branch predates the Past Paper Library commits on `main`;
   the files added here are new (`data/`, `scripts/`, `docs/`), so merging later is conflict-free.

## Extraction feasibility (sampled)

- Downloaded-and-parsed sample: **Sep 2026 P1 question paper** (`94131bos-aps4903-int-sep2026-p1.pdf`)
  via the page-fetch tool — 32 pages, clean text: Part I has 30-mark MCQs (Case Scenario-I
  Q1–4 with options A–D extracted cleanly) and Part II descriptive questions.
- ICAI papers are born-digital text PDFs, so per-page text extraction should work for nearly all.
- **Sandbox limitation:** this workspace's direct internet is restricted to GitHub/npm/PyPI,
  so bulk ICAI/Drive downloads cannot run here. Phase 1 must run on a normal machine
  (`python3 scripts/extract_papers.py`, needs `pip install pypdf`), or in small
  fetch batches through the assistant (slow).

## Target record format

Phase-2 output (one JSON record per question) extends the app's `PracticeQuestion`:

```jsonc
{
  // app fields (src/data/practiceQuestions.ts)
  "id": "pyq-sep2026-p1-q01",
  "level": "Intermediate",
  "paper_id": "inter-p1",
  "subject": "Advanced Accounting",
  "chapter": "Accounting Standards",        // from the paper's chapter mapping; null until tagged
  "topic": null,
  "difficulty": "Medium",                    // null until tagged — never guessed silently
  "question": "…exact text incl. case scenario where applicable…",
  "options": [{"id": "A", "text": "…"}, {"id": "B", "text": "…"}, {"id": "C", "text": "…"}, {"id": "D", "text": "…"}],
  "correct_option": "B",
  "explanation": "…official working from the suggested-answer PDF…",
  // provenance fields (kept alongside; used to build the app records)
  "kind": "PYQ",                             // PYQ | RTP | MTP
  "session": "September 2026", "year": "2026", "series": null,
  "paper": 1, "group": "Group I",
  "part": "Part I (MCQ)" ,                   // Part II descriptive questions get part="Part II (Descriptive)", options=[]
  "questionNumber": 1,
  "sourceQuestionUrl": "https://resource.cdn.icai.org/94131…p1.pdf",
  "sourceAnswerUrl": "https://resource.cdn.icai.org/94853…sa1.pdf",
  "answerVerbatim": "B",
  "verificationStatus": "verified"           // unverified | matched | verified | failed | unreadable
}
```

Rules (from the manifest instructions): never invent options/answers; descriptive
questions are stored separately with `options: []`; duplicate questions across sessions
keep separate records (flagged via a shared text hash); anything unmatched is marked,
not guessed.

## Pipeline phases

1. **Phase 1 — download + text (script ready):** `scripts/extract_papers.py` →
   `extraction/pdfs/`, `extraction/text/`, `extraction/status.json`, `extraction/failed.json`.
   Drive MTP papers convert to direct-download links automatically (large-file virus-scan
   interstitials, if hit, are reported in `failed.json`; `gdown` is the fallback).
2. **Phase 2 — parse & match (next):** per paper, split Part I MCQs (incl. case scenarios)
   and Part II descriptive questions from the extracted text; read the official answer
   (suggested-answer PDFs carry the key/workings) and match by question number;
   verify every MCQ's correct option against the answer PDF (`verificationStatus`).
   Suggested order: Sep 2026 → May 2026 → Jan 2026 → Sep 2025 → May 2025 → Jan 2025 →
   Sep 2024 → May 2024 PYQs, then RTPs, then MTPs.
3. **Phase 3 — tag & import:** assign chapter/topic/difficulty (manual or assisted tagging,
   marked unverified until checked), dedupe-hash, then append to
   `src/data/practiceQuestions.ts` (or a new data file with the same type) and wire
   session/group metadata into the Practice page. Requires separate approval + PR.

## Current status

- Manifest catalogued: **162 / 162 URLs**
- Download-verified: **1 / 162** (Sep 2026 P1 QP sample fetched & parsed successfully)
- Text extracted into repo: **0** (phase 1 not yet run — see sandbox limitation above)
- MCQ records produced: **0** (phase 2 not started)
- Gaps: MTP Paper 3 absent from library; no Jan 2027 PYQ; RTP answers not separate files
