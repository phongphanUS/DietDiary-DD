# Nutrition label evaluation

Model evaluation and local OCR tools, separate from the application. Run commands from the **repository root**. These files were grouped here from `scripts/` on 2026-10-28; algorithms, prompts, answer keys, and historical results are unchanged.

## Checks without API calls

```powershell
node --test scripts/label-evaluation/label-eval-budget.test.mjs
python scripts/label-evaluation/test-local-ocr-parser.py
node scripts/label-evaluation/run-label-benchmark.mjs --validate-only
node scripts/label-evaluation/run-label-benchmark.mjs --validate-only --manifest artifacts/label-holdout-2026-10-20/manifest.json --truth scripts/label-evaluation/label-holdout-2026-10-20-ground-truth.json
```

Both validation commands require previously collected images and manifests in `artifacts/`. They check SHA-256 hashes and answer keys, then exit before loading keys or calling a provider. Parser tests use small synthetic inputs and do not run an OCR engine.

## Files

| Area | Files |
| --- | --- |
| Public image collection | `collect-label-benchmark.mjs`, `collect-label-holdout.mjs` |
| Label answer keys | `label-benchmark-ground-truth.json`, `label-holdout-2026-10-20-ground-truth.json` |
| Provider requests | `run-label-benchmark.mjs`, `probe-label-models.mjs` |
| Luna batch budget | `label-eval-budget.mjs`, `label-eval-budget.test.mjs` |
| Reports from saved API runs | `summarize-label-benchmark.mjs`, `report-label-candidates.mjs`, `report-label-luna.py` |
| PDF evidence export/checks | `build-label-evidence.py`, `check-label-evidence.py` |
| Local OCR preparation | `prepare-local-ocr.py`, `prepare-ocr-images.py` |
| Local OCR engines | `run-local-tesseract.mjs`, `run-local-paddleocr.py` |
| OCR parsers and reporting | `local-ocr-parser.py`, `local-ocr-parser-v1.py`, `test-local-ocr-parser.py`, `report-local-ocr.py` |

Both parser versions are retained for comparison with earlier runs. Python/Node OCR environments, model weights, images, responses, and generated reports live in `artifacts/`, outside the app dependencies. Some PDF/image exporters require Python libraries from the reporting environment; see the [local OCR report](../../docs/nutrition-label-local-ocr-2026-10-26.md).

## Budget and data

Do not start a new paid API benchmark without the project owner's approval of the **total batch budget**. Do not reuse unspent funds or edit/delete an old ledger to run more requests. The Luna runner requires an approved batch ledger and retains reservations when usage is unknown. It does not automatically retry or switch to a paid fallback.

Keys are read from environment variables or `.env.label-eval.local` at the repository root, without a `VITE_` prefix. Never commit keys, private images, or user responses. Evaluation sets use public images with source URLs and hashes; these scripts do not create foods or change account data.

The `report-*`, `summarize-*`, and `build-*` scripts can overwrite generated reports or ZIP files. To check folder organization, use the tests and validation commands above, along with syntax checks.

See the [documentation index](../../docs/README.md) for each run's results and limitations. Moving files is not a new benchmark and does not change historical model scores.
