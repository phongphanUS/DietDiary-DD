"""Export existing public-image Luna/Sol evaluation evidence. No API/key access."""
import base64
import csv
import hashlib
import html
import json
import shutil
import statistics
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'artifacts/label-luna-2026-10-27'
FIELDS = ['basisQuantity', 'basisUnit', 'kcal', 'proteinG', 'carbsG', 'fatG', 'needsReview']
CORE = FIELDS[:6]


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def main():
    previous = read(ROOT / 'artifacts/nutrition-label-evidence-2026-10-20/results.json')
    inputs = {c['id']: c for c in read(ROOT / 'artifacts/local-ocr-2026-10-26/inputs.json')['cases']}
    runs = []
    for path in sorted((ROOT / 'artifacts/label-benchmark/runs').glob('openai-gpt-5.6-luna-original-2026-10-27*/summary.json')):
        runs.append((path, read(path)))
    sol_runs = [read(p) for p in (ROOT / 'artifacts/label-benchmark/runs').glob('openai-gpt-5.6-sol-original-2026-10-20*/summary.json')]
    for _, luna_run in runs:
        if not any(o.get('matches') for o in luna_run['outcomes']):
            continue
        candidates = [r for r in sol_runs if r['datasetSha256'] == luna_run['datasetSha256'] and r['scored']]
        if not candidates:
            raise ValueError('missing_scored_sol_comparison')
        old_expected = {o['id']: o['expected'] for r in candidates for o in r['outcomes'] if o.get('expected')}
        for item in luna_run['outcomes']:
            if item.get('expected') != old_expected.get(item['id']):
                raise ValueError('sol_expected_values_differ')
        for sol_run in candidates:
            for key in ['prompt', 'schema', 'detail', 'reasoningEffort', 'maxOutputTokens']:
                if luna_run[key] != sol_run[key]:
                    raise ValueError('sol_comparison_configuration_mismatch:' + key)
    successful = {}
    errors = []
    usage = {'input': 0, 'output': 0, 'cached': 0, 'thinking': 0}
    for path, run in runs:
        for item in run['outcomes']:
            if item.get('usage'):
                for key in usage:
                    usage[key] += item['usage'].get(key, 0) or 0
            if item.get('matches'):
                if item['id'] in successful:
                    raise ValueError('duplicate_scored_case_not_allowed')
                successful[item['id']] = {**item, 'sourceRun': path.parent.name}
            else:
                errors.append({**item, 'sourceRun': path.parent.name})
    data = []
    for case in previous['cases']:
        identifier = case['id']
        data.append({'id': identifier, 'sourceUrl': case['sourceUrl'], 'sha256': case['sha256'],
                     'expected': case['expected'], 'tags': case['tags'], 'group': case['group'],
                     'answerNote': case.get('answerNote'), 'luna': successful.get(identifier),
                     'sol': case['results']['sol'], 'image': inputs[identifier]['image']})
    scored = list(successful.values())
    core_ok = lambda r: all(r['matches'].get(f, False) for f in CORE)
    silent = [r['id'] for r in scored if not core_ok(r) and r['extracted']['needsReview'] is False]
    usd = (usage['input'] * .2 + usage['output'] * 1.2) / 1e6
    vnd = usd * 26000
    ledger = read(OUT / 'budget.json')
    conservative = sum(e.get('chargedUsd', e['reservedUsd']) for e in ledger['entries'])
    summary = {'model': 'gpt-5.6-luna', 'detail': 'original', 'reasoning': 'medium',
               'maxOutputTokens': 4096, 'scored': len(scored), 'planned': 26,
               'coreCorrect': sum(core_ok(r) for r in scored),
               'allSevenCorrect': sum(all(r['matches'].values()) for r in scored),
               'old': {'correct': sum(core_ok(r) for r in scored if not r['id'].startswith('holdout-')),
                       'scored': sum(not r['id'].startswith('holdout-') for r in scored)},
               'new': {'correct': sum(core_ok(r) for r in scored if r['id'].startswith('holdout-')),
                       'scored': sum(r['id'].startswith('holdout-') for r in scored)},
               'unwarnedMismatchIds': silent, 'usage': usage, 'estimatedUsd': usd,
               'estimatedVnd': vnd, 'estimatedVndPer1000': vnd / len(scored) * 1000 if scored else None,
               'medianSeconds': statistics.median(r['elapsedMs'] / 1000 for r in scored) if scored else None,
               'budgetAccountingWithPendingReservationsUsd': conservative,
               'budgetAccountingVndIncluding25PercentBuffer': conservative * 26000 * 1.25,
               'approvedBudgetVnd': 5000, 'errors': errors,
               'solPromptSchemaConfigAndTruthVerifiedEqual': True,
               'modelsReported': sorted({r['modelReported'] for r in scored})}
    if conservative > ledger['apiCapUsd'] + 1e-12:
        raise ValueError('approved_budget_exceeded')
    result = {'date': '2026-10-27', 'summary': summary, 'cases': data}
    (OUT / 'results.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    with (OUT / 'results.csv').open('w', encoding='utf-8-sig', newline='') as file:
        writer = csv.writer(file)
        writer.writerow(['image', 'model', 'status', 'coreCorrect'] + FIELDS + ['expected_' + f for f in FIELDS])
        for case in data:
            for model in ['luna', 'sol']:
                record = case[model]
                writer.writerow([case['id'], model, record['status'] if record else 'not_run', core_ok(record) if record else '']
                                + [record['extracted'].get(f) if record and record.get('extracted') else None for f in FIELDS]
                                + [case['expected'][f] for f in FIELDS])
    esc = lambda value: html.escape(str(value))
    fmt = lambda value: 'thiếu' if value is None else ('có' if value is True else 'không' if value is False else str(value))
    title = '# Thử Luna đọc nhãn — 2026-10-27\n\n'
    md = title + f'''Đã chấm {len(scored)}/26 ảnh. Trần đợt thử được duyệt: 5.000 VND. Không tích hợp app hoặc chốt provider production.

| Model | Đúng 6 trường | Bộ cũ | Bộ mới | Đúng cả cờ kiểm tra | Trung vị | Phí suy /1.000 lượt |
|---|---:|---:|---:|---:|---:|---:|
| Luna original/medium | {summary['coreCorrect']}/{len(scored)} | {summary['old']['correct']}/{summary['old']['scored']} | {summary['new']['correct']}/{summary['new']['scored']} | {summary['allSevenCorrect']}/{len(scored)} | {summary['medianSeconds']:.2f} s | {summary['estimatedVndPer1000']:.0f} VND |
| Sol original/medium (response cũ) | 24/26 | 17/18 | 7/8 | 24/26 | 3,48 s | 393.104 VND |

## Chi phí và cách chạy

- Luna đã ghi nhận {usage['input']} input tokens và {usage['output']} output tokens; thinking {usage['thinking']} là phần nằm trong output, không cộng lại. Phí suy từ token ${usd:.6f}, khoảng **{vnd:.0f} VND** cho lượt suy luận có usage; chưa đối soát hóa đơn/thuế/phí. Tỷ giá dự toán 26.000 VND/USD.
- Ledger tính cả dự trù giữ lại cho các request xác thực không có usage: ${conservative:.6f}; cộng dự phòng 25% thành {conservative * 26000 * 1.25:.0f} VND, dưới trần 5.000 VND. Reservation là dự trù, không phải khoản provider đã tính tiền. Không tự retry/fallback. Hai lần 401 trước khi key được lưu đúng giữ trong lịch sử, không chấm thành lỗi đọc nhãn.
- Giá Standard kiểm tra 2026-10-27: input $0,20/M, output $1,20/M. Gửi service_tier=default, không cache-write hoặc công cụ tính phí khác. Không gửi key/headers vào prompt, output hoặc log.
- Cùng ảnh gốc, detail=original, reasoning=medium, max output=4096, prompt/schema và đáp án như vòng Sol. Không crop/nén/đổi prompt theo output. Script kiểm tra hash ảnh; key chỉ đọc từ file riêng, không xuất vào báo cáo.
- Đã đối chiếu tự động prompt/schema/cấu hình và giá trị đáp án từng ảnh với các response Sol thành công. Sol cũ có lượt riêng 1 ảnh + 17 ảnh, không coi lượt 17 là thiếu response ảnh còn lại. Hash byte file đáp án khác ở một số lượt lịch sử; các giá trị đáp án được chấm giống nhau cho cả 26 ảnh, không dựa riêng vào hash file để kết luận.

## Cách đọc kết quả và giới hạn

- Sáu trường: lượng cơ sở, đơn vị, kcal/P/C/F; null khác 0, dung sai số <0.000001. needsReview chấm riêng. Ca không khớp nhưng không cảnh báo: {len(silent)}; xem ID trong JSON và bảng từng ảnh.
- 18 ảnh cũ + 8 ảnh bổ sung tháng 10; bộ cũ có nhiều ảnh cùng sản phẩm và 4 biến thể FDA. Đây là bộ đã biết, không coi 26 ảnh là 26 sản phẩm độc lập hoặc test tổng quát hóa mới. Ít nhãn Việt/ảnh camera thực tế; chưa nghiệm thu chất lượng production.
- Đáp án trợ lý đọc từ ảnh trước các vòng API, chưa có người thứ hai kiểm tra độc lập. Ảnh lóa 1?0g giữ đáp án cơ sở null vì chưa xác minh được chữ số thật. Không sửa đáp án theo model.
- So với Sol bằng response cũ, không gọi lại Sol. Model nhỏ rẻ hơn không tự chứng minh chính xác tương đương; phải xem lỗi cột/cơ sở, thiếu dữ liệu và lỗi không cảnh báo. Chưa chốt chuyển provider hoặc paid fallback.

## Bốn ca Luna không khớp

1. off-3017620422003-en: chọn 81 kcal/15 g thay vì cột 546 kcal/100 g theo yêu cầu. Trả thêm fat 4,6 g không có trên phần nhãn nhìn thấy; ảnh chỉ có 4% ở ô năng lượng, không phải gram fat. Không thể xác định cơ chế tạo ra 4,6, nhưng giá trị này không có căn cứ từ ảnh. needsReview=true.
2. off-3017620422003-es: kcal/P/C/F đúng, nhưng bỏ thiếu cơ sở 18 g; needsReview=true. Đây là bỏ thiếu dữ liệu có thể đọc trong đáp án, không phải sai macro.
3. holdout-8801073115378-en: lượng trên ảnh lóa chưa xác minh, Luna trả 150 g không cảnh báo; Sol 190 g và Astra 140 g ở vòng cũ. Không khẳng định lượng thật là số nào; cả ba không đạt quy tắc báo thiếu khi không rõ trong ca này.
4. holdout-9555030107614-en: kcal 380 thay vì 386 trong đáp án, P/C/F và cơ sở đúng; needsReview=false. Đây là lỗi số không cảnh báo thêm so với Sol trên bộ mới.

## Kết luận hiện tại

Chi phí Luna khoảng 24.499 VND/1.000 lượt trên đúng bộ/cấu hình đã thử, thấp hơn nhiều trần vận hành 300.000 VND/1.000 lượt; có dư địa phí và thử lại, nhưng tổng tiền thực phụ thuộc usage và lưu lượng production. Đợt này ghi nhận khoảng 637 VND phí token; không phải đã tiêu trọn ngân sách 5.000 VND.

Chất lượng 22/26 so với Sol 24/26; có hai ca không khớp mà không cảnh báo. Đây là ứng viên tiết kiệm để đánh giá tiếp, chưa đủ chứng cứ nghiệm thu production hoặc cho tự lưu. Không tự chạy thêm vòng sửa prompt/crop hoặc model khác trong ngân sách dư. Mọi cải tiến cần báo riêng cấu hình và bộ nhãn Việt/camera độc lập, cùng tiêu chí chất lượng thống nhất trước triển khai.

## Bằng chứng

Báo cáo HTML có đủ ảnh gốc, số từng trường, response đầy đủ và trường khác đáp án; JSON/CSV, các summary gốc và ledger trong artifacts/label-luna-2026-10-27. Ảnh FDA là ví dụ giáo dục; ảnh Open Food Facts ghi nguồn từng ảnh, CC BY-SA, metadata ODbL. Không đóng gói .env/runtime hoặc dữ liệu tài khoản.

Nguồn giá: [Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna), [Vision](https://developers.openai.com/api/docs/guides/images-vision).
'''
    md += '\n## Kết quả từng ảnh\n\n| Ảnh | Luna | Sol cũ | Trường Luna khác đáp án |\n|---|---|---|---|\n'
    body = f'<h1>DietDiary: Luna so với Sol</h1><p>27/10/2026 · {len(scored)}/26 ảnh · Luna khớp dữ liệu {summary["coreCorrect"]}/{len(scored)} · Sol cũ 24/26</p><p>Phí Luna suy từ token: {vnd:.0f}đ; chưa hóa đơn/thuế/phí. Cấu hình original/medium như Sol. Màu đỏ = khác đáp án; thiếu khác 0. Đọc Bao-cao.md để xem giới hạn bộ ảnh và phương pháp.</p>'
    image_dir = OUT / 'images'
    image_dir.mkdir(exist_ok=True)
    for case in data:
        luna = case['luna']
        mismatch = [f for f in FIELDS if luna and not luna['matches'][f]]
        md += f'| {case["id"]} | {"Đúng" if luna and core_ok(luna) else "Không khớp" if luna else "Chưa chạy"} | {"Đúng" if core_ok(case["sol"]) else "Không khớp"} | {", ".join(mismatch)} |\n'
        image = Path(case['image'])
        if hashlib.sha256(image.read_bytes()).hexdigest() != case['sha256']:
            raise ValueError('image_hash_mismatch')
        shutil.copy2(image, image_dir / (case['id'] + '.jpg'))
        encoded = base64.b64encode(image.read_bytes()).decode('ascii')
        body += f'<section id="{esc(case["id"])}"><h2>{esc(case["id"])}</h2><div class="pair"><div><img alt="Nhãn gốc" src="data:image/jpeg;base64,{encoded}"><p><a href="{esc(case["sourceUrl"])}">Nguồn ảnh</a></p><small>SHA-256: {esc(case["sha256"])}</small></div><div><table><tr><th>Nguồn</th>'
        body += ''.join('<th>' + esc(f) + '</th>' for f in FIELDS) + '</tr><tr><th>Đáp án</th>'
        body += ''.join('<td>' + esc(fmt(case['expected'][f])) + '</td>' for f in FIELDS) + '</tr>'
        for model in ['luna', 'sol']:
            record = case[model]
            if not record:
                body += f'<tr><th>{model}</th><td colspan="7">Chưa chạy</td></tr>'
                continue
            body += '<tr><th>' + model + '</th>' + ''.join('<td class="' + ('ok' if record['matches'][f] else 'bad') + '">' + esc(fmt(record['extracted'][f])) + '</td>' for f in FIELDS) + '</tr>'
        body += '</table>'
        for model in ['luna', 'sol']:
            body += '<details><summary>' + model + ': response và token</summary><pre>' + esc(json.dumps(case[model], ensure_ascii=False, indent=2)) + '</pre></details>'
        body += '</div></div></section>'
    (ROOT / 'docs/nutrition-label-luna-2026-10-27.md').write_text(md, encoding='utf-8')
    (OUT / 'Bao-cao.md').write_text(md, encoding='utf-8')
    (OUT / 'status.md').write_text(md, encoding='utf-8')
    page = '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DietDiary Luna</title><style>body{font:16px/1.5 Arial,sans-serif;max-width:1500px;margin:24px auto;padding:0 16px;color:#171717}.pair{display:grid;grid-template-columns:minmax(220px,35%) minmax(0,1fr);gap:24px}img{max-width:100%;max-height:700px;object-fit:contain}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #bbb;padding:8px;overflow-wrap:anywhere}section{border-top:2px solid #555;padding:24px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f4f4;padding:14px}.bad{background:#ffe5e5;color:#9a1111}small{overflow-wrap:anywhere}summary{cursor:pointer;padding:12px 0;font-weight:bold}@media(max-width:900px){.pair{display:block}table{font-size:12px}th,td{padding:5px}}</style>' + body + '</html>'
    (OUT / 'Bao-cao-doi-chieu.html').write_text(page, encoding='utf-8')
    raw = OUT / 'raw_runs'
    raw.mkdir(exist_ok=True)
    for path, _ in runs:
        shutil.copy2(path, raw / (path.parent.name + '.json'))
    archive = ROOT / 'artifacts/DietDiary-Luna-test-2026-10-27.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in ['Bao-cao.md', 'Bao-cao-doi-chieu.html', 'results.json', 'results.csv', 'budget.json', 'plan.json']:
            z.write(OUT / name, name)
        for folder in ['images', 'raw_runs']:
            for path in sorted((OUT / folder).glob('*')):
                z.write(path, str(path.relative_to(OUT)))
    print(json.dumps(summary, ensure_ascii=True, indent=2))


if __name__ == '__main__':
    main()
