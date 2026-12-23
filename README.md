# Smartass 🧠 — The Read-Only Cleanup Crew for AI Agents

**Without it, entropy compounds and nobody notices.** Every long agent session accumulates stale memory, repeated shell dances, avoidable errors, and scratch files. Left alone, the workspace gets harder to read and the same mistakes get re-made — and the cleanup is the last thing anyone does. OpenClaw gives you the tools to work but no crew to tidy. Smartass is that crew: it wakes every N tool calls, reads the trace, and recommends what to prune, what to turn into a skill, what to turn into an SOP, and what to tidy. It never edits, runs, or commits — it only recommends. If you have ever watched a workspace turn into a junk drawer, you have already needed this.

**Part of the Zoidberg OpenClaw plugin suite:** `master_prompt` + `sergeant` + `smartass` + `compaction_elite` + `tool_call_prompt`.

---

## What OpenClaw does before — and why that is expensive

An agent run is just tool calls. There is no periodic pass that looks at what happened and says "this memory entry is stale, that shell dance should be a skill, you made that error twice, that scratch file is junk." The result is entropy:

- `MEMORY.md` fills with stale debug noise, dead ports, and one-off chatter.
- The same 5-command shell dance gets repeated forever instead of becoming a tested skill.
- The same error gets made twice instead of becoming an SOP in `AGENTS.md`.
- Scratch files and temp scripts pile up.
- Nobody notices, because cleanup is invisible until it is a crisis.

The cost is compounding. You pay context reading stale memory every turn, you pay tokens repeating a pattern that could have been a skill, and you pay to fix the same error twice. The workspace also becomes harder to trust — you no longer know what is load-bearing and what is junk.

## What Zoidberg does after — a read-only sweep that suggests, the Soldier acts

`smartass` hooks `after_tool_call` and counts per session. Every `everyToolCalls` (default 30, min 5) it forks a background review with a ring buffer of the last N tool calls (tool, params, ok/fail, truncated output). The review is read-only: the model can only recommend. It outputs exactly one of `NO_OP` or a tight 3-bullet list (what / why / where). The result is steered into the active chat at the next `before_agent_reply`.

Anti-recursion: Smartass never counts its own tool calls. Proposals go to `SMARTASS_PROPOSALS.md`, never to `openclaw.json`.

| | Before | After |
|---|--------|-------|
| **Entropy** | Accumulates silently | Sweeps every N tool calls |
| **Who acts** | Nobody | Smartass recommends; Soldier decides |
| **Safety** | Risk of touching config | Read-only; never edits/runs/commits |
| **Memory** | Fills with noise | Pruning suggestions (target 160 lines) |
| **Skills** | Repeated dance forever | Repetition flagged for SKILL.md |
| **Delivery** | Invisible | Steered into chat when it changes something |

---

## Why everyone needs it — not just power users

Agent hygiene is not a nice-to-have — it is what keeps the next session cheap. If your memory file is full of old debug noise, you are paying to read it every time. If the same dance repeats, you are paying to rediscover it. If the same error repeats, you are paying to repair it. Smartass is the crew that points at it without touching anything, which makes it safe to run constantly. Anyone who runs an agent for more than a few minutes hits entropy; the only question is whether someone points at it.

---

## Files

| File | Role |
|------|------|
| `index.ts` | Plugin entry. Hooks, counter, trigger, delivery. |
| `build.py` | **Canonical deploy script.** Writes plugin files to source, syncs to `~/.openclaw/plugins/smartass/`, registers in `openclaw.json` with backup. Run after every edit. |
| `openclaw.plugin.json` | Plugin manifest. |
| `package.json` | Package metadata. |

**Note:** Smartass has `build.py` because it owns config registration. The build script syncs source → deployed copy, backs up `openclaw.json`, and writes config entries. Never edit `~/.openclaw/plugins/smartass/` directly — always edit `~/Code/openclaw_plugins/smartass/` and run `build.py`.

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

## Where it lives

- **Canonical source:** `~/Code/openclaw_plugins/smartass/`
- **Deployed copy:** `~/.openclaw/plugins/smartass/`
- **Deploy command:** `python3 ~/Code/openclaw_plugins/smartass/build.py`
- **Rule:** edit canonical, run build, verify with `diff -q`.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Smartass never triggers | `everyToolCalls` too high or 0 | Lower the value; check `openclaw.json` config |
| Suggestions never appear in chat | Delivery hook not firing | Check `before_agent_reply` is registered; reload plugin |
| `openclaw.json` stale after edit | Editing deployed copy instead of source | Always edit `~/Code/openclaw_plugins/smartass/`, then run `build.py` |
| Build script fails | `openclaw.json` missing | Ensure OpenClaw is installed and configured |

---

## Sibling plugins

- `master_prompt` — identity injector. Defines the rules Smartass enforces.
- `sergeant` — mid-run supervisor. Catches drift between Smartass sweeps.
- `compaction_elite` — replacement summarization provider. Preserves Smartass's cleanup in summaries.
- `tool_call_prompt` — tool-call output format for uncensored models.

Smartass is the cleanup crew; it never acts, so the Soldier stays in charge.

---

## Keywords

Smartass, OpenClaw plugin, AI agents, LLM agents, LLM, AI, agent memory, memory management, agent hygiene, agent maintenance, skill forging, automation, workflow automation, agent cleanup, workspace management, prompt engineering, prompt, autonomous agents, AI tools, developer tools, TypeScript, Node.js, open source, self-hosted, MEMORY.md, AGENTS.md, skills, cleanup, natural language processing, NLP, agent workflow, OpenClaw, plugins, Zoidberg
