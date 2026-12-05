#!/usr/bin/env bash
set -euo pipefail
P=$1
case "${AGENT:-claude}" in
  claude) claude -p --max-turns 80 \
            --allowedTools 'Read,Glob,Grep,Write,Bash(agent-device *)' < "$P" ;;
  codex)  codex exec --dangerously-bypass-approvals-and-sandbox - < "$P" ;;
  cursor) cursor-agent -p --force "$(cat "$P")" ;;
esac
