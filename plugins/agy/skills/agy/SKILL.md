---
name: agy
description: Delegate work to the Antigravity CLI (agy) so it runs on the user's Google quota instead of Claude usage. Use when the user says "giao cho agy", "dùng agy", "/agy", asks to offload or delegate work, or when a task is bulk and mechanical (translation, rewriting many items, summarising many files, boilerplate, first-draft code, second opinion).
---

# Delegate to agy

agy is the Antigravity CLI: `%LOCALAPPDATA%\agy\bin\agy.exe` on Windows, `agy` on PATH elsewhere (override with `AGY_PATH`). The runner needs Node 20.11 or newer. Always call agy through the runner in this skill's folder:

```
node "<this skill's base directory>/agy-run.mjs" [options] "prompt"      # or --file prompt.md, or stdin
node "<this skill's base directory>/agy-run.mjs" --usage                 # quota left
```

Main options: `--model ID`, `--mode plan|accept-edits|auto` (default `plan`), `--effort LEVEL`, `--cwd DIR`, `--add-dir DIR`, `--file PATH`, `--out PATH`, `--extract json`, `--schema S`, `--min-quota N` (default 12), `--timeout MIN` (default 15).
Exit codes: 0 ok, 1 agy or parse failure, 2 bad arguments, 3 quota below the floor.
Every call appends one line to `~/.claude/agy-usage.log` (override with `AGY_USAGE_LOG`) (model, seconds, tokens, quota before) and echoes it on stderr: report tokens and quota to the user from there.

## Choosing a model

Run `agy models` for the current list. Defaults:

| Work | Model |
|---|---|
| Basic: translation, reformatting, summaries, simple edits | `gemini-4-neon-medium` (default) |
| Harder reasoning or code where quality matters | `gemini-4-carbon-high` |
| Must match Claude-quality wording or judgement | `claude-sonnet-5-5-medium` |

Quota groups are separate: "Gemini Models" and "Claude and GPT models", each with a five-hour and a weekly limit. Measured costs (2026-12): a neon-medium call on ~20 exam questions cost about 3% of the Gemini five-hour quota and 1% weekly; the same work on Sonnet cost about 6.5% five-hour and 3.5% weekly of the Claude group. Every call carries about 12k input tokens of agy's own overhead, so batch work into fewer, larger calls.

## How to delegate

1. Keep agy read-only (`--mode plan`). Tell it which files to read, and to print the result only. Claude writes the files itself, so it can check them before anything lands in the project.
2. Write a self-contained prompt: agy has no access to this conversation. Name the files to read, the exact output format, constraints, and words or patterns to avoid. Put long prompts in a scratchpad file and pass `--file`.
3. For structured output use `--extract json` (or `--schema`) and `--out`, then validate the result with a script or by reading it before using it.
4. Check the work: run the project's checks, and read a sample yourself. agy output is a draft, never applied unread.
5. For many items, write a small project script that loops over batches, calls the runner, skips finished batches, and stops on exit code 3, so a run can resume after the quota resets. Two parallel streams are fine; more burns quota fast.
6. Use `--mode accept-edits` or `auto` only when the user asks agy to edit files directly, and review the diff afterwards.

Before a large job, run `--usage`, estimate the cost from the figures above, and tell the user whether the quota covers it. When the quota is low, say when it resets (`agy usage` shows the reset time in UTC; Vietnam is UTC+7).
