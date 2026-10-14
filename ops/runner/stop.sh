#!/usr/bin/env bash
# Ends the day at 17:00: ask the session to wrap up, then close it.
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
SESSION=ctp-runner
tmux has-session -t "$SESSION" 2>/dev/null || exit 0
tmux send-keys -t "$SESSION" Escape
tmux send-keys -t "$SESSION" "Stop the loop. Finish or park the current item, append today's summary to docs/ai/RUN_LOG.md, then PushNotification a 3-line day summary (shipped / blocked / needs your decision)." Enter
sleep 600
tmux kill-session -t "$SESSION"
pkill -x caffeinate || true
