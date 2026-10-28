"""Uniform optional Tesseract preprocessing, no labels/answer-key/manual ROI."""
import json
from pathlib import Path
from PIL import Image, ImageOps, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/local-ocr-2026-10-26'
target = OUT / 'prepared'
target.mkdir(exist_ok=True)
for case in json.loads((OUT / 'inputs.json').read_text(encoding='utf-8'))['cases']:
    with Image.open(case['image']) as source:
        image = ImageOps.grayscale(ImageOps.exif_transpose(source))
    scale = max(1, min(2, 1600 / max(image.size)))
    if scale > 1:
        image = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
    image = ImageOps.autocontrast(image, cutoff=1)
    image = image.filter(ImageFilter.UnsharpMask(radius=1, percent=100, threshold=3))
    image.save(target / (case['id'] + '.png'))
print('Prepared 26 images; no external inference.')
