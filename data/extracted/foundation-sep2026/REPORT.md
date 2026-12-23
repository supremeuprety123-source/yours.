# CA Foundation — September 2026 Extraction Report

**Status: FOR REVIEW ONLY. Nothing has been imported into the app or merged to production.**
Branch: `arena/cee4e4fb-yours` (production `main` untouched).

## 1. Source PDFs (official ICAI, `resource.cdn.icai.org`)

| Paper | Question paper | Suggested answers |
|---|---|---|
| P1 Accounting | `94143bos-aps6246-fnd-sep2026-p1.pdf` (16 pp.) | `95040bos-accounting061126.pdf` |
| P2 Business Laws | `94162bos-aps6246-fnd-sep2026-p2.pdf` (40 pp.) | `95041bos-paper2-2061126.pdf` |
| P3 Quantitative Aptitude | `94179bos-aps6246-fnd-sep2026-p3.pdf` (64 pp, 100 MCQs) | `95042bos-paper3-2061126.pdf` (+ Answer Key table) |
| P4 Business Economics | `94331bos-aps6246-fnd-sep2026-p4.pdf` — **fetch failed (HTTP 500 ×3); questions taken from SA restatements** | `95043bos-paper4-2061126.pdf` (+ Answer Key table) |

ICAI IPR: content is linked/downloaded for study only; PDFs are **not** stored in this repo.

## 2. Extraction counts

| File | Records | Verified vs official key/SA | Matched (flagged) | Unmatched |
|---|---|---|---|---|
| `accounting.json` (P1, descriptive) | 23 | 11 (all of Q1) | 6 (Q2–Q4) | 6 (Q5–Q6) |
| `business-laws.json` (P2, descriptive) | 24 | 0 | 22 (Q1–Q5, Q6a) | 2 (Q6b, Q6c) |
| `quantitative-aptitude.json` (P3, 100 MCQ) | 100 | 95 | 1 (Q99 — key discrepancy) | 4 (Q10, Q19, Q25, Q35) |
| `business-economics.json` (P4, 100 MCQ) | 100 | 99 | 1 (Q96 — key discrepancy) | 0 |
| **Total** | **247** | | | |

P1/P2 are descriptive papers (Q1 compulsory + any 4 of Q2–Q6): stored with `options: []`, never given invented options. P3/P4 are 100-MCQ papers (−¼ per wrong answer).

## 3. Answer-matching report

- **P1:** Q1(a) T/F verdicts F, F, T, F, T, F and Q1(b)/(c) journals matched to SA. Q2(a) depreciation ₹8,000 p.a. (2020–22) with ICAI's 4 sanctioned alternatives; Q2(b) suspense rectifications; Q3(a) sales ₹3,20,000, GP ₹1,59,200, NP ₹41,100; Q3(b) single entry Bharat→Amit ₹3,230; Q4(a) realisation profit ₹57,000; Q4(b) GP ₹2,00,000, NP ₹1,40,000, manager's commission ₹7,000. **Q5–Q6 solutions are beyond the fetcher's 30-page parse limit of the SA PDF → unmatched (not guessed).**
- **P2:** Q1–Q5(c) and Q6(a) matched to SA (incl. Q3(a) ₹9.60 cr / ₹9.75 cr claims, Q4(a) damages ₹5,00,000 + ₹25,00,000, Q5(a) ₹30,000 loss / ₹9,000 profit). SA fetch truncated inside Q6(a)(iii); **Q6(b) (privity exceptions OR consideration rules) and Q6(c) (unpaid seller) unmatched.**
- **P3:** all 100 answers from the SA Answer Key; spot-checked by independent calculation (all agree except flagged items below). ICAI itself marks Q10/Q19/Q35 `(*)` = "None of the options were correct" (independently confirmed: Q19 true value X/(X−1); Q35 true MD = 12; Q10 only Project P's NPV 24.98 matches the list) and accepts **both (A) and (D)** for Q25.
- **P4:** all 100 answers from the SA Answer Key; numerical items independently recomputed and agree (M1 ₹15,450 / M3 ₹22,450 / M4 ₹26,900; FD identities ₹21,100 cr etc.).

## 4. Unmatched / uncertain list (manual verification needed)

**P1 Accounting**
1. Q5(a)(i) Bank Reconciliation (Rajlaxmi) — solution beyond SA parse limit.
2. Q5(a)(ii) Stock ascertainment — **question text garbled in QP fetch** (sale-or-return clause interleaved); reconstruction flagged in-record; solution also pending.
3. Q5(b) Youth Club subscriptions; Q5(c) Sapna Ltd share issue; Q6(a) Prashant Ltd redemption; Q6(b) advantages of double entry — solutions pending (same limit).

**P2 Business Laws**
4. Q6(b) — privity exceptions OR six rules of consideration: SA answer not returned.
5. Q6(c) — unpaid seller & remedies: SA answer not returned.
6. Q6(a)(iii) — tail of Section 117 compensation list cut off mid-sentence.
7. Q2(c)(i) — QP opening words garbled; reconstructed from SA restatement.

**P3 Quantitative Aptitude**
8. Q10, Q19, Q35 — ICAI key: none of the options correct (stored with empty `correct_option`).
9. Q25 — ICAI key accepts (A) **and** (D): needs your decision (pick one / drop question).
10. Q99 — **key discrepancy**: key says −√(2/3); computation gives +√(3/8) ≈ +0.61 (not an option). Stored per key, flagged.

**P4 Business Economics**
11. Q1 — diagram-dependent (demand curve Ep=0 ⇒ vertical curve per key); QP PDF unreachable, verify diagram.
12. Q15 — options (A) "normal profits" and (D) "no profit no loss" are synonymous; key = (A).
13. Q30 — option (B) reconstructed from chunk-boundary fragments.
14. Q96 — **key discrepancy**: key says (A) "Prosperous and self-reliant"; standard textbook position is (B) underdeveloped/stagnant. Stored per key, flagged.

## 5. Method & integrity notes

- PDFs fetched page-by-page via the page fetcher (sandbox direct egress to ICAI is blocked). QP text layers garble two-column layouts and formula glyphs; where the SA restates a question cleanly, the SA wording was used and the reconstruction flagged in `notes`.
- **No answer was guessed.** Every stored answer traces to the official suggested answers/key; discrepancies are recorded, never silently "corrected".
- Chapter labels follow the standard Foundation unit scheme (my labels, not ICAI's).

## 6. Recommended next steps (awaiting your approval)

1. Close items 1–7 by opening the 4 SA PDFs on a normal connection (or running `scripts/extract_papers.py` locally) — P1 Q5–Q6 and P2 Q6b/c solutions.
2. Decide items 8–14 (esp. Q25 dual key, Q99, Q96).
3. Only then: convert the MCQ records (P3 + P4, minus excluded items) to the app's `PracticeQuestion` format in `src/data/practiceQuestions.ts`; keep P1/P2 descriptive sets as a separate PYQ bank (not MCQ-compatible).
4. Production merge only after your approval, per standing rule.

## 7. Addendum (2026-12-23): imported into the app

Per user decision, the MCQs were imported into the app's practice bank
(`src/data/practiceQuestions.ts`, via `scripts/import_foundation_sep2026.py`)
and the descriptive sets were wired into a new **PYQ Papers** page
(`src/pages/PyqViewer.tsx` + generated `src/data/descriptivePyq.ts`).

- P3: 97 imported (Q25 → A per user decision; Q99 kept per ICAI key).
  **Excluded: Q10, Q19, Q35** — ICAI's own key declares no correct option, so
  they cannot be graded honestly in the MCQ bank; they remain in
  `quantitative-aptitude.json`.
- P4: 100 imported (Q96 kept per ICAI key; Q1 diagram caveat stands).
- P1/P2: 47 descriptive questions shown in the PYQ viewer with answer
  outlines where extracted; Q5–Q6 (P1) and Q6b/c (P2) still pending.
