"""Score saved local OCR, export Vietnamese report and public-image evidence only."""
import base64
import csv
import hashlib
import html
import importlib.util
import json
import shutil
import statistics
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'artifacts/local-ocr-2026-10-26'
FIELDS = ['basisQuantity', 'basisUnit', 'kcal', 'proteinG', 'carbsG', 'fatG', 'needsReview']
CORE = FIELDS[:6]
ENGINES = ['tesseract', 'tesseract-enhanced', 'paddleocr']
spec = importlib.util.spec_from_file_location('parser', Path(__file__).with_name('local-ocr-parser.py'))
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)
spec_v1 = importlib.util.spec_from_file_location('parser_v1', Path(__file__).with_name('local-ocr-parser-v1.py'))
parser_v1 = importlib.util.module_from_spec(spec_v1)
spec_v1.loader.exec_module(parser_v1)


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def eq(a, b):
    if isinstance(a, (int, float)) and not isinstance(a, bool) and isinstance(b, (int, float)) and not isinstance(b, bool):
        return abs(a - b) < 0.000001
    return type(a) is type(b) and a == b


def export():
    inputs = read(OUT / 'inputs.json')['cases']
    truths = {}
    for name in ['label-benchmark-ground-truth.json', 'label-holdout-2026-10-20-ground-truth.json']:
        truth = read(ROOT / 'scripts/label-evaluation' / name)
        truths.update({key: dict(zip(truth['fields'], value['values'])) for key, value in truth['cases'].items()})
    evidence = read(ROOT / 'artifacts/nutrition-label-evidence-2026-10-20/results.json')
    previous = {case['id']: case['results']['sol'] for case in evidence['cases']}
    freeze = read(OUT / 'frozen-config.json')
    parser_hash = hashlib.sha256(Path(__file__).with_name('local-ocr-parser.py').read_bytes()).hexdigest()
    v1_hash = hashlib.sha256(Path(__file__).with_name('local-ocr-parser-v1.py').read_bytes()).hexdigest()
    if parser_hash != freeze['developmentParserSha256'] or v1_hash != freeze['parserSha256']:
        raise ValueError('parser_changed_since_freeze')
    records = []
    summaries = []
    for engine in ENGINES:
        subset = []
        for case in inputs:
            path = OUT / engine / (case['id'] + '.json')
            if not path.exists():
                continue
            ocr = read(path)
            if ocr['sha256'] != case['sha256']:
                raise ValueError('hash_mismatch')
            parsed = parser.parse_ocr(ocr)
            initial = parser_v1.parse_ocr(ocr)
            expected = truths[case['id']]
            matches = {field: eq(parsed['draft'][field], expected[field]) for field in FIELDS}
            coverage = parser.numeric_coverage(ocr['text'], expected)
            record = {'engine': engine, **case, 'expected': expected, **parsed,
                      'matches': matches, 'coreCorrect': all(matches[f] for f in CORE),
                      'baselineV1': {**initial, 'coreCorrect': all(eq(initial['draft'][f], expected[f]) for f in CORE)},
                      'allSevenCorrect': all(matches.values()), 'numericPresence': coverage,
                      'seconds': ocr['seconds'], 'ocrText': ocr['text'],
                      'ocrFile': f'{engine}/{case["id"]}.json', 'sol': previous[case['id']]}
            subset.append(record)
        if not subset:
            continue
        total_numeric = sum(r['numericPresence']['total'] for r in subset)
        found_numeric = sum(len(r['numericPresence']['found']) for r in subset)
        summary = {'engine': engine, 'images': len(subset),
                   'oldCorrect': sum(r['coreCorrect'] for r in subset if r['sourceSet'] == 'label-benchmark'),
                   'newCorrect': sum(r['coreCorrect'] for r in subset if r['sourceSet'] != 'label-benchmark'),
                   'coreCorrect': sum(r['coreCorrect'] for r in subset),
                   'baselineV1CoreCorrect': sum(r['baselineV1']['coreCorrect'] for r in subset),
                   'allSevenCorrect': sum(r['allSevenCorrect'] for r in subset),
                   'fieldMatches': {f: sum(r['matches'][f] for r in subset) for f in FIELDS},
                   'numericPresenceFound': found_numeric, 'numericPresenceTotal': total_numeric,
                   'allKnownNumbersPresentImages': sum(not r['numericPresence']['missing'] for r in subset),
                   'needsReviewCount': sum(r['draft']['needsReview'] for r in subset),
                   'unwarnedMismatch': sum(not r['coreCorrect'] and not r['draft']['needsReview'] for r in subset),
                   'medianSeconds': statistics.median(r['seconds'] for r in subset),
                   'totalSeconds': sum(r['seconds'] for r in subset),
                   'emptyOcrCount': sum(not r['ocrText'].strip() for r in subset),
                   'config': {k: v for k, v in read(OUT / subset[0]['ocrFile']).items()
                              if k not in ['id', 'sha256', 'inferenceImageSha256', 'seconds', 'text', 'words', 'raw']}}
        summaries.append(summary)
        records.extend(subset)
    payload = {'date': '2026-10-26', 'reportCompletedOn': '2026-10-27', 'paidApiRequests': 0, 'parserFreeze': freeze,
               'summary': summaries, 'cases': records}
    (OUT / 'results.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf-8')
    with (OUT / 'results.csv').open('w', encoding='utf-8-sig', newline='') as file:
        writer = csv.writer(file)
        writer.writerow(['engine', 'imageId', 'seconds', 'coreCorrect', 'flaggedForReview'] + FIELDS + ['expected_' + f for f in FIELDS])
        for record in records:
            writer.writerow([record['engine'], record['id'], record['seconds'], record['coreCorrect'], record['draft']['needsReview']]
                            + [record['draft'][f] for f in FIELDS] + [record['expected'][f] for f in FIELDS])
    heading = 'Lượt chạy: 2026-10-26. Hoàn tất báo cáo: 2026-10-27. Phí API: 0.\n\nĐiểm chính bên dưới dùng parser v2 phát triển trên bộ đã biết, không phải kiểm chứng độc lập. Cột v1 giữ baseline đóng băng ban đầu.\n\n| Cấu hình | v1 khớp 6 trường | v2 khớp 6 trường | v2 bộ cũ /18 | v2 bộ mới /8 | v2 khớp cả cờ kiểm tra | Trung vị CPU |\n|---|---:|---:|---:|---:|---:|---:|\n'
    for row in summaries:
        heading += f'| {row["engine"]} | {row["baselineV1CoreCorrect"]}/{row["images"]} | {row["coreCorrect"]}/{row["images"]} | {row["oldCorrect"]} | {row["newCorrect"]} | {row["allSevenCorrect"]}/{row["images"]} | {row["medianSeconds"]:.2f} giây |\n'
    heading += '| Sol original, kết quả cũ | — | 24/26 | 17 | 7 | 24/26 | 3,48 giây API |\n'
    method = '''
## Cách thử và giới hạn

- Chạy local trên Windows, ảnh công khai có sẵn: 18 ảnh cũ + 8 ảnh mới, SHA-256 khớp manifest. 26 ảnh không tương đương 26 sản phẩm độc lập: bộ cũ có ảnh cùng sản phẩm/biến thể FDA. Chỉ một phần nhãn là Việt/Anh; chưa đại diện camera thực tế.
- Không gọi API suy luận, không đọc `.env`, không gửi ảnh ra ngoài. Có tải package/trọng số công khai; phí API lượt thử này là 0. Chưa tính điện, dung lượng tải hoặc hosting nếu triển khai online.
- Tesseract.js 7.0.0 chạy WASM trong Node, AUTO (PSM 3), model eng+vie+fra+ita. Chạy ảnh gốc, không crop/deskew thủ công. Worker báo thiếu ita.special-words khi khởi tạo nhưng hoàn thành inference; lưu giới hạn này, không coi bộ từ điển phụ đã được tải đầy đủ.
- Có cấu hình Tesseract thứ hai: SINGLE_BLOCK (PSM 6), chuyển xám/autocontrast, phóng ảnh nhỏ tối đa 2x và unsharp. Áp dụng cùng công thức cho tất cả 26 ảnh, không cắt tay/không chọn cấu hình tốt nhất theo đáp án từng ảnh. Cấu hình này bổ sung sau khi thấy baseline đọc kém; là phép thử phát triển trên bộ đã biết, không phải holdout độc lập. Parser v1 giữ nguyên.
- PaddleOCR dùng CPU, PP-OCRv5_mobile_det + latin_PP-OCRv5_mobile_rec (có tiếng Việt), tắt xoay/dewarp/text-line orientation, MKLDNN tắt, 2 threads; resize detection mặc định. Chọn tường minh cả detector/recognizer để tránh mặc định phiên bản khác. Đây là một cấu hình baseline, không phải kết luận về mọi model/cấu hình PaddleOCR. Chi tiết phiên bản/model và thời gian khởi tạo trong JSON.
- Có thăm dò detector server trước khi chạy đủ bộ: ảnh fda-3 hoàn thành khoảng 78 giây, nên chuyển sang detector mobile để phù hợp CPU. Giữ JSON thăm dò trong paddleocr-server-partial; không trộn điểm/thời gian vào bộ mobile. Một số lượt khởi tạo/inference bị dừng khi chuyển cấu hình, chưa có output để chấm; không báo chúng là inference hoàn thành.
- Cả hai dùng chung parser quy tắc dựa trên chữ/tọa độ: chọn cơ sở/cột, phân biệt %DV, kcal/kJ, macro tổng/phụ và bất đẳng thức. Không tra thương hiệu, không truyền đáp án vào inference/parser, không tính kcal từ 4/4/9. V1 đóng băng trước chấm đầu, có SHA-256, mã nguồn riêng và kết quả giữ nguyên.
- Sau khi thấy lỗi baseline, v2 sửa ghép dòng khác cỡ chữ, cơ sở xuống dòng và loại footnote chế độ ăn khỏi kcal sản phẩm. Đây là thay đổi phát triển từ quan sát bộ đang thử, không phải kết quả mù; v2 không chứng minh tổng quát hóa. Có 9 kiểm tra chính sách tổng hợp và SHA-256 v2. Báo cả điểm v1/v2, không gọi v2 là cùng cấu hình đóng băng ban đầu. Không dùng giá trị nhãn/ID cụ thể trong rule.
- Chấm đúng 6 trường: cơ sở, đơn vị, kcal, P/C/F; null khác 0, dung sai số <0.000001. Chấm thêm needsReview riêng. Báo thiếu cũng làm không khớp dữ liệu khi nhãn có số rõ; có cảnh báo không biến số sai thành đúng.
- Nếu mọi draft đều bị gắn needsReview thì số lỗi không cảnh báo bằng 0 không chứng minh bộ phát hiện lỗi tốt; xem cả số cảnh báo dư và khả năng điền đủ dữ liệu. Điểm trong bảng là OCR + parser baseline, không phải điểm OCR thuần hoặc mức trần của thư viện.
- Đáp án cũ do trợ lý đọc ảnh, chưa có người thứ hai xác minh độc lập. Ảnh lóa 1?0g giữ cơ sở null theo quy tắc thận trọng; chưa biết chữ số thật. Giữ nguyên đáp án cũ, không sửa theo kết quả OCR.
- “Số đúng xuất hiện trong OCR” chỉ là chẩn đoán khả năng đọc số: một số nằm ở cột sai hoặc xuất hiện trùng vẫn được tính. Không gọi đó là độ chính xác OCR, CER hoặc WER; chưa có bản chép toàn văn có tọa độ để chấm các chỉ số đó. Lỗi end-to-end có thể do OCR, ghép dòng/cột hoặc parser.
- Thời gian local không gồm cài package/tải model/khởi tạo; không so trực tiếp với độ trễ API Sol như cùng môi trường. Chưa đo trên trình duyệt/điện thoại, chưa tích hợp web/APK, chưa kiểm chứng offline trên thiết bị.

## Kết luận sử dụng

PaddleOCR đáng tiếp tục nghiên cứu ở phần đọc chữ: 119/124 giá trị số đáp án xuất hiện trong OCR, và 23/26 ảnh có đủ mọi số đáp án đã biết xuất hiện. Tuy nhiên, vị trí/cột chưa được chấm ở chỉ số này: cùng con số xuất hiện ở chỗ khác vẫn có thể được tính. Không diễn giải thành “OCR chính xác 96%”.

Luồng hoàn chỉnh PaddleOCR + parser mới đúng đủ 9/26 ảnh (v1: 5/26), so với Sol cũ 24/26. Hai cấu hình Tesseract + parser đều 0/26; đây là mức đúng đủ cơ sở/đơn vị/kcal/P/C/F của prototype, không phải Tesseract không đọc được chữ nào. Phần trích xuất hiện là hạn chế lớn, bên cạnh những lỗi OCR thật còn lại. Chưa đủ thay Sol hoặc tích hợp như tính năng đã đạt.

Ví dụ: ảnh holdout-8801073114814-en có đủ các số trong OCR nhưng parser chưa xử lý được bố cục ngang, nên bỏ thiếu toàn bộ trường. Ảnh holdout-8934563138165-vi có protein đáp án 8,3 nhưng parser lấy 5,8 ở vị trí khác; metadata “vi” không chứng minh nhãn thực sự tiếng Việt. Ảnh lóa holdout-8801073115378-en trả cơ sở 110 g và kcal 3, có gắn cần kiểm tra; lượng thật vẫn chưa xác minh, không coi OCR local tránh được lỗi ảnh lóa.

Đề xuất còn mở: nếu tiếp tục hướng miễn phí, ưu tiên sửa chọn cột/bố cục ngang/nhãn nhiều ngôn ngữ, rồi đánh giá bằng ảnh mới và kiểm tra đáp án độc lập trước khi chọn provider. Không tự thêm Sol làm fallback trả phí. Thời gian PaddleOCR trung vị khoảng 9,89 giây CPU ở cấu hình chưa tối ưu này không đại diện hiệu năng web/điện thoại hoặc mọi cấu hình PaddleOCR.

## Tái chạy

Môi trường riêng dưới `artifacts/local-ocr-2026-10-26/runtime-js` và `runtime-py`, không đổi dependencies app. Thứ tự: `python scripts/label-evaluation/prepare-local-ocr.py`; `node scripts/label-evaluation/run-local-tesseract.mjs`; `python scripts/label-evaluation/prepare-ocr-images.py` và `node scripts/label-evaluation/run-local-tesseract.mjs --enhanced` cho cấu hình thứ hai; `artifacts/local-ocr-2026-10-26/runtime-py/Scripts/python.exe scripts/label-evaluation/run-local-paddleocr.py`; `python scripts/label-evaluation/test-local-ocr-parser.py`; `python -X utf8 scripts/label-evaluation/report-local-ocr.py`. Giữ hash v1/v2 trong frozen-config.json; nếu chỉnh rule phải tạo phiên bản/vòng đánh giá mới. Không chạy script provider trả phí.

Nguồn: [Tesseract.js API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md), [PaddleOCR cài đặt](https://www.paddleocr.ai/latest/en/version3.x/installation.html), [PP-OCRv5 đa ngôn ngữ](https://www.paddleocr.ai/latest/en/version3.x/algorithm/PP-OCRv5/PP-OCRv5_multi_languages.html).
'''
    diagnostic = '\n## Chẩn đoán đọc số và trích xuất\n\n'
    for row in summaries:
        diagnostic += f'- {row["engine"]}: {row["numericPresenceFound"]}/{row["numericPresenceTotal"]} trường số có giá trị xuất hiện ở đâu đó trong OCR; {row["allKnownNumbersPresentImages"]}/{row["images"]} ảnh có đủ tất cả số đáp án đã biết xuất hiện (chưa chứng minh ghép đúng cột); {row["emptyOcrCount"]} ảnh không đọc được chữ; {row["needsReviewCount"]}/{row["images"]} draft cần kiểm tra; {row["unwarnedMismatch"]} ca không khớp nhưng không cảnh báo.\n'
    diagnostic += '\n| Engine | Cơ sở | Đơn vị | Kcal | Protein | Carbs | Fat | Cờ kiểm tra |\n|---|---:|---:|---:|---:|---:|---:|---:|\n'
    for row in summaries:
        diagnostic += '| ' + row['engine'] + ' | ' + ' | '.join(str(row['fieldMatches'][f]) + '/' + str(row['images']) for f in FIELDS) + ' |\n'
    per_image = '\n## Kết quả từng ảnh\n\n| Ảnh | Tesseract AUTO | Tesseract xử lý ảnh + BLOCK | PaddleOCR | Sol cũ |\n|---|---|---|---|---|\n'
    for case in inputs:
        values = []
        for engine in ENGINES:
            record = next((r for r in records if r['id'] == case['id'] and r['engine'] == engine), None)
            values.append(('Đúng' if record['coreCorrect'] else 'Không khớp') if record else 'Chưa chạy')
        sol = previous[case['id']]
        sol_ok = all(eq(sol['extracted'][f], truths[case['id']][f]) for f in CORE)
        per_image += f'| {case["id"]} | ' + ' | '.join(values) + f' | {"Đúng" if sol_ok else "Không khớp"} |\n'
    markdown = '# Thử OCR local cho nutrition label — 2026-10-26\n\n' + heading + diagnostic + method + per_image
    (ROOT / 'docs/nutrition-label-local-ocr-2026-10-26.md').write_text(markdown, encoding='utf-8')
    (OUT / 'Bao-cao.md').write_text(markdown, encoding='utf-8')
    esc = lambda value: html.escape(str(value))
    fmt = lambda value: 'thiếu' if value is None else ('có' if value is True else 'không' if value is False else str(value))
    body = '<h1>DietDiary: thử OCR local</h1><p>Lượt chạy 26/10/2026 · Hoàn tất báo cáo 27/10/2026 · 26 ảnh công khai · 0 lượt API trả phí</p>'
    body += '<p>Bảng dùng parser v2 phát triển trên bộ đã biết; điểm v1 được giữ trong JSON và Bao-cao.md. Thứ tự: lượng cơ sở / đơn vị / kcal / protein / carbs / fat / cần kiểm tra. Màu đỏ = khác đáp án. Sol là kết quả API đã lưu từ 20/10, không gọi lại.</p>'
    body += '<table><tr><th>Cấu hình</th><th>Khớp dữ liệu</th><th>Trung vị</th></tr>'
    for row in summaries:
        body += f'<tr><td>{esc(row["engine"])} + rules v2</td><td>{row["coreCorrect"]}/{row["images"]} (v1: {row["baselineV1CoreCorrect"]}/{row["images"]})</td><td>{row["medianSeconds"]:.2f}s CPU</td></tr>'
    body += '<tr><td>Sol original (cũ)</td><td>24/26</td><td>3,48s API</td></tr></table>'
    body += '<p><strong>Lưu ý:</strong> đây là baseline OCR + parser tự viết, không phải giới hạn chất lượng của thư viện. Chưa chấm CER/WER; số xuất hiện trong OCR không chứng minh chọn đúng hàng/cột. Đáp án chưa được người thứ hai kiểm tra. Đọc Bao-cao.md để xem cấu hình và giới hạn đầy đủ.</p>'
    images = OUT / 'images'
    images.mkdir(exist_ok=True)
    for case in inputs:
        filename = images / (case['id'] + '.jpg')
        shutil.copy2(case['image'], filename)
        encoded = base64.b64encode(filename.read_bytes()).decode('ascii')
        body += f'<section id="{esc(case["id"])}"><h2>{esc(case["id"])}</h2><div class="pair"><div><img alt="Ảnh nhãn gốc" src="data:image/jpeg;base64,{encoded}"><p><a href="{esc(case["sourceUrl"])}">Nguồn ảnh</a></p><small>SHA-256: {esc(case["sha256"])}</small></div><div><table><tr><th>Nguồn</th>'
        body += ''.join('<th>' + esc(field) + '</th>' for field in FIELDS) + '</tr>'
        expected = truths[case['id']]
        body += '<tr><th>Đáp án</th>' + ''.join('<td>' + esc(fmt(expected[f])) + '</td>' for f in FIELDS) + '</tr>'
        details = ''
        for engine in ENGINES:
            record = next((r for r in records if r['id'] == case['id'] and r['engine'] == engine), None)
            if not record:
                body += f'<tr><th>{engine}</th><td colspan="7">Chưa chạy</td></tr>'
                continue
            body += '<tr><th>' + esc(engine) + '</th>' + ''.join('<td class="' + ('ok' if record['matches'][f] else 'bad') + '">' + esc(fmt(record['draft'][f])) + '</td>' for f in FIELDS) + '</tr>'
            details += f'<details><summary>{esc(engine)}: chữ OCR, dòng ghép và draft · {record["seconds"]:.2f}s</summary><pre>{esc(record["ocrText"])}</pre><h3>Dòng ghép</h3><pre>{esc(chr(10).join(record["rows"]))}</pre><h3>Draft và lý do</h3><pre>{esc(json.dumps(record["draft"], ensure_ascii=False, indent=2))}</pre><p>Số đúng có xuất hiện trong OCR: {esc(record["numericPresence"])}</p><a href="{esc(record["ocrFile"])}">JSON gốc, tọa độ và score OCR</a></details>'
        sol = previous[case['id']]['extracted']
        body += '<tr><th>Sol cũ</th>' + ''.join('<td class="' + ('ok' if eq(sol[f], expected[f]) else 'bad') + '">' + esc(fmt(sol[f])) + '</td>' for f in FIELDS) + '</tr></table>' + details + '</div></div></section>'
    page = '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DietDiary – Kết quả OCR local</title><style>body{font:16px/1.5 Arial,sans-serif;max-width:1500px;margin:24px auto;padding:0 16px;color:#171717}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #bbb;padding:8px;text-align:left;overflow-wrap:anywhere}.pair{display:grid;grid-template-columns:minmax(220px,35%) minmax(0,1fr);gap:24px}img{max-width:100%;max-height:700px;object-fit:contain}section{border-top:2px solid #555;padding:24px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f4f4;padding:14px}small{overflow-wrap:anywhere}.bad{background:#ffe5e5;color:#9a1111}summary{cursor:pointer;padding:12px 0;font-weight:bold}a{color:#164f9b}@media(max-width:900px){.pair{display:block}table{font-size:12px}th,td{padding:5px}}</style>' + body + '</html>'
    (OUT / 'Bao-cao-doi-chieu.html').write_text(page, encoding='utf-8')
    archive = ROOT / 'artifacts/DietDiary-OCR-local-2026-10-26.zip'
    allow = ['Bao-cao-doi-chieu.html', 'Bao-cao.md', 'results.json', 'results.csv', 'frozen-config.json', 'requirements-lock.txt', 'npm-lock.json', 'models-manifest.json']
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in allow:
            z.write(OUT / name, name)
        for directory in ['images', *ENGINES, 'paddleocr-server-partial']:
            for path in sorted((OUT / directory).glob('*')):
                if path.is_file():
                    z.write(path, str(path.relative_to(OUT)))
        for name in ['local-ocr-parser.py', 'local-ocr-parser-v1.py', 'prepare-local-ocr.py', 'prepare-ocr-images.py', 'run-local-paddleocr.py', 'run-local-tesseract.mjs', 'report-local-ocr.py', 'test-local-ocr-parser.py']:
            z.write(ROOT / 'scripts/label-evaluation' / name, 'scripts/label-evaluation/' + name)
    print(json.dumps({'summary': summaries, 'archiveBytes': archive.stat().st_size}, ensure_ascii=True, indent=2))


if __name__ == '__main__':
    export()
