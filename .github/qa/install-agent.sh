#!/usr/bin/env bash
# Installs agent-device + the selected coding agent into the npm global prefix.
# Workflows should point npm prefix at ~/.npm-global and cache that directory.
set -euo pipefail

mkdir -p "${NPM_CONFIG_PREFIX:-$HOME/.npm-global}"
npm config set prefix "${NPM_CONFIG_PREFIX:-$HOME/.npm-global}"
export PATH="${NPM_CONFIG_PREFIX:-$HOME/.npm-global}/bin:$PATH"

if ! command -v agent-device >/dev/null 2>&1; then
  npm i -g agent-device@0.21.20       # pin; bump on purpose
else
  echo "agent-device already present: $(agent-device --version 2>/dev/null || true)"
fi

case "${AGENT:-claude}" in
  claude)
    if ! command -v claude >/dev/null 2>&1; then
      npm i -g @anthropic-ai/claude-code
    else
      echo "claude already present"
    fi
    ;;
  codex)
    if ! command -v codex >/dev/null 2>&1; then
      npm i -g @openai/codex
    else
      echo "codex already present"
    fi
    ;;
  cursor)
    if ! command -v cursor-agent >/dev/null 2>&1; then
      curl -fsS https://cursor.com/install | bash
      if [ -n "${GITHUB_PATH:-}" ]; then echo "$HOME/.local/bin" >> "$GITHUB_PATH"; fi
      export PATH="$HOME/.local/bin:$PATH"
    else
      echo "cursor-agent already present"
    fi
    ;;
esac
