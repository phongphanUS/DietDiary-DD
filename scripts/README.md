# Scripts

Run commands from the repository root. Existing npm command names are unchanged.

Run `node scripts/check-build-connectivity.mjs` to check DNS for build dependencies and local TCP loopback access in the current terminal. It prints only diagnostic outcomes, changes no system settings, and returns a failure code if either check fails. See [the investigation](../docs/build-diagnosis-2026-11-12.md).

On the development PC, double-click `Build-DietDiary.cmd` at the repository root to build both installers and prepare signed release files. It uses the same build scripts in a normal user terminal, keeps the window open to show failures, and never publishes. This is useful when an agent sandbox cannot access GitHub or connect to a Gradle daemon. It still requires working network/build tools and the existing local release signing key.

| Area | Files | Main command |
| --- | --- | --- |
| Tests | `run-tests.mjs` | `npm.cmd test` |
| Development | `dev/ai-debug-server.ts` | `npm.cmd run dev` |
| Catalog browser QA | [Manual fixture](../tests/manual/README.md) | `npm.cmd run dev` |
| Android | `build-android.ps1` | `npm.cmd run android:apk` |
| Windows | `build-windows.ps1`, `prepare-windows.mjs`, `verify-windows.mjs` | `npm.cmd run windows:exe` |
| Windows launch/smoke | `run-windows.mjs`, `smoke-windows.cjs` | `npm.cmd run windows:run`, `npm.cmd run test:windows:smoke` |
| Windows icon | `create-windows-icon.ps1` | `powershell -NoProfile -File scripts/create-windows-icon.ps1` |
| Release signing | `prepare-updates.mjs` | `npm.cmd run updates:keygen`, `npm.cmd run updates:prepare` |
| Explicit release publishing | `publish-updates.mjs` | `npm.cmd run updates:publish` (operator secret, approved destination required) |
| Label evaluation | [label-evaluation/](label-evaluation/README.md) | See the separate guide |

Build scripts write output and caches to `artifacts/`. They do not change live account credentials or user data. The Windows smoke test uses an empty profile. The full test command continues to fail while the AI audit has unresolved cases.

See the [Android guide](../docs/android-personal.md), [Windows guide](../docs/windows-personal.md), and [main README](../README.md) for environment and setup requirements.
