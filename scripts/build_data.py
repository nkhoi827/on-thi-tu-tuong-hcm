#!/usr/bin/env python3
"""Parse 'Nội dung ôn tập TTHCM.docx' and emit data/questions.js with 300 verified MCQs."""

import glob
import json
import os
import re
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter

CHAPTER_META = [
    {
        "id": 1,
        "short": "Chương 1",
        "title": "Chương 1: Khái niệm, đối tượng, phương pháp nghiên cứu và ý nghĩa học tập",
    },
    {
        "id": 2,
        "short": "Chương 2",
        "title": "Chương 2: Cơ sở, quá trình hình thành và phát triển Tư tưởng Hồ Chí Minh",
    },
    {
        "id": 3,
        "short": "Chương 3",
        "title": "Chương 3: Tư tưởng Hồ Chí Minh về độc lập dân tộc và chủ nghĩa xã hội",
    },
    {
        "id": 4,
        "short": "Chương 4",
        "title": "Chương 4: Tư tưởng Hồ Chí Minh về Đảng Cộng sản Việt Nam và Nhà nước của nhân dân, do nhân dân, vì nhân dân",
    },
    {
        "id": 5,
        "short": "Chương 5",
        "title": "Chương 5: Tư tưởng Hồ Chí Minh về đại đoàn kết toàn dân tộc và đoàn kết quốc tế",
    },
    {
        "id": 6,
        "short": "Chương 6",
        "title": "Chương 6: Tư tưởng Hồ Chí Minh về văn hóa, đạo đức, con người",
    },
]

CATCH_ALL_RE = re.compile(
    r"^(tất cả\s+(đều|các\s+(tiền đề|tư tưởng|phương án|lĩnh vực)\s+trên)|cả\s*3\s*phương\s*án\s*trên)\b",
    re.IGNORECASE,
)


def find_study_docx() -> str:
    """Locate the main study guide .docx safely despite macOS NFD filenames."""
    candidates = sorted(glob.glob("*.docx"))
    for path in candidates:
        with zipfile.ZipFile(path) as zf:
            xml_bytes = zf.read("word/document.xml")
            if b"PH\xe1\xba\xa6N TR\xe1\xba\xaeC NGHI\xe1\xbb\x86M" in xml_bytes or "PHẦN TRẮC NGHIỆM".encode("utf-8") in xml_bytes:
                return path
    raise FileNotFoundError("Could not find the study guide .docx containing PHẦN TRẮC NGHIỆM.")


def extract_paragraphs(docx_path: str):
    """Extract non-empty paragraphs as (full_text, runs) with bold metadata per run."""
    with zipfile.ZipFile(docx_path) as zf:
        tree = ET.fromstring(zf.read("word/document.xml"))

    paras = []
    for p in tree.iter():
        if p.tag.endswith("}p"):
            runs = []
            for r in p.iter():
                if r.tag.endswith("}r"):
                    t_list = [t.text for t in r.iter() if t.tag.endswith("}t") and t.text]
                    if not t_list:
                        continue
                    txt = "".join(t_list)
                    is_bold = False
                    for child in r:
                        if child.tag.endswith("}rPr"):
                            for prop in child:
                                tag = prop.tag.split("}")[-1]
                                val = next(iter(prop.attrib.values()), None)
                                if tag == "b" and val not in ("0", "false", "False"):
                                    is_bold = True
                    runs.append((txt, is_bold))
            full = "".join(x[0] for x in runs).replace("\xa0", " ").strip()
            if full:
                paras.append((full, runs))
    return paras


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def parse_mcqs(docx_path: str):
    paras = extract_paragraphs(docx_path)
    in_mcq = False
    chap_num = 0
    raw_questions = []
    cur = None

    for txt, runs in paras:
        if "PHẦN TRẮC NGHIỆM" in txt.upper():
            in_mcq = True
            continue
        if not in_mcq:
            continue

        cm = re.match(r"^CHƯƠNG\s*(\d+)", txt, re.IGNORECASE)
        if cm:
            chap_num = int(cm.group(1))
            cur = None
            continue

        qm = re.match(r"^(?:Câu|Cau)\s*(\d+)\s*[:\.]?\s*(.+)$", txt, re.IGNORECASE)
        if not qm and chap_num == 2:
            qm = re.match(r"^(30)\.\s*(Hồ Chí Minh trở về Việt Nam.+)$", txt)

        if qm:
            cur = {
                "chapter": chap_num,
                "number": int(qm.group(1)),
                "question": clean_text(qm.group(2)),
                "raw_opts": [],
            }
            raw_questions.append(cur)
        elif cur is not None:
            raw_full = "".join(x[0] for x in runs)
            m_pre = re.match(r"^\s*[A-Da-d][\.\)]\s*", raw_full)
            skip = len(m_pre.group(0)) if m_pre else 0

            pos = 0
            bold_chars = 0
            total_chars = 0
            for rtxt, is_bold in runs:
                for ch in rtxt:
                    if pos >= skip and not ch.isspace():
                        total_chars += 1
                        if is_bold:
                            bold_chars += 1
                    pos += 1

            bold_ratio = (bold_chars / total_chars) if total_chars > 0 else 0.0
            opt_text = clean_text(re.sub(r"^\s*[A-Da-d][\.\)]\s*", "", raw_full))
            cur["raw_opts"].append((opt_text, bold_ratio))

    questions = []
    for idx, q in enumerate(raw_questions, start=1):
        opts = [opt for opt, _ in q["raw_opts"]]
        ratios = [r for _, r in q["raw_opts"]]
        mx = max(ratios)

        if mx > 0.10 and ratios.count(mx) == 1:
            correct_idx = ratios.index(mx)
        elif q["chapter"] == 2 and q["number"] == 22:
            correct_idx = 0  # Nhật ký trong tù
        elif q["chapter"] == 2 and q["number"] == 25:
            correct_idx = 3  # Tất cả đều đúng
        else:
            raise ValueError(f"Unresolved answer for Chapter {q['chapter']} Câu {q['number']}: {q}")

        has_catch_all_last = False
        catch_idx = next((i for i, o in enumerate(opts) if CATCH_ALL_RE.search(o)), None)
        if catch_idx is not None:
            if catch_idx != len(opts) - 1:
                catch_text = opts.pop(catch_idx)
                opts.append(catch_text)
                if correct_idx == catch_idx:
                    correct_idx = len(opts) - 1
                elif correct_idx > catch_idx:
                    correct_idx -= 1
            has_catch_all_last = True

        assert len(opts) in (3, 4), f"Unexpected option count {len(opts)} in C{q['chapter']} Q{q['number']}"
        assert 0 <= correct_idx < len(opts), f"Invalid correctIndex in C{q['chapter']} Q{q['number']}"

        questions.append(
            {
                "id": f"c{q['chapter']}_q{q['number']}_{idx}",
                "globalIndex": idx,
                "chapter": q["chapter"],
                "number": q["number"],
                "question": q["question"],
                "options": opts,
                "correctIndex": correct_idx,
                "hasCatchAllLast": has_catch_all_last,
            }
        )

    assert len(questions) == 300, f"Expected 300 questions, got {len(questions)}"
    counts = dict(Counter(q["chapter"] for q in questions))
    expected = {1: 10, 2: 76, 3: 88, 4: 74, 5: 25, 6: 27}
    assert counts == expected, f"Chapter counts mismatch: {counts} != {expected}"
    return questions


def main():
    docx_path = find_study_docx()
    questions = parse_mcqs(docx_path)
    os.makedirs("data", exist_ok=True)
    out_path = os.path.join("data", "questions.js")

    payload = (
        "// Auto-generated from Nội dung ôn tập TTHCM.docx via scripts/build_data.py\n"
        f"window.TTHCM_CHAPTERS = {json.dumps(CHAPTER_META, ensure_ascii=False, indent=2)};\n\n"
        f"window.TTHCM_QUESTIONS = {json.dumps(questions, ensure_ascii=False, indent=2)};\n"
    )
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(payload)

    counts = Counter(q["chapter"] for q in questions)
    print(f"Generated {out_path}: {len(questions)} questions")
    for ch in sorted(counts):
        print(f"  Chương {ch}: {counts[ch]} câu")


if __name__ == "__main__":
    main()
