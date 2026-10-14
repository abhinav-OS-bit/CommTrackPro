# Daily runner (09:00-17:00)

Runs Claude Code in tmux with Remote Control; `/cycle` (see `.claude/commands/cycle.md`) works through the backlog on branch `claude`. Control and notifications come through the Claude mobile app.

## One-time setup
1. `curl -fsSL https://claude.ai/install.sh | bash`, then run `claude` and log in with your claude.ai account (not an API key). `brew install tmux`.
2. In `~/Desktop/CommTrackPro`, run `claude --remote-control` once by hand: accept the folder-trust and Remote Control prompts, and in `/config` turn on both push toggles. Check the phone shows "Mobile registered".
3. `mkdir -p ~/Library/Logs/ctp-runner && cp ops/runner/*.plist ~/Library/LaunchAgents/ && launchctl load ~/Library/LaunchAgents/com.commtrackpro.runner.start.plist ~/Library/LaunchAgents/com.commtrackpro.runner.stop.plist`
4. Optional wake-up: `sudo pmset repeat wakeorpoweron MTWRFSU 08:55:00`

## Use
- Test: `ops/runner/start.sh`; attach with `tmux attach -t ctp-runner`; end with `ops/runner/stop.sh`.
- The Mac must be on, awake and logged in. Hard limits live in `.claude/hooks/guard.sh`.
- The guard hook scans the whole Bash command text, so a command that merely mentions a blocked word (for example in a heredoc) is blocked too. Use the Write tool for such files.
