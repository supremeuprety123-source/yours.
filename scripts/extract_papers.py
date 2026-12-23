#!/usr/bin/env python3
"""Download every PDF in data/paperSources.json and extract its text.

Phase 1 of the paper-extraction pipeline. This script deliberately does NOT
parse MCQs yet — it produces clean per-page text + a status report so the
MCQ/answer-matching step (phase 2) works from verified local files.

Run it on a machine with normal internet access (the Arena sandbox cannot
reach icai.org / Google Drive). PDFs of ICAI material are downloaded for
personal study/extraction only; outputs land in extraction/ (gitignored) —
do not commit the PDFs or extracted full texts.

Usage:
    pip install pypdf            # text extraction backend
    python3 scripts/extract_papers.py [--kind PYQ|RTP|MTP] [--session "May 2026"]
                                      [--limit N] [--outdir extraction] [--skip-existing]

Outputs:
    <outdir>/pdfs/<entryId>-q.pdf, <entryId>-a1.pdf ...   downloaded PDFs
    <outdir>/text/<entryId>-q.txt, <entryId>-a1.txt ...   extracted text (--- page N --- separators)
    <outdir>/status.json                                  per-file record
    <outdir>/failed.json                                  separate failed/incomplete list
"""

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

UA = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36 YoursPaperExtractor/1.0"
    )
}


def drive_direct(url: str) -> str:
    """Turn a Google Drive /file/d/<id>/view link into a direct-download link."""
    m = re.search(r"drive\.google\.com/file/d/([^/]+)/", url)
    if m:
        return f"https://drive.google.com/uc?export=download&id={m.group(1)}"
    return url


def download(url: str, dest: Path, retries: int = 3) -> dict:
    url = drive_direct(url)
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = resp.read()
                ctype = resp.headers.get_content_type()
                status = resp.status
            if ctype == "text/html" and data.lstrip().startswith(b"<"):
                # Drive virus-scan interstitial or an error page, not a PDF.
                # (Install `gdown` and re-run for Drive files if this persists.)
                return {"status": "failed", "httpStatus": status, "bytes": len(data),
                        "error": f"Got HTML instead of PDF (content-type={ctype}); Drive interstitial?"}
            dest.write_bytes(data)
            if not data.startswith(b"%PDF"):
                return {"status": "failed", "httpStatus": status, "bytes": len(data),
                        "error": "Downloaded bytes do not start with %PDF header"}
            return {"status": "downloaded", "httpStatus": status, "bytes": len(data), "error": None}
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError) as exc:
            last_err = str(exc)
            time.sleep(2 * attempt)
    return {"status": "failed", "httpStatus": None, "bytes": 0, "error": last_err}


def extract_text(pdf_path: Path, txt_path: Path) -> dict:
    try:
        from pypdf import PdfReader
    except ImportError:
        try:
            from PyPDF2 import PdfReader  # type: ignore
        except ImportError:
            return {"status": "no-extractor", "pages": None, "chars": 0,
                    "error": "Neither pypdf nor PyPDF2 installed (pip install pypdf)"}
    try:
        reader = PdfReader(str(pdf_path))
        pages = []
        for i, page in enumerate(reader.pages, 1):
            pages.append(f"\n--- page {i} ---\n" + (page.extract_text() or ""))
        text = "".join(pages)
        txt_path.write_text(text, encoding="utf-8")
        return {"status": "extracted", "pages": len(reader.pages), "chars": len(text), "error": None}
    except Exception as exc:  # corrupt/encrypted/unreadable PDF
        return {"status": "unreadable", "pages": None, "chars": 0, "error": str(exc)}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--manifest", default="data/paperSources.json")
    ap.add_argument("--outdir", default="extraction")
    ap.add_argument("--kind", choices=["PYQ", "RTP", "MTP"], help="only this kind")
    ap.add_argument("--session", help="only this session, e.g. 'May 2026'")
    ap.add_argument("--limit", type=int, help="stop after N files (testing)")
    ap.add_argument("--skip-existing", action="store_true", help="reuse already-downloaded PDFs")
    args = ap.parse_args()

    manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    entries = manifest["entries"]
    if args.kind:
        entries = [e for e in entries if e["kind"] == args.kind]
    if args.session:
        entries = [e for e in entries if e["session"] == args.session]

    outdir = Path(args.outdir)
    (outdir / "pdfs").mkdir(parents=True, exist_ok=True)
    (outdir / "text").mkdir(parents=True, exist_ok=True)

    records = []
    done = 0
    for entry in entries:
        files = [("q", entry["questionUrl"])] + [
            (f"a{i + 1}", u) for i, u in enumerate(entry.get("answerUrls", []))
        ]
        for suffix, url in files:
            if args.limit is not None and done >= args.limit:
                break
            done += 1
            file_id = f"{entry['id']}-{suffix}"
            pdf_path = outdir / "pdfs" / f"{file_id}.pdf"
            txt_path = outdir / "text" / f"{file_id}.txt"
            rec = {
                "fileId": file_id, "entryId": entry["id"], "kind": entry["kind"],
                "session": entry["session"], "paper": entry["paper"],
                "subject": entry["subject"], "role": suffix, "url": url,
            }
            if args.skip_existing and pdf_path.exists() and txt_path.exists():
                rec.update(status="extracted (skipped)", httpStatus=None,
                           bytes=pdf_path.stat().st_size, pages=None, chars=txt_path.stat().st_size,
                           error=None)
                records.append(rec)
                print(f"SKIP {file_id}")
                continue
            dl = download(url, pdf_path)
            rec.update(dl)
            if dl["status"] == "downloaded":
                rec.update(extract_text(pdf_path, txt_path))
                if rec["status"] == "extracted" and rec.get("chars", 0) < 200:
                    rec["status"] = "incomplete"
                    rec["error"] = "Extracted text suspiciously short (<200 chars) — inspect."
            records.append(rec)
            print(f"{rec['status']:12s} {file_id} ({rec.get('bytes', 0)} bytes"
                  f"{', ' + str(rec.get('pages')) + ' pages' if rec.get('pages') else ''})")
        if args.limit is not None and done >= args.limit:
            break

    status_path = outdir / "status.json"
    failed_path = outdir / "failed.json"
    status_path.write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    failed = [r for r in records if not r["status"].startswith("extracted")]
    failed_path.write_text(json.dumps(failed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    from collections import Counter
    print("\nSummary:", dict(Counter(r["status"] for r in records)))
    print(f"status: {status_path} | failed/incomplete list ({len(failed)}): {failed_path}")
    if failed:
        print("Failed files:", ", ".join(r["fileId"] for r in failed))
        sys.exit(1)


if __name__ == "__main__":
    main()
