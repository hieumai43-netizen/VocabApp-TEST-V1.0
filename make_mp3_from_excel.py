# -*- coding: utf-8 -*-
"""
Tạo mp3 từ Excel cho VocabularyApp

Cách dùng lần đầu:
    pip install openpyxl gTTS

Cách chạy:
    python make_mp3_from_excel.py

Ghi chú:
- Chỉ tạo mp3 cho file chưa có, không làm lại toàn bộ.
- Tự tạo thư mục audio/jp, audio/en, audio/cn, audio/kr.
- Tiếng Việt không tạo mp3.
"""

from pathlib import Path
import re
import openpyxl
from gtts import gTTS

EXCEL_FILE = "vocabulary_database_template.xlsx"
SHEET_NAME = None
AUDIO_DIR = Path("audio")

# Header Excel -> ngôn ngữ gTTS -> thư mục lưu
AUDIO_COLUMNS = {
    "Japanese": {"lang": "ja", "folder": "jp"},
    "JP_Example": {"lang": "ja", "folder": "jp"},
    "English": {"lang": "en", "folder": "en"},
    "EN_Example": {"lang": "en", "folder": "en"},
    "Chinese": {"lang": "zh-CN", "folder": "cn"},
    "CN_Example": {"lang": "zh-CN", "folder": "cn"},
    "Korean": {"lang": "ko", "folder": "kr"},
    "KR_Example": {"lang": "ko", "folder": "kr"},
}


def safe_filename(text, max_len=50):
    text = str(text).strip()
    text = re.sub(r"[\\/:*?\"<>|\s]+", "_", text)
    text = re.sub(r"_+", "_", text).strip("_")
    return text[:max_len] if text else "empty"


def main():
    excel_path = Path(EXCEL_FILE)
    if not excel_path.exists():
        raise FileNotFoundError(f"Không thấy file Excel: {EXCEL_FILE}")

    wb = openpyxl.load_workbook(excel_path, data_only=True)
    ws = wb[SHEET_NAME] if SHEET_NAME else wb.worksheets[0]

    headers = [cell.value for cell in ws[1]]
    header_index = {name: idx for idx, name in enumerate(headers) if name}

    made = 0
    skipped = 0

    for row_no, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        id_value = row[header_index.get("ID", 0)] if "ID" in header_index else row_no - 1
        id_text = str(id_value).strip() if id_value else str(row_no - 1)

        for col_name, cfg in AUDIO_COLUMNS.items():
            if col_name not in header_index:
                continue

            text = row[header_index[col_name]]
            if text is None or str(text).strip() == "":
                continue

            folder = AUDIO_DIR / cfg["folder"]
            folder.mkdir(parents=True, exist_ok=True)

            filename = f"{id_text}_{col_name}_{safe_filename(text)}.mp3"
            out_path = folder / filename

            if out_path.exists():
                skipped += 1
                continue

            try:
                tts = gTTS(text=str(text), lang=cfg["lang"])
                tts.save(str(out_path))
                made += 1
                print(f"Created: {out_path}")
            except Exception as e:
                print(f"ERROR row {row_no}, column {col_name}: {e}")

    print(f"Hoàn thành. Tạo mới: {made} file, bỏ qua file đã có: {skipped} file.")


if __name__ == "__main__":
    main()
