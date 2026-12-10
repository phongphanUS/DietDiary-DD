# DietDiary documentation

For current behavior, see the main README and implementation guides. Dated reports describe their specific evaluation runs, not acceptance of the entire application. Detailed product notes and historical reports are maintained in Vietnamese.

## Product and architecture

- [Engineering case study](engineering-case-study.md).
- [Product brief](../brief.md) and [working guidelines](../AGENTS.md).
- [Architecture](architecture.md), [data model](data-model.md), and [nutrition rules](nutrition.md).
- [Key decisions](decisions.md).
- [Interface design](../design.md) and [design system](../design-system/dietdiary/MASTER.md).

## Setup and implementation

- [Supabase, Google sign-in, and migrations](supabase-setup.md).
- [Gemini and local debugging](gemini-setup.md).
- [Nutrition catalog, sources, and search](nutrition-catalog.md).
- [Natural language input: implementation status](natural-language-implementation.md).
- [Library photos](food-images.md), [voice input](voice-input.md), and [Luna label scanning](nutrition-label-implementation.md).
- [Personal Android build](android-personal.md) and [personal Windows build](windows-personal.md).
- [Build, test, and evaluation scripts](../scripts/README.md).
- [Serving sizes and desktop/Android updates](updates-and-servings.md).

## Validation and open issues

- [Manual catalog QA with sample data](../tests/manual/README.md).
- [Direct-entry and catalog validation handoff](../openspec/changes/DIETDIARY-APPLY-HANDOFF.md).

- [AI audit: 13 known failures](ai-edge-case-audit.md) and [planned live model corpus](ai-language-corpus.md).
- [Online validation](online-validation.md), [Supabase connection checks](supabase-connection-check.md), and [security review](security-review.md).
- [Prototype validation](prototype-validation.md) and [browser diagnostics](browser-diagnostics.md).
- [Food logging review](food-logging-review.md), [natural language design](natural-language-diary.md), [library flow trial](flow-trial.md), and [LLM trial](llm-trial.md).
- [Earlier project review](reviews/MACROMATE_PROJECT_AUDIT.md). The original filename and contents are preserved; its recommendations are not automatically approved requirements.

## Nutrition label evaluation

- [Scope and acceptance criteria](nutrition-label-scan.md).
- [Initial benchmark: 2026-10-15](nutrition-label-benchmark.md).
- [Model candidates: 2026-10-20](nutrition-label-candidates-2026-10-20.md).
- [Local OCR: 2026-10-26](nutrition-label-local-ocr-2026-10-26.md).
- [Luna: 2026-10-27](nutrition-label-luna-2026-10-27.md).

Images, responses, logs, and installers live in `artifacts/` on the development machine and are not included in the repository. See [scripts/label-evaluation](../scripts/label-evaluation/README.md) for rerun instructions. Historical examples do not authorize new paid API calls.
