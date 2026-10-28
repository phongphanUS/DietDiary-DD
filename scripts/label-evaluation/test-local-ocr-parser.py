"""Synthetic policy checks; no benchmark images/reference answers in parser tests."""
import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('parser', Path(__file__).with_name('local-ocr-parser.py'))
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)


def ocr(lines):
    words = []
    for y, line in enumerate(lines):
        for x, text in enumerate(line):
            words.append({'text': text, 'box': [x * 100, y * 30, x * 100 + 85, y * 30 + 20], 'score': .99})
    return {'words': words}


class ParserTests(unittest.TestCase):
    def test_percent_is_not_macro(self):
        draft = parser.parse_ocr(ocr([['Serving size', '30g'], ['Calories', '140'],
            ['Total Fat', '6g', '9', '%'], ['Total Carbohydrate', '20g', '7%'], ['Protein', '4g']]))['draft']
        self.assertEqual([draft[k] for k in ('basisQuantity', 'kcal', 'fatG', 'carbsG', 'proteinG')], [30, 140, 6, 20, 4])

    def test_two_columns_no_header_abstains(self):
        draft = parser.parse_ocr(ocr([['Total Fat', '8g', '3g']]))['draft']
        self.assertIsNone(draft['fatG'])
        self.assertTrue(draft['needsReview'])

    def test_inequality_preserved_not_zero(self):
        draft = parser.parse_ocr(ocr([['Protein', '<', '1g']]))['draft']
        self.assertIsNone(draft['proteinG'])
        self.assertTrue(any('inequality' in item for item in draft['issues']))

    def test_decimal_and_no_449_inference(self):
        draft = parser.parse_ocr(ocr([['per 100ml'], ['Protein', '3,2g'], ['Saturated fat', '1,5g'], ['Energy', '200kJ']]))['draft']
        self.assertEqual(draft['proteinG'], 3.2)
        self.assertIsNone(draft['kcal'])
        self.assertIsNone(draft['fatG'])
        self.assertEqual(draft['basisUnit'], 'ml')

    def test_basis_column_alignment(self):
        draft = parser.parse_ocr(ocr([['Nutrition', 'per 100g', 'per serving'], ['Total Fat', '8g', '2g']]))['draft']
        self.assertEqual(draft['fatG'], 8)

    def test_horizontal_panel_abstains(self):
        draft = parser.parse_ocr(ocr([['Protein', 'Carbohydrate', 'Fat'], ['3g', '20g', '8g']]))['draft']
        self.assertIsNone(draft['proteinG'])
        self.assertIsNone(draft['fatG'])

    def test_reference_diet_footnote_is_not_product_calories(self):
        draft = parser.parse_ocr(ocr([['Calories', '140'], ['a daily diet of', '2,000', 'calories']]))['draft']
        self.assertEqual(draft['kcal'], 140)

    def test_different_font_sizes_share_a_row(self):
        draft = parser.parse_ocr({'words': [
            {'text': 'Calories', 'box': [0, 110, 90, 120], 'score': .99},
            {'text': '140', 'box': [110, 100, 180, 150], 'score': .99},
        ]})['draft']
        self.assertEqual(draft['kcal'], 140)

    def test_basis_wraps_to_next_row(self):
        draft = parser.parse_ocr(ocr([['Serving size'], ['one cup (200ml)']]))['draft']
        self.assertEqual(draft['basisQuantity'], 200)
        self.assertEqual(draft['basisUnit'], 'ml')


if __name__ == '__main__':
    unittest.main()
