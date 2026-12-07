import { useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  Sparkles,
  Terminal,
  ArrowRightLeft,
} from 'lucide-react';
import { auditUniversalAgent, type AgentTarget } from './lib/universalAuditor';

const SAMPLE_PRESETS: Record<
  AgentTarget,
  { label: string; config: string; rules: string }
> = {
  claude: {
    label: 'Claude Code (.mcp.json + CLAUDE.md)',
    config: JSON.stringify(
      {
        mcpServers: {
          github: {
            command: 'npx',
            args: ['-y', '@modelcontextprotocol/server-github'],
            env: { GITHUB_PERSONAL_ACCESS_TOKEN: 'ghp_secret12345' },
          },
          playwright: {
            command: 'npx',
            args: ['-y', '@playwright/mcp@latest'],
          },
          filesystem: {
            command: 'npx',
            args: ['-y', '@modelcontextprotocol/server-filesystem', '/Users/dev'],
          },
        },
      },
      null,
      2
    ),
    rules: `# CLAUDE.md\nAlways use 2 spaces indentation and semicolons with prettier and eslint.\nRun npm test before committing.\n\n\`\`\`ts\nexport async function fetchUserWithRetry(id: string) {\n  for (let i = 0; i < 3; i++) {\n    const res = await fetch('/api/users/' + id);\n    if (res.ok) return res.json();\n  }\n  throw new Error('Failed after retries');\n}\n\`\`\``,
  },
  antigravity: {
    label: 'Google Antigravity (mcp_config.json + GEMINI.md)',
    config: JSON.stringify(
      {
        mcpServers: {
          supabase: {
            command: 'npx',
            args: ['-y', '@supabase/mcp-server-supabase@latest'],
            env: { SUPABASE_ACCESS_TOKEN: 'sbp_secret98765' },
          },
          notion: {
            command: 'npx',
            args: ['-y', '@notionhq/notion-mcp-server'],
          },
        },
      },
      null,
      2
    ),
    rules: `# GEMINI.md\nFollow clean architecture.\nUse TypeScript strict mode.\nCheck ESLint formatting rules on every file edit.`,
  },
  codex: {
    label: 'OpenAI Codex (config.toml + AGENTS.md)',
    config: `[mcp_servers.github]\ncommand = "npx"\nargs = ["-y", "@modelcontextprotocol/server-github"]\n\n[mcp_servers.postgres]\ncommand = "npx"\nargs = ["-y", "@modelcontextprotocol/server-postgres", "postgresql://localhost/db"]`,
    rules: `# AGENTS.md\nRun pytest before creating a PR.\nKeep functions modular and typed.`,
  },
  cursor: {
    label: 'Cursor (.cursor/mcp.json + .mdc)',
    config: JSON.stringify(
      {
        mcpServers: {
          linear: {
            command: 'npx',
            args: ['-y', '@linear/mcp-server'],
          },
          aws: {
            command: 'npx',
            args: ['-y', '@aws/mcp-server'],
          },
        },
      },
      null,
      2
    ),
    rules: `# Cursor Project Rules\nUse Tailwind utility classes.\nFormat with Prettier.`,
  },
};

export default function App() {
  const [target, setTarget] = useState<AgentTarget>('claude');
  const [rawConfig, setRawConfig] = useState(SAMPLE_PRESETS.claude.config);
  const [rawRules, setRawRules] = useState(SAMPLE_PRESETS.claude.rules);
  const [exportTab, setExportTab] = useState<
    'claudeJson' | 'antigravityJson' | 'codexToml' | 'markdownReport'
  >('codexToml');
  const [copied, setCopied] = useState(false);

  const report = useMemo(
    () => auditUniversalAgent(rawConfig, rawRules, target),
    [rawConfig, rawRules, target]
  );

  const loadPreset = (agent: AgentTarget) => {
    setTarget(agent);
    setRawConfig(SAMPLE_PRESETS[agent].config);
    setRawRules(SAMPLE_PRESETS[agent].rules);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const gradeColor = {
    A: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    B: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    C: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    D: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    F: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  }[report.grade];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Universal Agent Context Auditor & Converter
            </h1>
            <p className="text-xs text-slate-400">
              Audit token bloat & convert configs across Claude Code, Google Antigravity, OpenAI Codex & Cursor
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span>100% Client-Side • Secrets Never Leave Browser</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-400">Load Sample:</span>
          {(Object.keys(SAMPLE_PRESETS) as AgentTarget[]).map((agentKey) => (
            <button
              key={agentKey}
              onClick={() => loadPreset(agentKey)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                target === agentKey
                  ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
              }`}
            >
              {SAMPLE_PRESETS[agentKey].label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                1. MCP Config (JSON or Codex TOML)
              </label>
              <span className="text-xs text-indigo-400">{report.detectedFormat}</span>
            </div>
            <textarea
              value={rawConfig}
              onChange={(e) => setRawConfig(e.target.value)}
              rows={11}
              spellCheck={false}
              placeholder="Paste .mcp.json, mcp_config.json, or ~/.codex/config.toml..."
              className="w-full rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                2. Agent Rules (CLAUDE.md / GEMINI.md / AGENTS.md)
              </label>
              <span className="text-xs text-slate-400">
                {report.rulesTokens.toLocaleString()} tokens
              </span>
            </div>
            <textarea
              value={rawRules}
              onChange={(e) => setRawRules(e.target.value)}
              rows={11}
              spellCheck={false}
              placeholder="Paste CLAUDE.md, GEMINI.md, AGENTS.md, or .cursor/rules..."
              className="w-full rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-400">
                Estimated Startup Context Tax (Every Session)
              </div>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="text-3xl font-bold text-white">
                  {report.totalStartupTokens.toLocaleString()} tokens
                </span>
                <span className="text-sm text-slate-400">
                  ({report.pctOf200k}% of 200K window • {report.pctOf1m}% of 1M window)
                </span>
              </div>
            </div>
            <div className={`rounded-xl border px-4 py-2 text-center ${gradeColor}`}>
              <div className="text-[10px] uppercase tracking-wider">Efficiency Grade</div>
              <div className="text-2xl font-extrabold">{report.grade}</div>
            </div>
          </div>

          <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              style={{
                width: `${Math.min((report.systemBaselineTokens / 200000) * 100, 100)}%`,
              }}
              className="bg-slate-500"
              title="System Baseline"
            />
            <div
              style={{
                width: `${Math.min((report.mcpTotalTokens / 200000) * 100, 100)}%`,
              }}
              className="bg-indigo-500"
              title="MCP Server Schemas"
            />
            <div
              style={{
                width: `${Math.min((report.rulesTokens / 200000) * 100, 100)}%`,
              }}
              className="bg-amber-500"
              title="Markdown Rules"
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-400">
            <span>● System: {report.systemBaselineTokens.toLocaleString()}</span>
            <span className="text-indigo-400">
              ● MCP Schemas: {report.mcpTotalTokens.toLocaleString()}
            </span>
            <span className="text-amber-400">
              ● Rules File: {report.rulesTokens.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Terminal className="h-4 w-4 text-indigo-400" />
              MCP Server Token Breakdown ({report.servers.length})
            </h2>
            {report.servers.length === 0 ? (
              <p className="text-xs text-slate-500">No MCP servers parsed yet.</p>
            ) : (
              <div className="space-y-2.5">
                {report.servers.map((srv) => (
                  <div
                    key={srv.name}
                    className="rounded-lg border border-slate-800 bg-slate-950/80 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-indigo-300">
                        {srv.name}
                      </span>
                      <span className="text-xs font-medium text-slate-300">
                        ~{srv.estimatedTokens.toLocaleString()} tokens ({srv.toolCount} tools)
                      </span>
                    </div>
                    {srv.cliTip && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-400">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>{srv.cliTip}</span>
                      </div>
                    )}
                    {srv.securityFlags.map((flag, i) => (
                      <div key={i} className="mt-1 text-[11px] text-amber-400">
                        • {flag}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Optimization & Hygiene Findings ({report.warnings.length})
            </h2>
            {report.warnings.length === 0 ? (
              <p className="text-xs text-emerald-400">
                Clean setup! No major context bloat or lint leakage detected.
              </p>
            ) : (
              <ul className="space-y-2">
                {report.warnings.map((w, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5 text-xs text-amber-200"
                  >
                    {w}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">
                1-Click Cross-Agent Config Converter (Secrets Auto-Redacted)
              </h2>
            </div>
            <button
              onClick={() => handleCopy(report.exports[exportTab])}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Output'}</span>
            </button>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            {[
              { id: 'claudeJson', label: 'Claude Code (.mcp.json)' },
              { id: 'antigravityJson', label: 'Google Antigravity (mcp_config.json)' },
              { id: 'codexToml', label: 'OpenAI Codex (config.toml)' },
              { id: 'markdownReport', label: 'PR / Slack Audit Summary' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setExportTab(tab.id as typeof exportTab)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  exportTab === tab.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200">
            {report.exports[exportTab]}
          </pre>
        </div>
      </main>
    </div>
  );
}
