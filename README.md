# Habit Tracker (agentic CI / QA swarm demo)

A small Expo app used to try GitHub-hosted agentic workflows (no EAS): PR Agentic CI and an optional QA swarm. Agents drive the app on iOS and Android simulators via `agent-device`.

- Expo SDK 58, Expo Router with native tabs, `expo-sqlite` for local storage.
- No backend and no sign-in. A fresh install has three seeded habits, so every lane starts from the same state.
- Bundle ID and Android package: `com.example.qaswarmdemo`.

## Screens

| Screen | Route |
|---|---|
| Today (check habits off, progress) | `src/app/(tabs)/index.tsx` |
| Habits (list) | `src/app/(tabs)/habits.tsx` |
| Stats | `src/app/(tabs)/stats.tsx` |
| Settings (theme, reset) | `src/app/(tabs)/settings.tsx` |
| Habit detail (streaks, 30-day grid, delete) | `src/app/habit/[id].tsx` |
| Add / edit habit (modal, validation) | `src/app/habit-form.tsx` |
| About | `src/app/about.tsx` |

## Develop

```sh
npm install
npx expo run:ios      # or run:android; needs Xcode / Android Studio
npx tsc --noEmit
```

`expo-sqlite` and the native tabs need a development build, so Expo Go is not enough.

## GitHub setup

1. Push this repo to GitHub.
2. Add the repo secret `OPENROUTER_API_KEY` (Claude Code via OpenRouter). For Codex/Cursor, change `AGENT` and add `CODEX_API_KEY` / `CURSOR_API_KEY`.

## Agentic CI (PRs)

`.github/workflows/agentic-ci.yml` runs on non-draft PRs to `main`. It builds Release simulator binaries, runs **one** agent per platform, and comments on the PR with the verdict.

The agent reads the PR title/body (and can read the repo), picks 2–4 behaviors to test, and writes `agent-output/evidence/verdict.md`. Prompt: `.github/qa/check-pr.md`.

Describe user-visible changes clearly in the PR — that is what gets tested.

## QA swarm (optional)

Manual regression pack: `.github/workflows/qa-swarm.yml`.

```sh
gh workflow run qa-swarm.yml
gh workflow run qa-swarm.yml -f pr_number=123
```

Each file in `.github/qa/flows/` becomes one lane per platform.

## Bugs to plant

To check that a lane really catches problems, break one thing at a time and re-run:

- `src/lib/streak.ts`: make `currentStreak` return `0`. The `complete-habit` and `habit-detail` lanes should fail.
- `src/app/habit-form.tsx`: skip the empty-name check in `save`. `add-habit-validation` should fail.
- `src/app/habit/[id].tsx`: delete the wrong id. `edit-delete-habit` should fail.
- `src/app/(tabs)/settings.tsx`: skip `applyThemePreference`. `theme-toggle` should fail.
