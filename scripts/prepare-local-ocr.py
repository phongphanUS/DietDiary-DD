"""Prepare public-image inputs only; no answer key enters OCR inference."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/local-ocr-2026-10-26'
SOURCES = ['label-benchmark', 'label-holdout-2026-10-20']


def prepare():
    cases = []
    for source in SOURCES:
        folder = ROOT / 'artifacts' / source
        manifest = json.loads((folder / 'manifest.json').read_text(encoding='utf-8'))
        for item in manifest['cases']:
            image = folder / item['image']
            digest = hashlib.sha256(image.read_bytes()).hexdigest()
            if digest != item['sha256']:
                raise ValueError('image_hash_mismatch')
            cases.append({'id': item['id'], 'image': str(image.resolve()),
                          'sha256': digest, 'sourceUrl': item['sourceUrl'],
                          'sourceSet': source})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'inputs.json').write_text(json.dumps({'cases': cases}, indent=2), encoding='utf-8')
    print(json.dumps({'images': len(cases), 'paidRequests': 0}))


if __name__ == '__main__':
    prepare()
