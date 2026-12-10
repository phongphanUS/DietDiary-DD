# DietDiary engineering case study

DietDiary is a personal project for logging the same foods from a phone and a Windows laptop. It combines a reusable food library, direct logging when only the nutrition numbers are known, and lookup for foods the user has yet to save.

## Architecture

```mermaid
flowchart LR
    UI["React and TypeScript UI"] --> Domain["Nutrition and diary rules"]
    UI --> Store["Diary and library repository"]
    Electron["Windows / Electron"] --> UI
    Capacitor["Android / Capacitor"] --> UI
    Store --> Postgres["Supabase Auth and PostgreSQL"]
    UI --> Drafts["Supabase Edge Functions"]
    Drafts --> AI["Text and label draft providers"]
```

The shared frontend handles input, review, and rendering. Platform code handles the desktop or mobile sign-in callback and native capabilities. Google sign-in uses PKCE, which binds the returned authorization code to the app instance that initiated login. PostgreSQL row-level security checks Google identity and ownership, and private photos use authenticated storage access.

## Engineering decisions

- **Preserve diary history.** A journal entry copies the food name and nutrition used for the logged portion. Editing the food later leaves prior totals intact. Serving choices scale from the original nutrition basis. [Nutrition calculations](../src/domain/nutrition.ts) · [Serving rules](../src/domain/servings.ts)
- **Make writes safe to retry.** Catalog actions carry a stable request ID and the source version seen in the confirmation form. The backend can return the previous result for a repeated request or ask for a fresh preview when the source has changed. [Catalog migration](../supabase/migrations/20261206090000_nutrition_catalog.sql) · [Database tests](../tests/nutrition-catalog.test.ts)
- **Keep estimation editable.** Natural language and label extraction create drafts. Saved library values provide the numbers for known foods. The user can review the amount and nutrition before committing an entry or food. [Text draft implementation](natural-language-implementation.md) · [Label scanner implementation](nutrition-label-implementation.md)
- **Keep native privileges small.** Electron exposes a limited bridge for sign-in callbacks and updater commands. The renderer runs with sandboxing and context isolation. [Desktop bridge](../desktop/preload.cjs) · [Windows design and checks](windows-personal.md)

## Evidence and limits

- The shared catalog contains 1,005 published USDA records. Search gives priority to close matches for the food name and variant, shows the total, and pages results in groups of up to 24. Typo suggestions are marked as approximate and appear after a search finds no results. [Catalog data and search](nutrition-catalog.md)
- A QA diary containing three entries totaled 490 kcal on the web, Windows, and Android. In a two-account QA check, each Google account could log catalog foods and read back only its own entries. [Validation handoff](../openspec/changes/DIETDIARY-APPLY-HANDOFF.md)
- The test suite checks nutrition math, data ownership, retry behavior, and snapshots. The separate AI audit includes 13 known failures. Live camera accuracy, the owner-only catalog in the installed Windows UI, and end-to-end update delivery remain open. [AI audit](ai-edge-case-audit.md) · [Windows validation](windows-personal.md)
