# Smartass 🧠 — The Read-Only Cleanup Crew for AI Agents

**Agents accumulate entropy. Someone has to point at it.** Smartass is a read-only cleanup crew: it wakes every N tool calls, reads the tool trace, and recommends MEMORY.md pruning, skill forging, AGENTS.md SOPs, and workspace tidying. It never edits, runs, commits, or acts — it only recommends. The Soldier decides what to apply.

Built for AI engineers running long autonomous sessions where memory fills with stale debug noise, the same shell dance gets repeated forever, and the same error gets made twice. Built for teams who want agent hygiene without a human babysitting every step. Built for anyone who has watched a workspace turn into a junk drawer.

If you work with agent memory management, agent hygiene, skill automation, workflow automation, prompt engineering, or autonomous LLM agents, Smartass is the cleanup crew. It is deliberately read-only, deliberately quiet by default, and deliberately never touches credentials or config.

**Part of the Zoidberg OpenClaw plugin suite:** `master_prompt` + `sergeant` + `smartass` + `compaction_elite` + `tool_call_prompt`.

---


## Why this exists

Agents accumulate entropy. Over a long session:

- `MEMORY.md` fills with stale debug noise, dead ports, one-off chatter.
- The same 5-command shell dance gets repeated forever (should be a skill).
- The same error gets made twice (should be an SOP in `AGENTS.md`).
- Scratch files and temp scripts pile up.
- The developer never notices because they are busy.

Smartass is the cleanup crew. It wakes up every N tool calls, reads what happened, and says "here's what I'd tidy" — then goes back to sleep. It never edits anything. It never commits anything. It only suggests. The Soldier acts.

---

## How it works

1. **Count** — `after_tool_call` hook fires on every tool call. Smartass increments a per-session counter and appends a compact trace entry (tool name, params, ok/fail, truncated output).
2. **Trigger** — every `everyToolCalls` (default 30, min 5) calls, Smartass forks a background review.
3. **Analyze** — the fork reads the trace and produces either `NO_OP` (nothing to do) or a tight 3-bullet list: what / why / where.
4. **Deliver** — the result is steered into the active chat at the next `before_agent_reply` via `steerActiveRun` with a fresh idempotency key.

### Anti-recursion guard

Smartass never counts its own tool calls. Session keys containing "smartass" are skipped. This prevents infinite loops of Smartass reviewing Smartass.

### Read-only contract

Smartass **never**:
- edits, creates, or deletes any file
- runs any command
- commits anything
- makes tool calls

It **only** recommends. Proposals go to `SMARTASS_PROPOSALS.md`, never to `openclaw.json`. It never touches credentials, tokens, or `.env` secrets.

---

## Files

| File | Role |
|------|------|
| `index.ts` | Plugin entry. Hooks, counter, trigger, delivery. |
| `build.py` | **Canonical deploy script.** Writes plugin files to source, syncs to `~/.openclaw/plugins/smartass/`, registers in `openclaw.json` with backup. Run after every edit. |
| `openclaw.plugin.json` | Plugin manifest. |
| `package.json` | Package metadata. |

**Note:** Unlike the other plugins, Smartass has a `build.py` because it owns config registration. The build script syncs source → deployed copy, backs up `openclaw.json`, and writes config entries. Never edit `~/.openclaw/plugins/smartass/` directly — always edit `~/Code/openclaw_plugins/smartass/` and run `build.py`.

---

## Configuration

| Key | Type | Default | Min | Meaning |
|-----|------|---------|-----|---------|
| `everyToolCalls` | integer | 30 | 5 | Trigger Smartass every N tool calls. |
| `model` | string | `omlx/Qwen4-35B-A3B-Uncensored-oQ3e-mtp` | — | Model used for background Smartass sweeps. |
| `autoCommit` | boolean | `true` | — | Automatically git commit workspace changes after Smartass runs. |
| `deliverSummary` | boolean | `false` | — | Send a short message to chat when Smartass makes changes (silent by default). |
| `maxMemoryLines` | integer | 160 | 40 | Target maximum line count for `MEMORY.md` before aggressive pruning. |

All config lives in `openclaw.json` under `plugins.entries.smartass.config`.

---

## Installation

**Use the build script — it is the only supported deploy path.**

```bash
python3 ~/Code/openclaw_plugins/smartass/build.py
```

The build script:
1. Writes `package.json`, `openclaw.plugin.json`, `index.ts` to source.
2. Syncs all three to `~/.openclaw/plugins/smartass/`.
3. Backs up `openclaw.json` with a timestamp.
4. Registers Smartass in `plugins.entries`, `plugins.load.paths`, and `plugins.allow`.
5. Sets hooks (`enabled`, `token`, `allowRequestSessionKey`).

Then reload:

```bash
openclaw plugins reload smartass --wait
```

### Verify deploy

```bash
diff -q ~/Code/openclaw_plugins/smartass/index.ts ~/.openclaw/plugins/smartass/index.ts
diff -q ~/Code/openclaw_plugins/smartass/openclaw.plugin.json ~/.openclaw/plugins/smartass/openclaw.plugin.json
diff -q ~/Code/openclaw_plugins/smartass/package.json ~/.openclaw/plugins/smartass/package.json
```

All three should report "files are identical."

---

## The Smartass Prompt

Smartass uses a built-in prompt (embedded in `index.ts` via `buildSmartassPrompt`). It instructs the model to:

1. Read the trace (tool calls, params, ok/fail, truncated output).
2. Spot: stale MEMORY.md entries, repeated patterns worth a skill, repetitive watchers worth an automation, avoidable errors worth an SOP, stray scratch files.
3. Output exactly one of:
   - `NO_OP` — nothing worth flagging.
   - A tight 3-bullet list: what / why / where.

The prompt is read-only by design. The model cannot make tool calls. It can only recommend.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Smartass never triggers | `everyToolCalls` too high or 0 | Lower the value; check `openclaw.json` config |
| Smartass counts its own calls | Anti-recursion guard failed | Ensure session key contains "smartass" |
| Suggestions never appear in chat | Delivery hook not firing | Check `before_agent_reply` is registered; reload plugin |
| `openclaw.json` stale after edit | Editing deployed copy instead of source | Always edit `~/Code/openclaw_plugins/smartass/`, then run `build.py` |
| Build script fails | `openclaw.json` missing | Ensure OpenClaw is installed and configured |

---

## Sibling plugins

- `master_prompt` — identity injector. Defines the rules Smartass enforces.
- `sergeant` — mid-run supervisor. Catches drift between Smartass sweeps.
- `compaction_elite` — replacement summarization provider. Preserves Smartass's cleanup in summaries.
- `tool_call_prompt` — tool-call output format for uncensored models.

---

## Keywords

Smartass
OpenClaw plugin
AI agents
LLM agents
LLM
AI
agent memory
memory management
agent hygiene
agent maintenance
skill forging
automation
workflow automation
agent cleanup
workspace management
prompt engineering
prompt
autonomous agents
AI tools
developer tools
TypeScript
Node.js
open source
self-hosted
MEMORY.md
AGENTS.md
skills
cleanup
natural language processing
NLP
agent workflow
OpenClaw
plugins
Zoidberg
