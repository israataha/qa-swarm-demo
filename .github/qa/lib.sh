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

# Cold macOS runners often time out on the first agent-device open while the
# daemon starts. Retry on iOS; Android usually fails for real (crash) — still
# try once more, then leave logcat for diagnosis.
qa_open_app() {
  mkdir -p agent-output
  : >agent-output/open.log
  agent-device doctor >agent-output/doctor.log 2>&1 || true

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
