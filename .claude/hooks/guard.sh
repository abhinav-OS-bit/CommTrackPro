#!/usr/bin/env bash
# PreToolUse(Bash) backstop for the unattended runner. Exit 2 blocks the call.
CMD=$(jq -r '.tool_input.command // ""')
block() { echo "BLOCKED by guard.sh: $1" >&2; exit 2; }

echo "$CMD" | grep -Eiq '(^|[^a-z])git( +-[^ ]+( [^ -][^ ]*)?)* +push' && block "git push needs user approval"
echo "$CMD" | grep -Eiq 'playwright|test:e2e|wipe_db' && block "e2e / wipe_db truncate the database"
echo "$CMD" | grep -Eiq 'prisma +(migrate|db +push)' && block "no migrations or db push"
echo "$CMD" | grep -Eiq 'rm +(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)|git +reset +--hard' && block "destructive command"
echo "$CMD" | grep -Eiq '(drop|truncate) +(table|database|schema)?' && echo "$CMD" | grep -Eiq '\b(drop|truncate)\b +(table|database|schema|[a-z_"]+)' && block "DROP/TRUNCATE"
echo "$CMD" | grep -Eq '\.env|storageState' && echo "$CMD" | grep -Eq '(cat|less|head|tail|sed|awk|grep|cp|source|printenv|env)\b' && block "secrets are off limits"

if echo "$CMD" | grep -Eq 'git +(-C +[^ ]+ +)?(commit|merge|rebase|cherry-pick)'; then
  BR=$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --abbrev-ref HEAD 2>/dev/null)
  [ "$BR" = "claude" ] || block "commits only on branch 'claude' (current: $BR)"
fi
exit 0
