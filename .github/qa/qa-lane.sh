#!/usr/bin/env bash
set -euo pipefail
: "${PLATFORM:?}" "${FLOW:?}" "${APP_ID:?}"
QA=.github/qa
OUT=agent-output/evidence
mkdir -p "$OUT" agent-output
# shellcheck source=lib.sh
source "$QA/lib.sh"

FLOW_FILE="$QA/flows/$FLOW.$PLATFORM.md"
[ -f "$FLOW_FILE" ] || FLOW_FILE="$QA/flows/$FLOW.md"
[ -f "$FLOW_FILE" ] || { echo "No flow file for $FLOW" >&2; exit 1; }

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
  adb shell "screenrecord --time-limit 180 /sdcard/rec.mp4" & REC=$!    # Android caps at 3 min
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

# 5. prompt = lane prompt + flow + device + optional facts
{
  cat "$QA/lane-prompt.md"
  printf '\n## Flow\n\n'; cat "$FLOW_FILE"
  printf '\n\n'; cat agent-output/device.md
  if [ -f "$QA/app-facts.md" ]; then printf '\n## App facts\n\n'; cat "$QA/app-facts.md"; fi
} > agent-output/prompt.md

# 6. run the agent (without the GitHub token)
env -u GITHUB_TOKEN timeout 15m bash "$QA/run-agent.sh" agent-output/prompt.md \
  > agent-output/agent.log 2>&1 || true

# 7. stop recording / logcat
if [ "$PLATFORM" = ios ]; then
  kill -INT "$REC" 2>/dev/null || true; wait "$REC" 2>/dev/null || true
else
  adb shell pkill -INT screenrecord || true; sleep 2
  adb pull /sdcard/rec.mp4 "$OUT/recording.mp4" || true
fi
qa_stop_logcat

# 8. verdict (the lane fails unless PASS)
[ -s "$OUT/verdict.md" ] || echo 'FAIL: The agent did not write a verdict.' > "$OUT/verdict.md"
head -n1 "$OUT/verdict.md"
case "$(head -n1 "$OUT/verdict.md")" in PASS:*) exit 0 ;; *) exit 1 ;; esac
