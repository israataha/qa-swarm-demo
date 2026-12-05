#!/usr/bin/env bash
# Shared helpers for qa-check-pr.sh and qa-lane.sh.
# Expects: PLATFORM, APP_ID, OUT (evidence dir). Writes under agent-output/.

qa_start_logcat() {
  [ "$PLATFORM" = android ] || return 0
  adb logcat -c >/dev/null 2>&1 || true
  adb logcat -v threadtime >"$OUT/logcat.txt" 2>&1 &
  QA_LOGCAT_PID=$!
}

qa_stop_logcat() {
  [ "$PLATFORM" = android ] || return 0
  if [ -n "${QA_LOGCAT_PID:-}" ]; then
    kill "$QA_LOGCAT_PID" 2>/dev/null || true
    wait "$QA_LOGCAT_PID" 2>/dev/null || true
    unset QA_LOGCAT_PID
  fi
  adb logcat -d -v threadtime \
    'AndroidRuntime:E' 'FATAL:E' 'ReactNative:E' 'ReactNativeJS:E' '*:F' \
    >"$OUT/logcat-errors.txt" 2>/dev/null || true
}

# Start screen recording only after the app is open so warm/boot dead time
# is not in the artifact (iOS recordings were ~10m mostly waiting).
qa_start_recording() {
  if [ "$PLATFORM" = ios ]; then
    xcrun simctl io booted recordVideo --codec h264 --force "$OUT/recording.mp4" &
    QA_REC_PID=$!
  else
    adb shell "screenrecord --time-limit 180 /sdcard/rec.mp4" &
    QA_REC_PID=$!
  fi
}

qa_stop_recording() {
  if [ "$PLATFORM" = ios ]; then
    if [ -n "${QA_REC_PID:-}" ]; then
      kill -INT "$QA_REC_PID" 2>/dev/null || true
      wait "$QA_REC_PID" 2>/dev/null || true
      unset QA_REC_PID
    fi
  else
    adb shell pkill -INT screenrecord || true
    sleep 2
    adb pull /sdcard/rec.mp4 "$OUT/recording.mp4" || true
  fi
}

# Cold macOS runners build the agent-device iOS runner on first doctor/open.
# Prefer Actions cache of ~/.agent-device; this poll covers a cold miss.
qa_warm_ios_runner() {
  [ "$PLATFORM" = ios ] || return 0
  local i
  for i in 1 2 3 4 5 6 7 8; do
    if grep -q 'ios-runner-cache: iOS runner artifact cached' agent-output/doctor.log 2>/dev/null; then
      echo "iOS runner cache ready" >&2
      return 0
    fi
    echo "waiting for iOS runner cache ($i/8)..." >&2
    sleep 15
    agent-device doctor >>agent-output/doctor.log 2>&1 || true
  done
  echo "iOS runner cache still warming; continuing with open retries" >&2
}

# Kick off doctor/runner build in the background (overlap with sim boot).
qa_start_ios_runner_warm() {
  [ "$PLATFORM" = ios ] || return 0
  mkdir -p agent-output
  : >agent-output/doctor.log
  ( agent-device doctor >>agent-output/doctor.log 2>&1 || true ) &
  QA_DOCTOR_PID=$!
  echo "started agent-device doctor warm (pid $QA_DOCTOR_PID)" >&2
}

qa_finish_ios_runner_warm() {
  [ "$PLATFORM" = ios ] || return 0
  if [ -n "${QA_DOCTOR_PID:-}" ]; then
    wait "$QA_DOCTOR_PID" 2>/dev/null || true
    unset QA_DOCTOR_PID
  fi
  qa_warm_ios_runner
  export QA_IOS_PREWARMED=1
}

# Cold macOS runners often time out on the first agent-device open while the
# daemon starts. Retry on iOS; Android usually fails for real (crash).
qa_open_app() {
  mkdir -p agent-output
  : >agent-output/open.log

  if [ "${QA_IOS_PREWARMED:-}" = 1 ]; then
    qa_warm_ios_runner
  else
    agent-device doctor >agent-output/doctor.log 2>&1 || true
    qa_warm_ios_runner
  fi

  local max=1
  [ "$PLATFORM" = ios ] && max=5

  local attempt=1
  local ok=0
  while [ "$attempt" -le "$max" ]; do
    echo "agent-device open attempt $attempt/$max ($PLATFORM)" | tee -a agent-output/open.log >&2
    if agent-device open "$APP_ID" --platform "$PLATFORM" >>agent-output/open.log 2>&1; then
      ok=1
      break
    fi
    echo "open failed (attempt $attempt)" | tee -a agent-output/open.log >&2
    if [ "$attempt" -lt "$max" ]; then
      agent-device doctor >>agent-output/doctor.log 2>&1 || true
      sleep $((attempt * 5))
    fi
    attempt=$((attempt + 1))
  done

  if [ "$ok" -ne 1 ]; then
    echo "agent-device open failed after $max attempt(s); see agent-output/open.log" >&2
    if [ "$PLATFORM" = android ]; then
      sleep 2
      qa_stop_logcat
      echo "FAIL: App did not open on Android. See evidence/logcat.txt and logcat-errors.txt." \
        >"$OUT/verdict.md"
    else
      echo "FAIL: agent-device open timed out on iOS after retries. See agent-output/open.log." \
        >"$OUT/verdict.md"
    fi
    return 1
  fi

  sleep 5

  if [ "$PLATFORM" = android ]; then
    if ! adb shell pidof -s "$APP_ID" >/dev/null 2>&1; then
      echo "App process not running after open; dumping logcat" | tee -a agent-output/open.log >&2
      sleep 1
      qa_stop_logcat
      echo "FAIL: App crashed on launch (process gone). See evidence/logcat.txt and logcat-errors.txt." \
        >"$OUT/verdict.md"
      return 1
    fi
  fi
  return 0
}

# Run the agent with a wall-clock limit. macOS runners do not ship GNU timeout
# (Android/ubuntu does), so fall back to a background + sleep killer.
# Usage: qa_run_agent <minutes> <prompt-file>
qa_run_agent() {
  local minutes=${1:?}
  local prompt=${2:?}
  local secs=$((minutes * 60))
  local logfile=agent-output/agent.log
  local cmd=(env -u GITHUB_TOKEN bash "$QA/run-agent.sh" "$prompt")

  if command -v timeout >/dev/null 2>&1; then
    timeout "$secs" "${cmd[@]}" >"$logfile" 2>&1 || true
    return 0
  fi
  if command -v gtimeout >/dev/null 2>&1; then
    gtimeout "$secs" "${cmd[@]}" >"$logfile" 2>&1 || true
    return 0
  fi

  "${cmd[@]}" >"$logfile" 2>&1 &
  local pid=$!
  (
    sleep "$secs"
    if kill -0 "$pid" 2>/dev/null; then
      echo "agent timed out after ${minutes}m" >>"$logfile"
      kill "$pid" 2>/dev/null || true
      sleep 2
      kill -9 "$pid" 2>/dev/null || true
    fi
  ) &
  local watcher=$!
  wait "$pid" 2>/dev/null || true
  kill "$watcher" 2>/dev/null || true
  wait "$watcher" 2>/dev/null || true
}
