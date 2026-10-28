"""Development v2 rules baseline, not production. Only OCR text/boxes enter this module.

No label IDs, brand lookup, reference values, network, or model calls.
Does not reconstruct unreadable digits or use 4/4/9.
"""
import re
import unicodedata

VERSION = 'rules-v2-2026-10-26-development'
NUMBER = r'(?:\d+(?:[.,]\d+)?)'


def normalize(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text.lower().replace('đ', 'd'))
                   if unicodedata.category(c) != 'Mn')


def rows_from_words(words):
    rows = []
    for word in sorted(words, key=lambda w: ((w['box'][1] + w['box'][3]) / 2, w['box'][0])):
        x1, y1, x2, y2 = word['box']
        cy, height = (y1 + y2) / 2, max(1, y2 - y1)
        row = next((r for r in reversed(rows) if abs(r['cy'] - cy) <= 0.45 * min(r['h'], height)), None)
        if row is None:
            # Different font sizes can share a baseline (e.g. Calories vs 230).
            row = next((r for r in reversed(rows)
                        if min(r['bottom'], y2) - max(r['top'], y1) >= 0.6 * min(r['h'], height)), None)
        if row is None:
            row = {'cy': cy, 'h': height, 'top': y1, 'bottom': y2, 'words': []}
            rows.append(row)
        row['words'].append(word)
    for row in rows:
        row['words'].sort(key=lambda w: w['box'][0])
        row['text'] = ' '.join(w['text'] for w in row['words'])
        row['norm'] = normalize(row['text'])
        row['numbers'] = []
        for index, word in enumerate(row['words']):
            txt = normalize(word['text'])
            for match in re.finditer(NUMBER, txt):
                following = txt[match.end():].lstrip()
                preceding = txt[:match.start()].rstrip()
                if not following and index + 1 < len(row['words']):
                    following = normalize(row['words'][index + 1]['text']).lstrip()
                if not preceding and index > 0:
                    preceding = normalize(row['words'][index - 1]['text']).rstrip()
                x1, _, x2, _ = word['box']
                row['numbers'].append({'value': float(match.group().replace(',', '.')),
                    'x': x1 + (x2 - x1) * (match.start() + match.end()) / (2 * max(1, len(txt))),
                    'percent': following.startswith('%'), 'inequality': preceding.endswith(('<', '>', '≤', '≥')),
                    'score': word['score'], 'after': following, 'before': preceding})
    return rows


PATTERNS = {
    'kcal': r'\b(?:calories|calorie|energy|energie|energetique|energia|nang luong|kcal)\b',
    'proteinG': r'\b(?:protein\w*|proteine\w*|protid\w*|chat dam|dam)\b',
    'carbsG': r'\b(?:total carbohydrate\w*|carbohydrate\w*|carboidrati|glucides|carbs|chat bot duong|hydrat\w* carbon|cacbohydrat\w*)\b',
    'fatG': r'\b(?:total fat|fat|grassi|matieres grasses|lipides|chat beo|lipid\w*)\b',
}
EXCLUSIONS = r'\b(?:saturated|saturat\w*|trans|bao hoa|of which|dont|di cui|from fat|tu chat beo)\b'


def parse_ocr(ocr):
    rows = rows_from_words(ocr['words'])
    issues = []
    basis_quantity, basis_unit, column_x = None, None, None
    headers = []
    for index, row in enumerate(rows):
        header_context = ' '.join(r['norm'] for r in rows[max(0, index - 1):index + 2])
        if re.search(r'100\s*(?:g|ml)\b', row['norm']) and re.search(r'\b(?:per|pour|par|trong|tren|moi|nutrition\w*|nutritive\w*)\b|/', header_context):
            match = re.search(r'100\s*(g|ml)\b', row['norm'])
            if match:
                headers.append((row, match.group(1)))
    if headers:
        row, basis_unit = headers[0]
        basis_quantity = 100
        hits = [n for n in row['numbers'] if n['value'] == 100]
        if len(hits) == 1:
            column_x = hits[0]['x']
        if len({u for _, u in headers}) > 1:
            basis_quantity, basis_unit = None, None
            issues.append('conflicting_100g_100ml_headers')
    else:
        for index, row in enumerate(rows):
            if not re.search(r'\b(?:serving size|portion|khau phan|porzione|serving\s*\()', row['norm']):
                continue
            context = row['norm']
            if not re.search(r'(' + NUMBER + r')\s*(g|ml)\b', context) and index + 1 < len(rows):
                next_row = rows[index + 1]
                if next_row['cy'] - row['cy'] <= 2.5 * max(row['h'], next_row['h']):
                    context += ' ' + next_row['norm']
            matches = list(re.finditer(r'(' + NUMBER + r')\s*(g|ml)\b', context))
            if len(matches) == 1:
                basis_quantity = float(matches[0].group(1).replace(',', '.'))
                basis_unit = matches[0].group(2)
                break
    if basis_quantity is None:
        issues.append('missing_or_ambiguous_basis')
    result = {'basisQuantity': basis_quantity, 'basisUnit': basis_unit}
    evidence = {}
    for field, pattern in PATTERNS.items():
        matches = []
        for index, row in enumerate(rows):
            found = re.search(pattern, row['norm'])
            if not found or re.search(EXCLUSIONS, row['norm']):
                continue
            if field == 'kcal' and re.search(r'\b(?:daily|diet|advice|general|needs|requirements|besoin|reference|valeur quotidienne)\b', row['norm']):
                continue
            # Horizontal panels need a separate layout resolver, never mix nutrient columns.
            other_labels = sum(bool(re.search(p, row['norm'])) for p in PATTERNS.values())
            if other_labels > 1:
                issues.append('horizontal_or_merged_nutrient_row')
                continue
            candidates = [n for n in row['numbers'] if not n['percent']]
            if not candidates and index + 1 < len(rows):
                next_row = rows[index + 1]
                if (next_row['cy'] - row['cy'] <= 2.0 * max(row['h'], next_row['h'])
                    and not any(re.search(p, next_row['norm']) for p in PATTERNS.values())
                    and re.fullmatch(r'[\d\s.,<>=≤≥()gmkcalKJ%/]+', next_row['norm'])):
                    candidates = [n for n in next_row['numbers'] if not n['percent']]
            if field == 'kcal':
                explicit = [n for n in candidates if n['after'].startswith('kcal')]
                if explicit:
                    candidates = explicit
                elif re.search(r'\bkj\b', row['norm']):
                    issues.append('energy_kj_without_resolved_kcal')
                    candidates = []
                elif not re.search(r'\b(?:calories|calorie|kcal)\b', row['norm']):
                    candidates = []
            if len(candidates) > 1 and column_x is not None:
                candidates = [min(candidates, key=lambda n: abs(n['x'] - column_x))]
            if len(candidates) != 1:
                if candidates:
                    issues.append(f'{field}:ambiguous_numeric_columns')
                continue
            candidate = candidates[0]
            value = None if candidate['inequality'] else candidate['value']
            matches.append((value, row['text'], candidate['score']))
            if candidate['inequality']:
                issues.append(f'{field}:inequality:{row["text"]}')
            if candidate['score'] < 0.8:
                issues.append(f'{field}:low_ocr_score')
        distinct = set(value for value, _, _ in matches)
        result[field] = matches[0][0] if len(distinct) == 1 else None
        evidence[field] = [text for _, text, _ in matches]
        if result[field] is None:
            issues.append(f'{field}:missing_or_conflicting')
    result['needsReview'] = bool(issues) or any(result[k] is None for k in result)
    result['issues'] = sorted(set(issues))
    return {'parserVersion': VERSION, 'draft': result, 'evidence': evidence,
            'rows': [r['text'] for r in rows]}


def numeric_coverage(text, expected):
    """Diagnostic presence only, NOT OCR accuracy: wrong columns also count as present."""
    observed = {float(m.group().replace(',', '.')) for m in re.finditer(NUMBER, normalize(text))}
    available = [(field, value) for field, value in expected.items()
                 if field in ('basisQuantity', 'kcal', 'proteinG', 'carbsG', 'fatG') and value is not None]
    return {'found': [f for f, v in available if v in observed],
            'missing': [f for f, v in available if v not in observed], 'total': len(available)}
