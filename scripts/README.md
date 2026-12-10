# Scripts

Run commands from the repository root. Existing npm command names are unchanged.

| Area | Files | Main command |
| --- | --- | --- |
| Tests | `run-tests.mjs` | `npm.cmd test` |
| Development | `dev/ai-debug-server.ts` | `npm.cmd run dev` |
| Android | `build-android.ps1` | `npm.cmd run android:apk` |
| Windows | `build-windows.ps1`, `prepare-windows.mjs`, `verify-windows.mjs` | `npm.cmd run windows:exe` |
| Windows launch/smoke | `run-windows.mjs`, `smoke-windows.cjs` | `npm.cmd run windows:run`, `npm.cmd run test:windows:smoke` |
| Windows icon | `create-windows-icon.ps1` | `powershell -NoProfile -File scripts/create-windows-icon.ps1` |
| Label evaluation | [label-evaluation/](label-evaluation/README.md) | See the separate guide |

Build scripts write output and caches to `artifacts/`. They do not change live account credentials or user data. The Windows smoke test uses an empty profile. The full test command continues to fail while the AI audit has unresolved cases.

See the [Android guide](../docs/android-personal.md), [Windows guide](../docs/windows-personal.md), and [main README](../README.md) for environment and setup requirements.
