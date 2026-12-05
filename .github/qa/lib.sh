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
  # Always keep a truncated crash-focused dump next to the full log.
  adb logcat -d -v threadtime \
    'AndroidRuntime:E' 'FATAL:E' 'ReactNative:E' 'ReactNativeJS:E' '*:F' \
    >"$OUT/logcat-errors.txt" 2>/dev/null || true
}

# Cold macOS runners build the agent-device iOS runner on first doctor/open.
# Wait for the cache before open so attempt 1 is less likely to daemon-timeout.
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

# Cold macOS runners often time out on the first agent-device open while the
# daemon starts. Retry on iOS; Android usually fails for real (crash) — still
# try once more, then leave logcat for diagnosis.
qa_open_app() {
  mkdir -p agent-output
  : >agent-output/open.log
  agent-device doctor >agent-output/doctor.log 2>&1 || true
  qa_warm_ios_runner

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
