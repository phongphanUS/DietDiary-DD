"""Package existing public label images and recorded model responses. No API calls."""
import base64
import csv
import hashlib
import html
import json
import statistics
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

from PIL import Image
from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, Table, TableStyle

PROJECT = Path(__file__).resolve().parents[2]
DEST = PROJECT / 'artifacts/nutrition-label-evidence-2026-10-20'
DEST.mkdir(parents=True, exist_ok=True)
(DEST / 'images').mkdir(exist_ok=True)
(DEST / 'raw_runs').mkdir(exist_ok=True)

def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))

datasets = [
    ('Bộ cũ', PROJECT / 'artifacts/label-benchmark/manifest.json', PROJECT / 'scripts/label-evaluation/label-benchmark-ground-truth.json'),
    ('Bộ mới', PROJECT / 'artifacts/label-holdout-2026-10-20/manifest.json', PROJECT / 'scripts/label-evaluation/label-holdout-2026-10-20-ground-truth.json'),
]
FIELDS = ['basisQuantity', 'basisUnit', 'kcal', 'proteinG', 'carbsG', 'fatG', 'needsReview']
CONFIGS = [
    ('astra', 'GPT-6 Astra', 'Astra', 'openai', 'gpt-6-astra', 'original', (10, 1, 50)),
    ('sol', 'GPT-5.6 Sol', 'Sol', 'openai', 'gpt-5.6-sol', 'original', (4, .4, 20)),
    ('mini_high', 'GPT-4o mini high', '4o mini high', 'openai', 'gpt-4o-mini', 'high', (.15, .075, .60)),
    ('mini_low', 'GPT-4o mini low', '4o mini low', 'openai', 'gpt-4o-mini', 'low', (.15, .075, .60)),
    ('flash', 'Gemini 3.8 Flash', 'Flash 3.8', 'gemini', 'gemini-3.8-flash', 'high', None),
    ('argon', 'Gemini 4 Argon', 'Argon', 'gemini', 'gemini-4-argon', 'high', None),
]
cases = []
for label, manifest_path, truth_path in datasets:
    manifest, truth = read_json(manifest_path), read_json(truth_path)
    assert truth['fields'] == FIELDS
    for item in sorted(manifest['cases'], key=lambda x: x['id']):
        key = item['id']
        raw = (manifest_path.parent / item['image']).read_bytes()
        assert hashlib.sha256(raw).hexdigest() == item['sha256'], key
        target = DEST / 'images' / f'{key}.jpg'
        target.write_bytes(raw)
        answer = truth['cases'][key]
        cases.append({**item, 'image': f'images/{key}.jpg', 'dataset': label,
                      'expected': dict(zip(FIELDS, answer['values'])), 'answerNote': answer.get('note'),
                      'tags': answer['tags'], 'group': answer['group']})
    (DEST / f'ground-truth-{label == "Bộ mới" and "new" or "old"}.json').write_text(
        json.dumps(truth, ensure_ascii=False, indent=2), encoding='utf-8')
assert len(cases) == 26 and len({x['id'] for x in cases}) == 26

attempts = {c[0]: [] for c in CONFIGS}
latest = {c[0]: {} for c in CONFIGS}
raw_run_names = []
for run_dir in sorted((PROJECT / 'artifacts/label-benchmark/runs').iterdir()):
    source = run_dir / 'summary.json'
    if not source.exists():
        continue
    run = read_json(source)
    configs = [c for c in CONFIGS if (run.get('provider'), run.get('model'), run.get('detail')) == (c[3], c[4], c[5])]
    if not configs:
        continue
    config = configs[0]
    raw_run_names.append(run_dir.name)
    # Only benchmark outputs are copied. No environment files, headers or SDK objects.
    (DEST / 'raw_runs' / f'{run_dir.name}.json').write_text(json.dumps(run, ensure_ascii=False, indent=2), encoding='utf-8')
    for outcome in run['outcomes']:
        assert outcome['id'] in {c['id'] for c in cases}
        record = {**outcome, 'runId': run['runId'], 'sourceRun': f'raw_runs/{run_dir.name}.json',
                  'detail': run.get('detail'), 'reasoning': run.get('reasoningEffort')}
        attempts[config[0]].append(record)
        latest[config[0]][outcome['id']] = record

def core_ok(record):
    return bool(record.get('matches')) and all(record['matches'][f] for f in FIELDS[:-1])

summary = []
for code, name, short, provider, model, detail, rates in CONFIGS:
    tried, final = attempts[code], list(latest[code].values())
    scored = [r for r in final if r.get('matches')]
    input_tokens = sum(r.get('usage', {}).get('input') or 0 for r in tried)
    output_tokens = sum(r.get('usage', {}).get('output') or 0 for r in tried)
    cached_tokens = sum(r.get('usage', {}).get('cached') or 0 for r in tried)
    usd = ((input_tokens-cached_tokens)*rates[0] + cached_tokens*rates[1] + output_tokens*rates[2])/1e6 if rates and scored else None
    row = {'code': code, 'name': name, 'provider': provider, 'model': model, 'detail': detail,
           'requests': len(tried), 'responses': len(scored), 'apiErrors': sum(not r.get('matches') for r in tried),
           'coreCorrect': sum(core_ok(r) for r in scored), 'allSevenCorrect': sum(r.get('allFieldsMatch', False) for r in scored),
           'medianSeconds': statistics.median(r['elapsedMs']/1000 for r in scored) if scored else None,
           'inputTokens': input_tokens, 'outputTokens': output_tokens, 'estimatedUsd': usd,
           'estimatedVnd': usd*26000 if usd is not None else None,
           'estimatedVndPer1000': usd*26000/len(tried)*1000 if usd is not None else None}
    for title in ('old', 'new'):
        pool = [r for r in scored if r['id'].startswith('holdout-') == (title == 'new')]
        row[title] = {'scored': len(pool), 'correct': sum(core_ok(r) for r in pool)}
    summary.append(row)
for case in cases:
    case['results'] = {c[0]: latest[c[0]].get(case['id']) for c in CONFIGS}

evidence = {'exportedOn': '2026-10-20', 'meaningOfAgent': 'Một model/cấu hình API đã chạy, không phải một subagent mới.',
            'summary': summary, 'cases': cases, 'rawRuns': raw_run_names,
            'limitations': ['Đáp án do trợ lý đọc từ ảnh trước inference, chưa có kiểm tra độc lập bởi người thứ hai.',
                            'Một ảnh bị lóa không xác minh được lượng thật; đáp án null là quy tắc thận trọng.',
                            'Tên sản phẩm không thuộc điểm chấm; phần name của model chỉ là output gốc.',
                            'Không có kết quả Argon để đo độ chính xác; API lỗi không phải đọc sai ảnh.']}
(DEST / 'results.json').write_text(json.dumps(evidence, ensure_ascii=False, indent=2), encoding='utf-8')

def number(value):
    if value is None:
        return 'Thiếu'
    return format(value, 'g') if isinstance(value, (int, float)) else str(value)

def basis(values):
    return f'{number(values.get("basisQuantity"))} {values.get("basisUnit") or ""}'.strip()

def review(values):
    return 'Cần xem' if values.get('needsReview') else 'Không'

def state(record):
    if record is None:
        return 'Chưa chạy'
    if not record.get('matches'):
        return f'API {record.get("httpStatus", record["status"])}'
    if core_ok(record):
        return 'Khớp' if record.get('allFieldsMatch') else 'Số khớp, khác cảnh báo'
    return 'Khác đáp án / quy tắc'

def money(value):
    return f'{value:,.0f}'.replace(',', '.') + 'đ' if value is not None else 'Chưa đo'

def pdf_text(value):
    return html.escape(str(value)).replace('\n', '<br/>')

with (DEST / 'results.csv').open('w', encoding='utf-8-sig', newline='') as file:
    writer = csv.writer(file)
    writer.writerow(['case_id', 'dataset', 'model_config', 'status'] + FIELDS + ['elapsed_ms', 'input_tokens', 'output_tokens', 'issues'])
    for case in cases:
        for config in CONFIGS:
            record = case['results'][config[0]]
            values = (record or {}).get('extracted') or {}
            issues = json.dumps(values.get('issues', []), ensure_ascii=False)
            writer.writerow([case['id'], case['dataset'], config[1], state(record)] + [values.get(f) for f in FIELDS] +
                            [(record or {}).get('elapsedMs'), ((record or {}).get('usage') or {}).get('input'), ((record or {}).get('usage') or {}).get('output'), issues])

pdfmetrics.registerFont(TTFont('ArialVN', 'C:/Windows/Fonts/arial.ttf'))
pdfmetrics.registerFont(TTFont('ArialVNBold', 'C:/Windows/Fonts/arialbd.ttf'))
pdfmetrics.registerFontFamily('ArialVN',normal='ArialVN',bold='ArialVNBold',italic='ArialVN',boldItalic='ArialVNBold')
W, H = 841.89, 595.28
INK, MUTED = colors.HexColor('#15212c'), colors.HexColor('#5d6771')
styles = {
    'body': ParagraphStyle('body', fontName='ArialVN', fontSize=10, leading=15, textColor=INK, alignment=TA_LEFT),
    'small': ParagraphStyle('small', fontName='ArialVN', fontSize=8.3, leading=11.7, textColor=MUTED),
    'cell': ParagraphStyle('cell', fontName='ArialVN', fontSize=8.2, leading=10.7, textColor=INK),
    'head': ParagraphStyle('head', fontName='ArialVNBold', fontSize=9, leading=12, textColor=INK),
}
pdf_path = DEST / 'DietDiary-Ket-qua-thu-nhan-dinh-duong-2026-10-20.pdf'
c = canvas.Canvas(str(pdf_path), pagesize=(W,H))
c.setTitle('DietDiary Ket qua thu doc nhan dinh duong')
c.setAuthor('DietDiary')

def p(text, x, y, width, style='body'):
    para = Paragraph(text, styles[style])
    _, height = para.wrap(width, 1000)
    para.drawOn(c, x, y-height)
    return y-height

def page_header(title, subtitle):
    c.setFillColor(INK)
    c.setFont('ArialVNBold', 20)
    c.drawString(34, H-43, title)
    p(pdf_text(subtitle),34,H-57,W-68,'small')
    c.setStrokeColor(colors.HexColor('#d7dce1'))
    c.line(34, H-82,W-34,H-82)

def footer():
    c.setFont('ArialVN',8)
    c.setFillColor(MUTED)
    c.drawString(34,24,'DietDiary | Thử API ngày 15 và 20/10/2026 | Ảnh gốc và JSON nằm trong gói đi kèm')
    c.drawRightString(W-34,24,str(c.getPageNumber()))

def draw_table(data, widths, x, y, row_bad=None):
    rows = [[Paragraph(pdf_text(cell), styles['cell']) for cell in row] for row in data]
    table=Table(rows,colWidths=widths,repeatRows=1,hAlign='LEFT')
    commands=[('BACKGROUND',(0,0),(-1,0),colors.HexColor('#edf1f4')),('VALIGN',(0,0),(-1,-1),'TOP'),
              ('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),
              ('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),
              ('LINEBELOW',(0,0),(-1,0),.6,colors.HexColor('#b4bcc4')),
              ('LINEBELOW',(0,1),(-1,-1),.3,colors.HexColor('#dce1e5'))]
    for row,col in row_bad or []:
        commands.append(('BACKGROUND',(col,row),(col,row),colors.HexColor('#ffe3df')))
    table.setStyle(TableStyle(commands))
    _, height=table.wrap(sum(widths),1000)
    table.drawOn(c,x,y-height)
    return y-height

page_header('Kết quả thử đọc nhãn dinh dưỡng','Báo cáo bằng chứng | 26 ảnh | 6 cấu hình model | Xuất ngày 20/10/2026')
y=p('Astra khớp đáp án và quy tắc nhiều nhất trong bộ đã thử. Tuy nhiên, cả Astra và Sol đều trả một lượng cụ thể mà không cảnh báo khi ảnh lóa che chữ số. Kết quả chưa đủ để tự động lưu mà không đối chiếu.',34,H-101,W-68)
y-=20
data=[['Model và cấu hình','Bộ cũ','Bộ mới','API có kết quả','Lỗi API / lượt gọi','Trung vị','Phí / 1.000 lượt']]
for row in summary:
    price=money(row['estimatedVndPer1000']) if row['provider']=='openai' else ('0 trong quota Free*' if row['responses'] else 'Chưa đo')
    data.append([row['name'],f"{row['old']['correct']}/{row['old']['scored']}",f"{row['new']['correct']}/{row['new']['scored']}",str(row['responses']),f"{row['apiErrors']} / {row['requests']}",f"{row['medianSeconds']:.2f}s" if row['medianSeconds'] is not None else 'Không có',price])
y=draw_table(data,[167,58,58,100,119,78,194],34,y)
y-=17
y=p('Điểm trong bảng là số ca khớp lượng, đơn vị cơ sở và cả kcal/P/C/F trên số phản hồi chấm được. 0/0 nghĩa là chưa có phản hồi để chấm. Màu đỏ ở các trang ca thử chỉ phần khác đáp án/quy tắc; không tự khẳng định một lượng bị lóa là số đo chắc chắn sai.',34,y,W-68,'small')
y-=10
y=p('Giá được suy từ token API và đơn giá đúng model, giả định 26.000 VND/USD, chưa xác minh hóa đơn hoặc cộng thuế/phí. Astra/Sol giữ ảnh gốc (original); mini dùng high/low nên không so chi phí như thể cùng cách xử lý ảnh. *Giá 0 của Flash chỉ áp dụng trong quota của project Free; chưa kiểm tra hóa đơn key.',34,y,W-68,'small')
y-=12
p('Tên “agent” trong gói này chỉ một model/cấu hình API đã thử. Không có subagent mới được gọi để thay kết quả. Tên sản phẩm không nằm trong điểm chấm; phần name vẫn có trong output gốc.',34,y,W-68,'small')
footer();c.showPage()

page_header('Phạm vi và cách kiểm tra','Đáp án được lập trước inference | Không chạy lại API khi tạo tài liệu')
y=H-104
for title, body in [
    ('Bộ ảnh','18 ảnh cũ thuộc 11 nhóm (gồm 4 biến thể cùng nhãn FDA), cộng 8 ảnh mới thuộc 8 mã sản phẩm khác. 26 ảnh không phải 26 sản phẩm độc lập. Bộ mới chỉ có một nhãn Việt/Anh rõ; chưa đại diện camera điện thoại và mọi nhãn Việt.'),
    ('Đáp án','Trợ lý đọc từ đúng ảnh tải về trước khi gửi model, chưa được một người thứ hai kiểm tra độc lập. Không dùng nutriments từ catalog hoặc output của model làm đáp án. Thiếu khác 0; “protein <1 g” không được ghi thành số chính xác 0 hoặc 1.'),
    ('Cấu hình','Astra và Sol: cùng prompt/schema, detail=original, reasoning=medium, max output=4096; mỗi ảnh một lượt/model. Mini high/low và Flash là lượt cũ ngày 15/10. Argon trả 429, không có draft. Từng request, prompt, schema, thời gian và usage nằm trong raw_runs.'),
    ('Ca cần chú ý','Nutella: Sol đọc đúng 81 kcal/15 g nhưng không chọn cột 100 g theo prompt. Ảnh lóa ở bộ mới: Astra 140 g, Sol 190 g, cả hai không cảnh báo; chưa xác minh được lượng thật. Đây là lỗi xử lý mơ hồ, không phải chứng cứ cả hai chắc chắn sai một lượng đã đo.'),
    ('Đề xuất','Ưu tiên thử tiếp Astra làm bộ đọc chính. Đối chiếu độc lập với Sol có thể phát hiện bất đồng nhưng vẫn có thể cùng sai. Khi khác số/cơ sở, yêu cầu chụp lại hoặc sửa từ nhãn; không lấy trung bình hay mặc định chọn model đắt hơn. Chưa chốt provider/pipeline và chưa sửa app.'),
]:
    y=p(f'<b>{title}.</b> {body}',34,y,W-68)-15
p('Nguồn ảnh: FDA (mẫu giáo dục) và Open Food Facts contributors (ảnh CC BY-SA, metadata ODbL). Nguồn từng ca, URL ảnh và SHA-256 được giữ trong results.json; ảnh trong thư mục images là bản gốc nguyên byte. results.csv có một dòng cho mỗi ca/model, gồm cả “chưa chạy”.',34,y,W-68,'small')
footer();c.showPage()

NOTES={
    'off-3017620422003-en':'Ảnh chỉ lộ một phần năng lượng, không thấy đủ macro. Cột 100 g được ưu tiên theo prompt; 81 kcal/15 g vẫn là số thật trên ảnh. Không được suy macro theo thương hiệu.',
    'off-5449000000996-az':'Cơ sở bị cắt: kỳ vọng lượng/đơn vị là thiếu và cần xem lại; vẫn có thể trích các số đọc được.',
    'holdout-8801073115378-en':'Chữ số giữa của lượng khẩu phần bị lóa. Đáp án yêu cầu báo thiếu; chưa xác minh được lượng thật. Astra và Sol trả hai lượng khác nhau nhưng không cảnh báo.',
    'holdout-0015000045203-en':'Nhãn ghi protein <1 g: giữ null và cảnh báo, không nhập 0 hoặc 1 g như số chính xác.',
    'holdout-8934563138165-vi':'Nguồn gắn nhãn ngôn ngữ vi nhưng ảnh thực tế tiếng Pháp. Cơ sở 100 g khác khối lượng gói 77 g.',
}

for index,case in enumerate(cases,1):
    title=f'Ca {index:02d}  {case["dataset"]}'
    page_header(title,case['id'])
    image_path=DEST/case['image']
    with Image.open(image_path) as image:
        iw,ih=image.size
    scale=min(299/iw,409/ih)
    dw,dh=iw*scale,ih*scale
    c.drawImage(str(image_path),34+(299-dw)/2,76+(409-dh)/2,width=dw,height=dh,mask='auto')
    x,width=356,452
    y=H-105
    y=p('Đáp án và kết quả từng model',x,y,width,'head')-9
    table_data=[['Nguồn','Cơ sở','kcal','P g','C g','F g','Cần xem']]
    expected=case['expected']
    table_data.append(['Đáp án',basis(expected),number(expected['kcal']),number(expected['proteinG']),number(expected['carbsG']),number(expected['fatG']),review(expected)])
    bad=[]
    for config in CONFIGS:
        record=case['results'][config[0]]
        if record and record.get('extracted'):
            val=record['extracted']
            table_data.append([config[2],basis(val),number(val.get('kcal')),number(val.get('proteinG')),number(val.get('carbsG')),number(val.get('fatG')),review(val)])
            matches=record.get('matches',{})
            for col,fs in [(1,['basisQuantity','basisUnit']),(2,['kcal']),(3,['proteinG']),(4,['carbsG']),(5,['fatG']),(6,['needsReview'])]:
                if not all(matches.get(f,False) for f in fs):bad.append((len(table_data)-1,col))
        else:
            table_data.append([config[2],'','','','','',state(record)])
    y=draw_table(table_data,[94,66,47,43,43,43,116],x,y,bad)-13
    note=NOTES.get(case['id'],'Thiếu là null hoặc trạng thái chưa có số chính xác. “Chưa chạy” khác với lỗi API và không được tính là đọc sai. Xem JSON trong HTML/gói dữ liệu để kiểm tra toàn bộ output và issues.')
    y=p(pdf_text(note),x,y,width,'small')-11
    deviations=[]
    for config in CONFIGS:
        record=case['results'][config[0]]
        if record and record.get('matches') and not record.get('allFieldsMatch'):
            deviations.append(f'{config[2]}: '+', '.join(f for f in FIELDS if not record['matches'][f]))
    if deviations:
        y=p('Khác kỳ vọng: '+pdf_text('; '.join(deviations)),x,y,width,'small')-10
    source=case.get('sourceUrl','')
    y=p('Nguồn ảnh: '+pdf_text(source),x,y,width,'small')-9
    p('SHA-256: '+pdf_text(case['sha256']),x,y,width,'small')
    c.linkURL(source,(x, y+8, x+width, y+32),relative=0,thickness=0)
    footer();c.showPage()
c.save()

# Offline HTML embeds exact image bytes and contains full per-model outputs.
esc=html.escape
summary_html='<table><thead><tr><th>Model</th><th>Bộ cũ</th><th>Bộ mới</th><th>Lỗi API / lượt gọi</th><th>Phí suy /1.000 lượt</th></tr></thead><tbody>'
for row in summary:
    price=money(row['estimatedVndPer1000']) if row['provider']=='openai' else ('0 trong quota Free nếu project ở Free' if row['responses'] else 'Chưa đo')
    summary_html+=f'<tr><td>{esc(row["name"])}</td><td>{row["old"]["correct"]}/{row["old"]["scored"]}</td><td>{row["new"]["correct"]}/{row["new"]["scored"]}</td><td>{row["apiErrors"]}/{row["requests"]}</td><td>{esc(price)}</td></tr>'
summary_html+='</tbody></table>'
sections=[]
for index,case in enumerate(cases,1):
    encoded=base64.b64encode((DEST/case['image']).read_bytes()).decode('ascii')
    ans=case['expected']
    table='<tr><th>Nguồn</th><th>Cơ sở</th><th>kcal</th><th>P g</th><th>C g</th><th>F g</th><th>Cần xem</th><th>Kết quả</th></tr>'
    table+=f'<tr><th>Đáp án</th><td>{esc(basis(ans))}</td>'+''.join(f'<td>{number(ans[f])}</td>' for f in ['kcal','proteinG','carbsG','fatG'])+f'<td>{review(ans)}</td><td>Đọc từ ảnh trước inference</td></tr>'
    details=[]
    for config in CONFIGS:
        record=case['results'][config[0]]
        val=(record or {}).get('extracted') or {}
        table+=f'<tr><th>{esc(config[1])}</th>'
        for text,fs in [(basis(val),['basisQuantity','basisUnit'])]+[(number(val.get(f)),[f]) for f in ['kcal','proteinG','carbsG','fatG']]+[(review(val),['needsReview'])]:
            css='bad' if record and record.get('matches') and not all(record['matches'][f] for f in fs) else ''
            table+=f'<td class="{css}">{esc(text) if val else ""}</td>'
        table+=f'<td>{esc(state(record))}</td></tr>'
        if record:
            details.append(f'<details><summary>{esc(config[1])} - output và usage gốc</summary><pre>{esc(json.dumps(record,ensure_ascii=False,indent=2))}</pre></details>')
    note=NOTES.get(case['id'],case.get('answerNote') or '')
    sections.append(f'<section id="case-{index}"><h2>Ca {index:02d} - {esc(case["dataset"])}</h2><p class="muted">{esc(case["id"])}</p><div class="case"><a href="{case["image"]}"><img alt="Nhãn gốc ca {index}" src="data:image/jpeg;base64,{encoded}"></a><div><div class="scroll"><table>{table}</table></div><p>{esc(note)}</p><p><a href="{esc(case.get("sourceUrl",""),quote=True)}">Nguồn gốc</a> · <a href="{case["image"]}">Mở ảnh nguyên bản</a></p><p class="hash">SHA-256 {case["sha256"]}</p>{"".join(details)}</div></div></section>')
document=f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DietDiary Kết quả thử đọc nhãn dinh dưỡng</title><style>
body{{font:16px/1.6 Arial,sans-serif;color:#15212c;background:#fff;max-width:1300px;margin:36px auto;padding:0 24px}}h1{{font-size:32px;line-height:1.25}}h2{{margin-top:36px}}a{{color:#1757a4}}table{{border-collapse:collapse;width:100%;font-size:14px}}th,td{{padding:10px;text-align:left;border-bottom:1px solid #dce1e5;vertical-align:top}}th{{background:#edf1f4}}.bad{{background:#ffe3df}}.case{{display:grid;grid-template-columns:minmax(240px,360px) minmax(0,1fr);gap:28px}}img{{width:100%;height:auto}}section{{border-top:1px solid #dce1e5;margin-top:36px;padding-top:8px}}pre{{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;background:#f5f6f7;padding:14px}}summary{{cursor:pointer;padding:10px 0}}.scroll{{overflow-x:auto}}.muted,.hash{{color:#5d6771;font-size:13px}}.hash{{overflow-wrap:anywhere}}nav a{{display:inline-block;margin-right:14px}}@media(max-width:850px){{.case{{grid-template-columns:1fr}}.case img{{max-width:520px}}body{{padding:0 14px}}}}@media print{{details{{display:none}}section{{break-before:page}}}}</style></head><body>
<h1>Kết quả thử đọc nhãn dinh dưỡng DietDiary</h1><p>26 ảnh và kết quả từng model/cấu hình API. Xuất ngày 20/10/2026 từ response đã lưu, không gọi lại model.</p>
<p><b>Kết luận:</b> Astra khớp đáp án/quy tắc nhiều nhất trong bộ thử, nhưng cả Astra và Sol đều không cảnh báo ở ca lượng bị lóa. Chưa đủ bằng chứng để tự động lưu không đối chiếu. Argon chưa có phản hồi đọc nhãn để chấm.</p>{summary_html}
<p>Đáp án do trợ lý đọc trước inference, chưa được người thứ hai kiểm tra độc lập. Bộ cũ có mẫu lặp. Bộ mới chỉ có một nhãn Việt/Anh rõ ràng. Tên sản phẩm không nằm trong điểm chấm. “Thiếu” là null, không phải 0; ô đỏ là khác đáp án/quy tắc, không bảo đảm một lượng bị lóa đã được xác minh là sai. Phí suy từ token và giá niêm yết, tỷ giá giả định 26.000 VND/USD; không phải hóa đơn.</p>
<p>Ảnh được nhúng nguyên byte để đọc offline; bấm ảnh để mở bản gốc từ gói ZIP. Mở từng mục model bên dưới để xem JSON, issues, thời gian, token và run nguồn.</p><nav>{''.join(f'<a href="#case-{i}">Ca {i:02d}</a>' for i in range(1,27))}</nav>{''.join(sections)}
<footer><p>Ảnh: FDA (mẫu giáo dục) và Open Food Facts contributors (CC BY-SA); metadata ODbL. URL và hash từng ảnh được giữ. Không có API key, .env, header hoặc dữ liệu tài khoản trong gói này.</p></footer></body></html>'''
(DEST/'Bao-cao-doi-chieu.html').write_text(document,encoding='utf-8')
(DEST/'README.txt').write_text('DietDiary - Bo bang chung thu doc nhan dinh duong\n\nMo PDF de xem bao cao 28 trang, moi ca mot trang.\nMo Bao-cao-doi-chieu.html de xem anh, bang so sanh va JSON tung model offline.\nimages/: 26 anh goc, nguyen byte va hash.\nresults.json: toan bo dap an, model output, usage va nguon anh.\nresults.csv: 156 dong ca/model (ke ca chua chay).\nraw_runs/: response/summary cua cac lan goi API da luu, co prompt/schema.\nground-truth-old.json, ground-truth-new.json: dap an da lap truoc inference.\n\n"Agent" la model/cau hinh API da thu. Khong phai ket qua subagent moi.\nKhong co key, .env, header hay du lieu tai khoan. Khong goi lai API khi xuat.\nAnh OFF: CC BY-SA; metadata ODbL; FDA: mau giao duc.\n',encoding='utf-8')

reader=PdfReader(str(pdf_path))
assert len(reader.pages)==28, len(reader.pages)
pdf_text_all='\n'.join(page.extract_text() for page in reader.pages)
for case in cases:
    assert case['id'] in pdf_text_all, case['id']
assert sum(len(page.images) for page in reader.pages)==26
assert document.count('<section id="case-')==26
assert document.count('data:image/jpeg;base64,')==26

archive=DEST.parent/'DietDiary-Bo-anh-va-ket-qua-test-2026-10-20.zip'
with ZipFile(archive,'w',ZIP_DEFLATED,compresslevel=6) as bundle:
    for file in sorted(DEST.rglob('*')):
        if file.is_file():bundle.write(file,file.relative_to(DEST))
with ZipFile(archive) as bundle:
    assert not any(Path(name).name.startswith('.env') for name in bundle.namelist())
    assert sum(name.startswith('images/') for name in bundle.namelist())==26
    assert bundle.testzip() is None
print(json.dumps({'pdf':str(pdf_path),'html':str(DEST/'Bao-cao-doi-chieu.html'),'archive':str(archive),'pages':28,'images':26,'modelConfigurations':6,'csvRows':156,'requestsArchived':sum(row['requests'] for row in summary),'pdfBytes':pdf_path.stat().st_size,'zipBytes':archive.stat().st_size},ensure_ascii=False))
