# DietDiary

A personal food diary with a Vietnamese interface. Save foods to your library, log portions, and track daily calories, protein, carbs, and fat. Each Google account has its own private data.

Built with React, TypeScript, and Vite. Supabase handles authentication, PostgreSQL, private images, and Edge Functions. The same frontend ships on Android through Capacitor and on Windows through Electron.

## Features

- Daily food diary with editable entries and portions in grams, milliliters, or servings. Entries keep a snapshot of the food name and nutrition, even after the library item changes.
- Private food library with manual entry, search, editing, archiving, and optional photos.
- Calorie and macro targets with effective dates. Enter targets directly or calculate TDEE, review the suggestion, and confirm.
- Natural language drafts through Gemini Free. Library matches use your saved nutrition values; new foods currently support preview only.
- Nutrition label scanning through Luna. Capture, select, paste, or drop an image, then review and edit the draft before saving. App-wide limits are 20 attempts per day and 600 per month, including failed processing attempts.
- Vietnamese voice input on Android and supported browsers. Transcripts remain editable and are never automatically submitted or saved. Voice input is not yet available in the Windows app.

## Getting started

Tested with Node.js 22.21.0 and npm 10.9.4. Dependency versions are recorded in `package-lock.json`.

```powershell
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`, then start the development server:

```powershell
npm.cmd run dev
```

Open the URL printed by Vite. The server binds to `127.0.0.1` by default; a phone cannot reach the laptop through its own localhost. On other shells, use `npm` instead of `npm.cmd`.

Open `/?demo=1` for an isolated demo backed by localStorage, without signing in. The main `/` route uses Supabase and reports missing configuration rather than falling back to localStorage. New accounts start with an empty library.

## Backend setup

See the setup guides for [Supabase](docs/supabase-setup.md), [Gemini](docs/gemini-setup.md), and [Luna label scanning](docs/nutrition-label-implementation.md). AI API keys, Google secrets, and service-role keys belong on the backend. Never place them in `VITE_` variables or commit them.

The legacy migration history has not been fully baselined, and filename order is not the correct initialization order. Read the setup guide before creating a backend. Do not run `db push` or `db reset` against the existing project without resolving its migration history.

Data is stored online in Supabase. Use the refresh button to load changes from another device; realtime updates and offline sync are not implemented. Failed saves preserve form input, concurrent edits report conflicts, and private images require an authenticated session.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm.cmd run typecheck` | Check TypeScript types |
| `npm.cmd run lint` | Run ESLint |
| `npm.cmd test` | Run the core suite and AI audit with a combined result |
| `npm.cmd run test:core` | Run the core suite only |
| `npm.cmd run test:ai-audit` | Run the AI audit only |
| `npm.cmd run build` | Build the web app into `dist/` |
| `npm.cmd run preview` | Serve the production build on loopback |
| `npm.cmd run format` | Format source files |
| `npm.cmd run android:apk` | Build a personal APK into `artifacts/android/` |
| `npm.cmd run windows:exe` | Build a Windows x64 installer into `artifacts/windows/` |
| `npm.cmd run test:windows` | Run code and mock tests for Electron security and OAuth |
| `npm.cmd run test:windows:smoke` | Check startup of an existing Windows build with an empty profile |

Validation on **2026-10-28**: **236/236** core tests pass. The AI audit passes **238/251**, with **13 known failures**. The combined result is **474/487**, and `npm.cmd test` exits with code **1**. See the [AI audit](docs/ai-edge-case-audit.md) for details; the audit remains part of the full test command.

Android builds require Java 21 and SDK 36; see the [Android guide](docs/android-personal.md). Keep the signing keystore separately so updates can replace an installed APK. Windows requirements are covered in the [Windows guide](docs/windows-personal.md). Installers include the frontend and do not require Vite, but authentication, data access, and AI still need a network connection. Automatic updates and store distribution are not implemented.

## Project structure

```text
src/
  components/          Forms, drafts, and UI components
  domain/              Nutrition, dates, targets, and validation
  data/                Online repositories, images, and demo storage
  platform/            OAuth, speech, and Android/Windows bridges
supabase/
  functions/           AI endpoints and shared backend logic
  migrations/          Schema, RLS, and RPC functions
android/               Capacitor project and SpeechRecognizer integration
desktop/               Electron main/preload, protocol, and security
scripts/
  label-evaluation/    Label benchmarks, local OCR, reports, and answer keys
  dev/                 Vite-only debugging tools
  ...                  Android/Windows builds and the test runner
tests/                 Node test runner and PostgreSQL WASM (PGlite)
docs/                  Setup, decisions, validation, and reports
design-system/         Interface guidelines
```

`src/Root.tsx` handles authentication and initial data loading. `src/App.tsx` connects screens to diary and library operations. `src/ui.css` loads after `src/styles.css` and defines the interface tokens.

[Documentation index](docs/README.md) · [Product brief](brief.md) · [Working guidelines](AGENTS.md) · [Script guide](scripts/README.md)

## Current limitations

Most authentication, AI, and database tests use mocks or PGlite. They do not replace checks against live services or real devices. Confirmed live checks include adding foods and diary entries, one successful speech transcription on an iQOO Neo 10, and three Luna scans processed by the backend. Full CRUD across two accounts/devices, scan accuracy, camera/UI behavior, and saving a scanned food still need broader validation.

During Vite development, AI debug output is written to `artifacts/ai-debug.jsonl` on the development machine. This logging is disabled in production builds and preview mode. Logs, private images, account data, `.env.local`, signing keys, dependencies, SDKs, and installers are excluded from Git. Local files in `artifacts/` stay on the development machine.

Label evaluation tools live separately in [scripts/label-evaluation](scripts/label-evaluation/README.md). Every new paid API benchmark needs an explicitly approved batch budget; the label scanner's operating cost limit does not authorize benchmark spending.
