"""Local CPU PaddleOCR inference; answer keys and .env are never loaded."""
import os
import hashlib
import json
import time
import faulthandler
from importlib.metadata import version
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'artifacts/local-ocr-2026-10-26'
os.environ['PADDLE_PDX_CACHE_HOME'] = str(OUT / 'models/paddlex')
os.environ['OMP_NUM_THREADS'] = '2'
os.environ['PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK'] = 'True'


def run():
    faulthandler.dump_traceback_later(90, repeat=False)
    from paddleocr import PaddleOCR
    started = time.perf_counter()
    engine = PaddleOCR(device='cpu',
                       text_detection_model_name='PP-OCRv5_mobile_det',
                       text_recognition_model_name='latin_PP-OCRv5_mobile_rec',
                       use_doc_orientation_classify=False, use_doc_unwarping=False,
                       use_textline_orientation=False, cpu_threads=2,
                       enable_mkldnn=False)
    faulthandler.cancel_dump_traceback_later()
    config = {'engine': 'PaddleOCR', 'version': version('paddleocr'),
              'paddleVersion': version('paddlepaddle'), 'lang': 'vi (Latin multilingual)',
              'ocrVersion': 'PP-OCRv5', 'device': 'CPU, 2 threads, MKLDNN disabled',
              'detector': 'PP-OCRv5_mobile_det', 'recognizer': 'latin_PP-OCRv5_mobile_rec',
              'preprocessing': 'original bytes; built-in detection resizing; no manual crop/rotation',
              'initSeconds': time.perf_counter() - started}
    print(json.dumps({'stage': 'engine_initialized', 'seconds': config['initSeconds']}), flush=True)
    target = OUT / 'paddleocr'
    target.mkdir(exist_ok=True)
    cases = json.loads((OUT / 'inputs.json').read_text(encoding='utf-8'))['cases']
    for case in cases:
        if hashlib.sha256(Path(case['image']).read_bytes()).hexdigest() != case['sha256']:
            raise ValueError('hash_mismatch')
        started = time.perf_counter()
        print(json.dumps({'stage': 'inference_start', 'id': case['id']}), flush=True)
        predictions = list(engine.predict(case['image']))
        words = []
        raw = []
        for prediction in predictions:
            payload = prediction.json
            if isinstance(payload, str):
                payload = json.loads(payload)
            raw.append(payload)
            obj = payload.get('res', payload)
            for text, score, polygon in zip(obj['rec_texts'], obj['rec_scores'], obj['rec_polys']):
                xs = [point[0] for point in polygon]
                ys = [point[1] for point in polygon]
                words.append({'text': text, 'score': float(score),
                              'box': [min(xs), min(ys), max(xs), max(ys)]})
        result = {**config, 'id': case['id'], 'sha256': case['sha256'],
                  'seconds': time.perf_counter() - started,
                  'text': '\n'.join(item['text'] for item in words), 'words': words,
                  'raw': raw}
        (target / (case['id'] + '.json')).write_text(
            json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({'engine': 'PaddleOCR', 'id': case['id'], 'words': len(words),
                          'seconds': result['seconds']}), flush=True)
    faulthandler.cancel_dump_traceback_later()


if __name__ == '__main__':
    run()
