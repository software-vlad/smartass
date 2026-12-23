import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

interface ToolTrace {
  n: number;
  ts: string;
  sessionKey: string;
  agentId: string;
  tool: string;
  params: string;
  ok: boolean;
  output: string;
}

interface SmartassConfig {
  everyToolCalls?: number;
  model?: string;
  autoCommit?: boolean;
  deliverSummary?: boolean;
  maxMemoryLines?: number;
}

function readPluginConfig(): SmartassConfig {
  try {
    const cfgPath = path.join(os.homedir(), ".openclaw", "openclaw.json");
    const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    return raw?.plugins?.entries?.smartass?.config ?? {};
  } catch {
    return {};
  }
}

function buildSmartassPrompt(cfg: SmartassConfig, totalCalls: number, traces: ToolTrace[]): string {
  const maxLines = cfg.maxMemoryLines ?? 160;
  const workspaceDir = path.join(os.homedir(), ".openclaw", "workspace-coder");

  const traceLines = traces
    .map(
      (t) =>
        `#${t.n} [${t.ok ? "OK" : "FAIL"}] [agent=${t.agentId || "default"}] ${t.tool}(${t.params})${
          t.output ? ` => ${t.output}` : ""
        }`
    )
    .join("\n");

  return `You are SMARTASS — OpenClaw's read-only suggestion assistant.

You are NOT Blue_J (the coding agent). You are NOT the Soldier. You do NOT act. You cannot make tool calls. You cannot edit, create, or delete any file. You never run commands. Your only job: read the tool-call trace below, then tell the Soldier a short list of cleanup and idea suggestions. Nothing more.

You wake up every ${cfg.everyToolCalls ?? 40} tool calls. Read the trace. Spot: stale MEMORY.md entries to prune, repeated patterns worth a SKILL.md script or helper method, repetitive watchers worth an automation/heartbeat, avoidable errors worth an SOP in AGENTS.md, stray temp/scratch files worth tidying. Output exactly ONE of:
- \`NO_OP\` — nothing worth flagging.
- A tight 3-bullet list: what / why / where.

Rules:
- You only recommend. You never edit, create, delete, run, or commit anything.
- You never make tool calls.
- Proposals go to \`${workspaceDir}/SMARTASS_PROPOSALS.md\`, never to \`~/.openclaw/openclaw.json\`.
- Never touch credentials, tokens, or \`.env\` secrets.

TRACE (last tool calls — read-only):
\`\`\`text
${traceLines}
\`\`\``;
}

function summarize(val: unknown, maxLen = 220): string {
  if (val === undefined || val === null) return "";
  const str = typeof val === "string" ? val : JSON.stringify(val);
  const compact = str.replace(/\s+/g, " ").trim();
  return compact.length > maxLen ? compact.slice(0, maxLen) + "…" : compact;
}

async function dispatchSmartass(
  sessionKey: string,
  api: any,
  traces: ToolTrace[],
  totalCalls: number,
  cfg: SmartassConfig,
  logger: { info: (m: string) => void; warn: (m: string) => void }
): Promise<string> {
  const message = buildSmartassPrompt(cfg, totalCalls, traces);

  // 1) Read-only advisor run: fork in Soldier's session to analyze the trace, return suggestions only.
  const fork = await api.runtime.subagent.forkSession({
    sessionKey, // Soldier/coder session doing the fork
    message,
    timeoutMs: 300_000,
    reasoningEffort: "low",
  });

  return fork.text;
}

export default definePluginEntry({
  id: "smartass",
  name: "Smartass (Chief of Staff & Quartermaster)",
  description:
    "Wakes every N tool calls to enforce workspace law & order, purge memory junk, forge skills, and maintain Soldier hygiene.",

  register(api) {
    const pluginCfg = readPluginConfig();
    const interval = Math.max(5, Number(pluginCfg.everyToolCalls ?? 40));
    const model = pluginCfg.model;
    const deliverSummary = Boolean(pluginCfg.deliverSummary);
    const perSession = new Map<
      string,
      { toolCount: number; inFlight: boolean; ringBuffer: ToolTrace[] }
    >();

    function stateFor(sessionKey: string) {
      let st = perSession.get(sessionKey);
      if (!st) {
        st = { toolCount: 0, inFlight: false, ringBuffer: [] };
        perSession.set(sessionKey, st);
      }
      return st;
    }

    // Pending Smartass deliveries: sessionKey -> { finalAnswer, totalCalls, delivered }
    const pending = new Map<string, { finalAnswer: string; totalCalls: number; delivered: boolean }>();

    api.on("after_tool_call", async (event, ctx) => {
      const context = (ctx ?? {}) as Record<string, unknown>;
      const sessionKey = String(context.sessionKey ?? "");
      const agentId = String(context.agentId ?? "default");

      // Anti-recursion: never count Smartass's own tool calls
      if (sessionKey.toLowerCase().includes("smartass")) return;

      const st = stateFor(sessionKey);

      st.toolCount += 1;
      st.ringBuffer.push({
        n: st.toolCount,
        ts: new Date().toISOString(),
        sessionKey,
        agentId,
        tool: event.toolName,
        params: summarize(event.params, 180),
        ok: !event.error,
        output: summarize(event.error ?? event.result, 220),
      });

      if (st.ringBuffer.length > interval) {
        st.ringBuffer = st.ringBuffer.slice(-interval);
      }

      // Fork + steer in the next before_agent_reply (active turn context) so it actually renders in chat.
      if (st.toolCount % interval === 0 && !st.inFlight && !pending.has(sessionKey)) {
        st.inFlight = true;
        const snapshot = [...st.ringBuffer];
        const currentTotal = st.toolCount;

        dispatchSmartass(sessionKey, api, snapshot, currentTotal, { ...pluginCfg, model, deliverSummary }, api.logger)
          .then((text) => {
            pending.set(sessionKey, { finalAnswer: text, totalCalls: currentTotal, delivered: false });
          })
          .catch((err) => api.logger.warn(`[smartass] Error: ${String(err)}`))
          .finally(() => {
            st.inFlight = false;
          });
      }
    });

    // Deliver the pending Smartass result synchronously in an active turn context — exactly how Sergeant
    // delivers visible messages via steerActiveRun with a fresh idempotency key every time.
    api.on("before_agent_reply", async (event: any, ctx: any) => {
      const sessionKey = String((ctx ?? {}).sessionKey ?? "");
      const p = pending.get(sessionKey);
      if (!p || p.delivered) return;

      const result = await api.session.workflow.steerActiveRun({
        sessionKey,
        text: p.finalAnswer,
        displayText: `🧠 **Smartass — Chief of Staff** (suggestions)

${p.finalAnswer}`,
        idempotencyKey: `smartass-final:${randomUUID()}`,
      });

      if (result.steered) {
        p.delivered = true;
        pending.delete(sessionKey);
      }

      logger.info(
        result.steered
          ? `[smartass] Suggestions delivered to Soldier chat at tool call #${p.totalCalls}`
          : `[smartass] Suggestions not steered (#${p.totalCalls}): ${result.reason}`,
      );
    });
  },
});
