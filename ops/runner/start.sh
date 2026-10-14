#!/usr/bin/env bash
# Starts the daily runner: tmux session running Claude Code with Remote Control. Launched by launchd at 09:00.
set -euo pipefail
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
REPO="${CTP_REPO:-$HOME/Desktop/CommTrackPro}"
SESSION=ctp-runner
LOG="$HOME/Library/Logs/ctp-runner"; mkdir -p "$LOG"

tmux has-session -t "$SESSION" 2>/dev/null && { echo "already running"; exit 0; }
cd "$REPO"
git checkout claude
# keep the Mac awake for 8h (09:00-17:00)
tmux new-session -d -s "$SESSION" -c "$REPO" "caffeinate -i -t 28800 & claude --remote-control 'CommTrackPro runner'"
tmux pipe-pane -t "$SESSION" "cat >> '$LOG/session-$(date +%F).log'"
sleep 20   # let the TUI come up; Remote Control has no startup-prompt argument
tmux send-keys -t "$SESSION" "/loop /cycle" Enter
