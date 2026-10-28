from pathlib import Path
import json
from PIL import Image, ImageOps, ImageDraw
import pypdfium2 as pdfium

root=Path(__file__).resolve().parents[2]
qa=root/'artifacts/label-evidence-qa-2026-10-20'
pdf=pdfium.PdfDocument(str(root/'artifacts/nutrition-label-evidence-2026-10-20/DietDiary-Ket-qua-thu-nhan-dinh-duong-2026-10-20.pdf'))
outside=[]
for index in range(len(pdf)):
    page=pdf[index]
    text=page.get_textpage()
    for char in range(text.count_chars()):
        box=text.get_charbox(char)
        # Ignore whitespace geometry; any visible glyph must stay in page margins.
        glyph=text.get_text_range(char,1)
        if glyph.strip() and (box[0]<25 or box[2]>page.get_width()-25 or box[1]<12 or box[3]>page.get_height()-20):
            outside.append({'page':index+1,'char':glyph,'box':box})
    text.close();page.close()
assert not outside, outside[:10]
files=sorted(qa.glob('page-*.png'))
assert len(files)==28
for group in range(4):
    sheet=Image.new('RGB',(1680,1320),'#dfe3e6')
    draw=ImageDraw.Draw(sheet)
    for position,file in enumerate(files[group*7:(group+1)*7]):
        with Image.open(file) as src:
            thumb=ImageOps.contain(src,(540,390))
            x=20+(position%3)*555
            y=32+(position//3)*435
            sheet.paste(thumb,(x,y))
            draw.text((x,y-20),f'Page {group*7+position+1}',fill='black')
    sheet.save(qa/f'contact-{group+1}.jpg',quality=90)
print(json.dumps({'pagesChecked':28,'visibleGlyphsOutsidePageMargins':len(outside),'contactSheets':4}))
