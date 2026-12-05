#!/usr/bin/env bash
# Single-lane Agentic CI: install app, drive device with agent-device, judge the PR.
set -euo pipefail
: "${PLATFORM:?}" "${APP_ID:?}"
: "${PR_TITLE:=(no title)}"
: "${PR_BODY:=The pull request has no description.}"

QA=.github/qa
OUT=agent-output/evidence
mkdir -p "$OUT" agent-output
# shellcheck source=lib.sh
source "$QA/lib.sh"

# 1. install the Release build
if [ "$PLATFORM" = android ]; then
  adb install -r build-in/app-release.apk
else
  xcrun simctl install booted build-in/*.app
fi

# 2. record the screen (+ Android logcat for crash diagnosis)
if [ "$PLATFORM" = ios ]; then
  xcrun simctl io booted recordVideo --codec h264 --force "$OUT/recording.mp4" & REC=$!
else
  adb shell "screenrecord --time-limit 180 /sdcard/rec.mp4" & REC=$!
fi
qa_start_logcat

# 3. launch (iOS: warm/retry agent-device open on cold runners)
if ! qa_open_app; then
  if [ "$PLATFORM" = ios ]; then
    kill -INT "${REC:-}" 2>/dev/null || true; wait "${REC:-}" 2>/dev/null || true
  else
    adb shell pkill -INT screenrecord || true; sleep 2
    adb pull /sdcard/rec.mp4 "$OUT/recording.mp4" || true
  fi
  head -n1 "$OUT/verdict.md"
  exit 1
fi

# 4. device doc for the agent
cat > agent-output/device.md << EOF
## Device

- Platform: $PLATFORM
- App ID: $APP_ID

Control the device only with this shell command:

    agent-device <command>

Run each command alone. Do not join commands with ;, &&, or |. The folder agent-output/evidence already exists. Write files, such as the verdict, with your file tools, not with shell commands.

Use these agent-device commands:

- snapshot -i lists the elements on the screen, with references such as @e2. The references change on each screen, so run snapshot -i again after each action.
- snapshot without -i also lists the plain text on the screen.
- press @e2 taps an element.
- fill @e4 "text" types text into a field.
- keyboard enter presses the Enter key.
- scroll down scrolls the screen.
- screenshot agent-output/evidence/<number>-<name>.png saves a screenshot.
- open $APP_ID --platform $PLATFORM opens the app again.
EOF

# 5. prompt = check-pr + PR + device + optional facts
{
  cat "$QA/check-pr.md"
  printf '\n## Pull request\n\n%s\n\n%s\n\n' "$PR_TITLE" "$PR_BODY"
  cat agent-output/device.md
  if [ -f "$QA/app-facts.md" ]; then printf '\n## App facts\n\n'; cat "$QA/app-facts.md"; fi
} > agent-output/prompt.md

# 6. run the agent (without the GitHub token); allow reading the repo
# Portable timeout: macOS runners lack GNU `timeout` (that is why iOS previously
# wrote agent.log = "timeout: No such file or directory" and never tested).
qa_run_agent 20 agent-output/prompt.md

# 7. stop recording / logcat
if [ "$PLATFORM" = ios ]; then
  kill -INT "$REC" 2>/dev/null || true; wait "$REC" 2>/dev/null || true
else
  adb shell pkill -INT screenrecord || true; sleep 2
  adb pull /sdcard/rec.mp4 "$OUT/recording.mp4" || true
fi
qa_stop_logcat

# 8. verdict (job fails unless PASS)
[ -s "$OUT/verdict.md" ] || echo 'FAIL: The agent did not write a verdict.' > "$OUT/verdict.md"
head -n1 "$OUT/verdict.md"
case "$(head -n1 "$OUT/verdict.md")" in PASS:*) exit 0 ;; *) exit 1 ;; esac
