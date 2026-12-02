import json
from pathlib import Path
from openpyxl import load_workbook

EXCEL_FILE = "vocabulary_database_template.xlsx"
OUTPUT_FILE = "data.js"

BASE_DIR = Path(__file__).parent
excel_path = BASE_DIR / EXCEL_FILE
output_path = BASE_DIR / OUTPUT_FILE


def clean(value):
    if value is None:
        return ""
    return str(value).strip()


def to_int(value, default=100):
    try:
        if value is None or value == "":
            return default
        return int(value)
    except:
        return default


if not excel_path.exists():
    print(f"Không tìm thấy file Excel: {excel_path}")
    print("Hãy đặt file Excel cùng thư mục với file Python này.")
    raise SystemExit


wb = load_workbook(excel_path, data_only=True)
ws = wb.active

headers = []
for cell in ws[1]:
    headers.append(clean(cell.value))

data = []

for row in ws.iter_rows(min_row=2, values_only=True):
    raw = dict(zip(headers, row))

    if not clean(raw.get("ID")):
        continue

    word_id = to_int(raw.get("ID"), 0)

    item = {
        "id": word_id,
        "category": clean(raw.get("Category")),

        # tên cũ mà script.js đang đọc
        "vn": clean(raw.get("Vietnamese")),
        "jp": clean(raw.get("Japanese")),
        "kana": clean(raw.get("Kana")),
        "en": clean(raw.get("English")),
        "ipa": clean(raw.get("IPA")),
        "cn": clean(raw.get("Chinese")),
        "pinyin": clean(raw.get("Pinyin")),
        "ko": clean(raw.get("Korean")),
        "koread": clean(raw.get("KoreanReading")),

        "JP_ID": to_int(raw.get("JP_ID")),
        "EN_ID": to_int(raw.get("EN_ID")),
        "CN_ID": to_int(raw.get("CN_ID")),
        "KO_ID": to_int(raw.get("KO_ID")),

        "example_vi": clean(raw.get("Example_VI")),
        "example_ja": clean(raw.get("Example_JA")),
        "example_en": clean(raw.get("Example_EN")),
        "example_cn": clean(raw.get("Example_CN")),
        "example_ko": clean(raw.get("Example_KO")),

        "note": clean(raw.get("Note")),

        # mp3 theo ID: audio/1.mp3, audio/2.mp3...
        "audio_word": f"audio/{word_id}.mp3",

        # giữ thêm tên mới để sau này mở rộng không sợ mất
        "vietnamese": clean(raw.get("Vietnamese")),
        "japanese": clean(raw.get("Japanese")),
        "english": clean(raw.get("English")),
        "chinese": clean(raw.get("Chinese")),
        "korean": clean(raw.get("Korean")),
        "Example_VI": clean(raw.get("Example_VI")),
        "Example_JA": clean(raw.get("Example_JA")),
        "Example_EN": clean(raw.get("Example_EN")),
        "Example_CN": clean(raw.get("Example_CN")),
        "Example_KO": clean(raw.get("Example_KO")),
    }

    data.append(item)

js_content = "const vocabularyData = "
js_content += json.dumps(data, ensure_ascii=False, indent=2)
js_content += ";\n"

output_path.write_text(js_content, encoding="utf-8")

print(f"Hoàn thành convert: {len(data)} từ")
print(f"Đã tạo file: {output_path}")