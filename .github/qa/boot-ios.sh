#!/usr/bin/env bash
# Unpack the iOS .app, boot a simulator, and overlap agent-device's Apple
# runner warm with sim boot (the warm is often ~4m on a cold macOS runner).
set -euo pipefail
: "${APP_ID:?}"
QA=.github/qa
# shellcheck source=lib.sh
PLATFORM=ios
# OUT unused here but lib expects it for some helpers; set a dummy.
OUT=agent-output/evidence
mkdir -p "$OUT" agent-output build-in
source "$QA/lib.sh"

tar -xzf build-in/app.tgz -C build-in

# Start Apple runner build immediately so it overlaps with Data Migration boot.
qa_start_ios_runner_warm

xcrun simctl list devices available
UDID=$(xcrun simctl list devices available -j | jq -r '
  .devices | to_entries | map(select(.key|test("iOS"))) | sort_by(.key) | last
  | .value | map(select(.name|startswith("iPhone"))) | first | .udid')
echo "Booting simulator $UDID"
xcrun simctl boot "$UDID"
xcrun simctl bootstatus "$UDID" -b

qa_finish_ios_runner_warm

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "QA_IOS_PREWARMED=1" >> "$GITHUB_ENV"
fi
echo "Simulator booted; agent-device iOS runner warm finished (or timed out)."
