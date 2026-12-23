#!/usr/bin/env python3
"""Build data/paperSources.json from src/components/PastPaperLibrary.tsx.

The library component is the source of truth for every PDF link the app
serves (PYQ question papers + suggested answers, RTP PDFs, MTP papers on
Google Drive + boslive.icai.org answer PDFs). This script parses its data
tables and emits a stable, machine-readable manifest for the extraction
pipeline (scripts/extract_papers.py) and for any other tooling/AI.

Usage:
    python3 scripts/build_manifest.py [path-to-PastPaperLibrary.tsx] [output.json]

Defaults: src/components/PastPaperLibrary.tsx -> data/paperSources.json
"""

import json
import re
import sys
from pathlib import Path

CDN = "https://resource.cdn.icai.org"
SUBJECT_PAPER_NUMBER = {
    "Advanced Accounting": 1,
    "Corporate and Other Laws": 2,
    "Taxation": 3,
    "Cost and Management Accounting": 4,
    "Auditing and Ethics": 5,
    "Financial Management and Strategic Management": 6,
}
# RTP spread lines appear in this order in extraResources (verified by URL tokens).
RTP_LINE_SESSIONS = [
    ("January 2027", "2027"),
    ("September 2026", "2026"),
    ("January 2026", "2026"),
    ("September 2025", "2025"),
]


def strings_in(block: str) -> list[str]:
    return re.findall(r"'([^']*)'", block)


def parse_library(src: str) -> dict:
    # const sessions = [ ['September 2026','2026'], ... ] as const;
    m = re.search(r"const\s+sessions\s*=\s*\[(.*?)\]\s*as\s*const\s*;", src, re.S)
    sessions = re.findall(r"\[\s*'([^']+)'\s*,\s*'(\d{4})'\s*\]", m.group(1))
    # const subjects = [ '...', ... ];
    m = re.search(r"const\s+subjects\s*=\s*\[(.*?)\];", src, re.S)
    subjects = strings_in(m.group(1))
    # const ids = [ ['file.pdf',...], ..., [], ];
    m = re.search(r"const\s+ids\s*=\s*\[(.*?)\];", src, re.S)
    id_rows = [
        re.findall(r"'([^']+\.pdf)'", row)
        for row in re.findall(r"\[(.*?)\]", m.group(1), re.S)
        if ".pdf" in row or row.strip() == ""
    ]
    # const suggestedAnswerFiles: Record<...> = { 'Session': ['url',...], ... };
    m = re.search(r"const\s+suggestedAnswerFiles[^=]*=\s*\{(.*?)\n\};", src, re.S)
    answers_by_session = {
        session: re.findall(r"https://[^']+", urls)
        for session, urls in re.findall(r"'([^']+)':\s*\[([^\]]*)\]", m.group(1))
    }
    # const suggestedAnswerFiles2 ... = { 'May 2025': {2:'url',5:'url'} };
    second_answers: dict[str, dict[int, str]] = {}
    m = re.search(r"const\s+suggestedAnswerFiles2[^=]*=\s*\{(.*?)\n\};", src, re.S)
    if m:
        for session, body in re.findall(r"'([^']+)':\s*\{([^}]*)\}", m.group(1)):
            second_answers[session] = {
                int(idx): url for idx, url in re.findall(r"(\d+)\s*:\s*'(https://[^']+)'", body)
            }

    entries: list[dict] = []

    # PYQ entries -----------------------------------------------------------------
    for i, (session, year) in enumerate(sessions):
        files = id_rows[i] if i < len(id_rows) else []
        for j, fname in enumerate(files):
            answer_urls = []
            s_ans = answers_by_session.get(session, [])
            if j < len(s_ans):
                answer_urls.append(s_ans[j])
            second = second_answers.get(session, {}).get(j)
            if second:
                answer_urls.append(second)
            entries.append({
                "id": f"pyq-{slug(session)}-p{j + 1}",
                "kind": "PYQ",
                "session": session,
                "year": year,
                "group": "Group I" if j < 3 else "Group II",
                "paper": j + 1,
                "subject": subjects[j],
                "series": None,
                "questionUrl": f"{CDN}/{fname}",
                "answerUrls": answer_urls,
            })

    # RTP spreads (tuple lines) ---------------------------------------------------
    rtp_lines = [ln for ln in src.splitlines() if "kind:'RTP'" in ln or ("...[[" in ln)]
    rtp_done = 0
    for line in rtp_lines:
        tuples = re.findall(
            r"\[\s*'([^']+)'\s*,\s*'(https://[^']+)'\s*,\s*'(Group [IV]+)'\s*\]", line
        )
        if not tuples:
            continue
        session, year = RTP_LINE_SESSIONS[rtp_done]
        rtp_done += 1
        for subject, url, group in tuples:
            paper_no = SUBJECT_PAPER_NUMBER[subject]
            entries.append({
                "id": f"rtp-{slug(session)}-p{paper_no}",
                "kind": "RTP",
                "session": session,
                "year": year,
                "group": group,
                "paper": paper_no,
                "subject": subject,
                "series": None,
                "questionUrl": url,
                "answerUrls": [],  # RTP solutions are inside the same PDF (library label)
            })

    # MTP object entries (require a real paperUrl — skips the ExtraResource type line) -----
    for obj in re.findall(r"\{[^{}]*kind:'MTP'[^{}]*paperUrl:'[^']+'[^{}]*\}", src):
        def field(name: str) -> str | None:
            mm = re.search(rf"{name}:'([^']*)'", obj)
            return mm.group(1) if mm else None

        subject = field("subject") or ""
        series = field("series") or ""
        session = field("session") or ""
        paper_url = field("paperUrl") or ""
        answer_url = field("answerUrl")
        entries.append({
            "id": f"mtp-{slug(session)}-{slug(series).replace('-series-', 's')}-p{SUBJECT_PAPER_NUMBER.get(subject, '?')}",
            "kind": "MTP",
            "session": session,
            "year": field("year") or "",
            "group": field("group") or "",
            "paper": SUBJECT_PAPER_NUMBER.get(subject),
            "subject": subject,
            "series": series,
            "questionUrl": paper_url,
            "answerUrls": [answer_url] if answer_url else [],
        })

    return {"entries": entries}


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def main() -> None:
    in_path = Path(sys.argv[1] if len(sys.argv) > 1 else "src/components/PastPaperLibrary.tsx")
    out_path = Path(sys.argv[2] if len(sys.argv) > 2 else "data/paperSources.json")
    src = in_path.read_text(encoding="utf-8")
    parsed = parse_library(src)
    entries = parsed["entries"]

    def count(kind: str, answers: bool = False) -> int:
        sel = [e for e in entries if e["kind"] == kind]
        return sum(len(e["answerUrls"]) for e in sel) if answers else len(sel)

    gaps = []
    for e in entries:
        if e["kind"] == "PYQ" and not e["answerUrls"]:
            gaps.append(f"{e['id']}: no suggested-answer PDF in library data")
        if e["kind"] == "MTP" and e["paper"] == 3:
            gaps.append(f"{e['id']}: MTP Paper 3 (Taxation) present")
    if not any(e["kind"] == "MTP" and e["paper"] == 3 for e in entries):
        gaps.append("MTP Paper 3 (Taxation) is not present in PastPaperLibrary.tsx at all")
    if not any(e["kind"] == "PYQ" and e["session"] == "January 2027" for e in entries):
        gaps.append("No January 2027 PYQ entries yet (ids row is empty in the library)")

    manifest = {
        "meta": {
            "title": "CA Intermediate past-paper / RTP / MTP PDF source manifest",
            "generatedFrom": str(in_path),
            "sourceComponent": "src/components/PastPaperLibrary.tsx",
            "notes": (
                "Generated by scripts/build_manifest.py. URLs are copied from the library "
                "component verbatim; nothing has been download-verified yet. PYQ files live "
                "on resource.cdn.icai.org; MTP question papers are Google Drive links and "
                "MTP answers are boslive.icai.org PDFs (see PastPaperLibrary.tsx)."
            ),
            "counts": {
                "pyqQuestionPdfs": count("PYQ"),
                "pyqAnswerPdfs": count("PYQ", answers=True),
                "rtpPdfs": count("RTP"),
                "mtpQuestionPdfs": count("MTP"),
                "mtpAnswerPdfs": count("MTP", answers=True),
                "totalQuestionPdfs": count("PYQ") + count("RTP") + count("MTP"),
                "totalSeparateAnswerPdfs": count("PYQ", True) + count("MTP", True),
                "totalSources": count("PYQ") + count("RTP") + count("MTP")
                + count("PYQ", True) + count("MTP", True),
            },
            "gaps": gaps,
        },
        "entries": entries,
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {out_path}")
    print(json.dumps(manifest["meta"]["counts"], indent=2))
    for g in gaps:
        print("GAP:", g)


if __name__ == "__main__":
    main()
