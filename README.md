# agy for Claude Code

A Claude Code plugin that hands work to the Antigravity CLI (`agy`), so bulk or mechanical tasks run on your Google quota instead of Claude usage.

It adds:

- the `agy` skill, which tells Claude when and how to delegate, which model to pick, and to review agy's output before using it;
- the `/agy:agy <task>` command, to delegate on demand;
- `agy-run.mjs`, a runner with a quota guard (refuses to run below 12% by default) and a usage log at `~/.claude/agy-usage.log`.

## Requirements

- Claude Code
- Node.js 20.11 or newer
- The Antigravity CLI, signed in. On Windows it is expected at `%LOCALAPPDATA%\agy\bin\agy.exe`; elsewhere `agy` must be on PATH. Set `AGY_PATH` to use another location.

## Install

```
/plugin marketplace add vrykolakas166/agy-for-claude
/plugin install agy@agy-tools
```

From a local copy instead, pass the folder path to `/plugin marketplace add`.

Restart Claude Code (or run `/reload-plugins`) after installing.

If the old standalone skill exists at `~/.claude/skills/agy`, remove it so the two copies do not both load.

## Use

Ask Claude to "delegate this to agy", or run `/agy:agy <task>`. To check quota yourself:

```
node <plugin folder>/skills/agy/agy-run.mjs --usage
```

## Settings

| Variable | Default | Purpose |
|---|---|---|
| `AGY_PATH` | `%LOCALAPPDATA%\agy\bin\agy.exe` (Windows), `agy` (others) | Where the agy binary is |
| `AGY_USAGE_LOG` | `~/.claude/agy-usage.log` | Where each call's model, time, tokens and quota are logged |
