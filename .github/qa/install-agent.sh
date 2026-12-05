#!/usr/bin/env bash
set -euo pipefail
npm i -g agent-device@0.21.20       # pin; bump on purpose
case "${AGENT:-claude}" in
  claude) npm i -g @anthropic-ai/claude-code ;;
  codex)  npm i -g @openai/codex ;;
  cursor) curl -fsS https://cursor.com/install | bash
          echo "$HOME/.local/bin" >> "$GITHUB_PATH"
          export PATH="$HOME/.local/bin:$PATH" ;;
esac
