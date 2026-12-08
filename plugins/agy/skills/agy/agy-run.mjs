#!/usr/bin/env node
// Run one prompt through the Antigravity CLI (agy) in print mode, with a quota guard and a usage log.
//   node agy-run.mjs [options] [prompt text...]
// Options:
//   --model ID         default gemini-4-neon-medium
//   --mode MODE        plan (read-only, default) | accept-edits | auto
//   --effort LEVEL     low | medium | high | xhigh | max
//   --file PATH        read the prompt from a file (repeatable; joined with blank lines)
//   --cwd DIR          workspace agy runs in (default: current directory)
//   --add-dir DIR      extra workspace directory (repeatable)
//   --out PATH         write the response to this file instead of stdout
//   --extract json     print only the first JSON array/object found in the response
//   --schema S         JSON schema (inline or file path) agy must follow
//   --min-quota N      refuse to run when the model's quota is below N% (default 12)
//   --timeout MIN      kill agy after N minutes (default 15)
//   --usage            print `agy usage` and exit
// With no prompt text and no --file, the prompt is read from stdin.
// Exit codes: 0 ok, 1 agy/parse failure, 2 usage error, 3 quota too low.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

// agy lives in %LOCALAPPDATA%gyin on Windows; elsewhere expect it on PATH. AGY_PATH overrides both.
const agy = process.env.AGY_PATH ?? (process.platform === "win32"
  ? resolve(process.env.LOCALAPPDATA ?? resolve(homedir(), "AppData", "Local"), "agy/bin/agy.exe")
  : "agy");
// Keep the log outside the plugin folder, which is replaced on every plugin update.
const logPath = process.env.AGY_USAGE_LOG ?? resolve(homedir(), ".claude", "agy-usage.log");
const opt = { model: "gemini-4-neon-medium", mode: "plan", files: [], addDirs: [], minQuota: 12, timeout: 15 };
const words = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => { if (i + 1 >= argv.length) fail(2, `missing value for ${a}`); return argv[++i]; };
  if (a === "--model") opt.model = next();
  else if (a === "--mode") opt.mode = next();
  else if (a === "--effort") opt.effort = next();
  else if (a === "--file") opt.files.push(next());
  else if (a === "--cwd") opt.cwd = next();
  else if (a === "--add-dir") opt.addDirs.push(next());
  else if (a === "--out") opt.out = next();
  else if (a === "--extract") opt.extract = next();
  else if (a === "--schema") opt.schema = next();
  else if (a === "--min-quota") opt.minQuota = Number(next());
  else if (a === "--timeout") opt.timeout = Number(next());
  else if (a === "--usage") opt.usageOnly = true;
  else words.push(a);
}

function fail(code, message) { console.error(`agy-run: ${message}`); process.exit(code); }
if (agy.includes("/") || agy.includes("\\")) { if (!existsSync(agy)) fail(2, `agy not found at ${agy} (set AGY_PATH)`); }

function usageText() { return String(spawnSync(agy, ["usage"], { encoding: "utf8", timeout: 60_000 }).stdout ?? ""); }
if (opt.usageOnly) { process.stdout.write(usageText()); process.exit(0); }

// Claude and GPT models have their own quota group in agy.
const group = /^(claude|gpt)/i.test(opt.model) ? "Claude and GPT models" : "Gemini Models";
const quota = usageText().split(/\r?\n/).filter((l) => l.startsWith(group + "\t"))
  .map((l) => Number(l.match(/\t(\d+)%/)?.[1])).filter(Number.isFinite);
const left = quota.length ? Math.min(...quota) : null;
if (left !== null && left < opt.minQuota) fail(3, `${group} quota at ${left}% (< ${opt.minQuota}%), not running`);

let prompt = [...opt.files.map((f) => readFileSync(f, "utf8")), words.join(" ")].filter((s) => s.trim()).join("\n\n");
if (!prompt.trim()) prompt = readFileSync(0, "utf8");
if (!prompt.trim()) fail(2, "empty prompt");

const args = ["-p", prompt, "--output-format", "json", "--model", opt.model, "--mode", opt.mode];
if (opt.effort) args.push("--effort", opt.effort);
if (opt.schema) args.push("--json-schema", opt.schema);
for (const d of opt.addDirs) args.push("--add-dir", d);

const started = Date.now();
const run = spawnSync(agy, args, { cwd: opt.cwd ?? process.cwd(), encoding: "utf8", maxBuffer: 128 * 1024 * 1024, timeout: opt.timeout * 60_000 });
let envelope;
try { envelope = JSON.parse(run.stdout); }
catch { fail(1, `agy did not return JSON (status ${run.status}${run.signal ? ", " + run.signal : ""})\n${String(run.stderr || run.stdout || "").slice(0, 800)}`); }

let text = String(envelope.response ?? "").trim();
if (opt.extract === "json") {
  const body = text.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  const starts = [body.indexOf("["), body.indexOf("{")].filter((x) => x >= 0);
  const s = Math.min(...starts), e = Math.max(body.lastIndexOf("]"), body.lastIndexOf("}"));
  try { text = JSON.stringify(JSON.parse(body.slice(s, e + 1)), null, 1); }
  catch (error) { fail(1, `no valid JSON in response: ${error.message}\n${body.slice(0, 500)}`); }
}

const u = envelope.usage ?? {};
const line = `${new Date().toISOString()} cwd=${opt.cwd ?? process.cwd()} model=${opt.model} mode=${opt.mode} seconds=${Math.round((Date.now() - started) / 1000)} input=${u.input_tokens ?? "?"} output=${u.output_tokens ?? "?"} thinking=${u.thinking_tokens ?? "?"} total=${u.total_tokens ?? "?"} quota_before=${left ?? "?"}%`;
appendFileSync(logPath, line + "\n");
console.error(`agy-run: ${line}`);
if (opt.out) writeFileSync(opt.out, text + "\n"); else process.stdout.write(text + "\n");
