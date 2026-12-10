# DietDiary

DietDiary is a personal nutrition diary for Windows, Android, and the web. It has a Vietnamese interface and tracks daily calories, protein, carbohydrates, and fat. A shared React and TypeScript frontend runs in Electron on Windows and Capacitor on Android.

[Engineering case study](docs/engineering-case-study.md) · [Documentation](docs/README.md) · [Windows setup](docs/windows-personal.md)

![DietDiary diary with sample meals and daily nutrition targets](docs/media/dietdiary-demo.jpg)

## Try the demo

With Node.js 24 and npm installed, run:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the Vite URL with `/?demo=1` appended. The demo uses sample data, saves changes in the current browser, and needs no account or API keys. Try the diary, direct entry, food library, shared nutrition search, and targets. On other shells use `npm` in place of `npm.cmd`.

## Windows features

| Feature | What you can do |
| --- | --- |
| Diary and portions | Log a food from your library, enter calories and macros directly, or use a catalog result. Edit quantities in grams, milliliters, or saved servings. Entries retain the original name and nutrition as a snapshot. |
| Private library | Save, search, edit, and archive foods. Include an optional photo and define multiple serving sizes for a food. |
| Nutrition lookup | Search the shared USDA catalog, browse paginated results, and log a food or copy it to your library. The production catalog has 1,005 published USDA records. A separate private catalog is available to the authorized owner account. |
| Nutrition targets | Enter calories and macros manually or use the TDEE calculator. Review the suggestions and set an effective date. |
| AI-assisted entry | Turn Vietnamese text into an editable draft through Gemini. Confirm library matches before logging them. New-food estimates support preview. |
| Nutrition labels | Select, paste, or drop a label image and edit the extracted values before saving. The hosted scanner counts failed attempts toward its limits of 20 per day and 600 per month. |
| Online accounts | Sign in with Google in the system browser. Windows, Android, and web share the same account data. Refresh to pick up changes from another device. |

The installed Windows version checked on December 10, 2026 was **0.1.10**. Windows microphone input is unavailable. Android and supported browsers offer Vietnamese voice input. The signed updater is implemented, with release hosting and end-to-end update delivery still pending.

## Code map

| Path | Responsibility |
| --- | --- |
| [`src/domain/`](src/domain) | Nutrition calculations, serving conversion, targets, date handling, and validation |
| [`src/components/`](src/components) | Diary forms, food editor, AI drafts, and catalog UI |
| [`src/data/`](src/data) | Supabase repositories, private photos, and isolated demo storage |
| [`desktop/`](desktop) · [`android/`](android) | Native packaging, Google sign-in bridges, and platform integrations |
| [`supabase/`](supabase) | PostgreSQL migrations and server-side AI handlers |
| [`tests/`](tests) · [`scripts/`](scripts) | Automated tests, manual QA fixtures, and build tooling |

## Build and validation

| Command | Purpose |
| --- | --- |
| `npm.cmd run build` | Type-check and build the production web assets |
| `npm.cmd run lint` | Run ESLint |
| `npm.cmd run test:core` | Run the application, domain, and database tests |
| `npm.cmd test` | Run the core tests and AI edge-case audit |
| `npm.cmd run windows:exe` | Build and verify the Windows x64 NSIS installer |
| `npm.cmd run test:windows:smoke` | Run a startup and demo smoke test in an isolated Electron profile |
| `npm.cmd run android:apk` | Build the Android APK |

On December 10, 2026, the build and lint passed. A clean checkout passed **252/252 core tests** and **234/247 AI audit cases**. The full test command returns exit code 1 for the 13 known audit failures. The audit can also replay optional, local-only debug traces. See the [AI audit report](docs/ai-edge-case-audit.md) and [build script guide](scripts/README.md).

## Online setup

Copy [`.env.example`](.env.example) to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The default route uses the configured Supabase project. Google and AI provider secrets belong in server-side configuration.

Follow the [Supabase setup guide](docs/supabase-setup.md) for Google sign-in and the legacy migration order. See the [Windows build guide](docs/windows-personal.md) and [Android build guide](docs/android-personal.md) for packaging prerequisites. On the web, the [manual QA guide](tests/manual/README.md) documents how to exercise the catalog with sample data.
