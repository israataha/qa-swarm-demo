# Habit Tracker (QA swarm demo)

A small Expo app used to try the QA swarm GitHub workflow in `.github/workflows/qa-swarm.yml`. Agents drive the app on iOS and Android simulators, one lane per flow in `.github/qa/flows/`.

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

## Run the QA swarm

1. Push this repo to GitHub.
2. Add the repo secret `OPENROUTER_API_KEY` (Claude Code is routed through OpenRouter). For Codex/Cursor instead, change `AGENT` and add `CODEX_API_KEY` / `CURSOR_API_KEY`.
3. Run:

   ```sh
   gh workflow run qa-swarm.yml
   gh workflow run qa-swarm.yml -f pr_number=123
   ```

Each file in `.github/qa/flows/` becomes one lane per platform. Add a flow by adding a Markdown file.

## Bugs to plant

To check that a lane really catches problems, break one thing at a time and re-run:

- `src/lib/streak.ts`: make `currentStreak` return `0`. The `complete-habit` and `habit-detail` lanes should fail.
- `src/app/habit-form.tsx`: skip the empty-name check in `save`. `add-habit-validation` should fail.
- `src/app/habit/[id].tsx`: delete the wrong id. `edit-delete-habit` should fail.
- `src/app/(tabs)/settings.tsx`: skip `applyThemePreference`. `theme-toggle` should fail.
