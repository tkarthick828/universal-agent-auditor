export type AgentTarget = 'claude' | 'antigravity' | 'codex' | 'cursor';

export interface ParsedServer {
  name: string;
  command: string;
  args: string[];
  url?: string;
  envKeys: string[];
  estimatedTokens: number;
  toolCount: number;
  cliTip?: string;
  securityFlags: string[];
}

export interface UniversalAuditResult {
  detectedFormat:
    | 'JSON (Claude / Antigravity / Cursor)'
    | 'TOML (OpenAI Codex)'
    | 'Empty / Invalid';
  totalStartupTokens: number;
  systemBaselineTokens: number;
  mcpTotalTokens: number;
  rulesTokens: number;
  pctOf200k: number;
  pctOf1m: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  servers: ParsedServer[];
  warnings: string[];
  exports: {
    claudeJson: string;
    antigravityJson: string;
    codexToml: string;
    markdownReport: string;
  };
}

const KNOWN_MCPS: Record<
  string,
  { tokens: number; tools: number; cliTip?: string }
> = {
  github: {
    tokens: 42000,
    tools: 55,
    cliTip: 'Use `gh` CLI via terminal tool (0 startup tokens)',
  },
  aws: {
    tokens: 24000,
    tools: 36,
    cliTip: 'Use `aws` CLI via terminal tool (0 startup tokens)',
  },
  jira: { tokens: 18900, tools: 28 },
  notion: { tokens: 14500, tools: 21 },
  playwright: { tokens: 13800, tools: 22 },
  linear: { tokens: 12400, tools: 19 },
  slack: { tokens: 11200, tools: 18 },
  puppeteer: { tokens: 9500, tools: 14 },
  supabase: { tokens: 8400, tools: 15 },
  postgres: {
    tokens: 6800,
    tools: 10,
    cliTip: 'Use `psql` CLI for read-only schema checks',
  },
  docker: {
    tokens: 6200,
    tools: 12,
    cliTip: 'Use `docker` CLI directly via Bash/terminal',
  },
  filesystem: {
    tokens: 4800,
    tools: 11,
    cliTip: 'Redundant — Claude, Antigravity & Codex have built-in file tools',
  },
  memory: { tokens: 3900, tools: 9 },
  context7: { tokens: 2600, tools: 3 },
  brave: { tokens: 2400, tools: 4 },
  fetch: {
    tokens: 1800,
    tools: 2,
    cliTip: 'Redundant if built-in web fetch is active',
  },
};

export function countTokens(text: string): number {
  if (!text.trim()) return 0;
  return Math.ceil(text.length / 3.7);
}

function parseCodexToml(raw: string): Record<string, any> {
  const servers: Record<string, any> = {};
  let current: string | null = null;

  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const sectionMatch = line.match(/^\[mcp_servers\.([^\]]+)\]$/);
    if (sectionMatch) {
      current = sectionMatch[1].replace(/["']/g, '').trim();
      servers[current] = { command: '', args: [], env: {} };
      continue;
    }

    if (line.startsWith('[')) {
      current = null;
      continue;
    }

    if (!current) continue;

    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();

    if (key === 'command') {
      servers[current].command = val.replace(/^["']|["']$/g, '');
    } else if (key === 'url') {
      servers[current].url = val.replace(/^["']|["']$/g, '');
    } else if (key === 'args' && val.startsWith('[')) {
      const items = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
      servers[current].args = items;
    }
  }
  return servers;
}

export function auditUniversalAgent(
  rawConfig: string,
  rawRules: string,
  targetAgent: AgentTarget
): UniversalAuditResult {
  const SYSTEM_BASELINE =
    targetAgent === 'antigravity' ? 4800 : targetAgent === 'codex' ? 3600 : 4200;

  let rawServerMap: Record<string, any> = {};
  let detectedFormat: UniversalAuditResult['detectedFormat'] =
    'Empty / Invalid';
  const warnings: string[] = [];

  const trimmedConfig = rawConfig.trim();
  if (trimmedConfig) {
    if (trimmedConfig.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmedConfig);
        rawServerMap = parsed.mcpServers || parsed.servers || {};
        detectedFormat = 'JSON (Claude / Antigravity / Cursor)';
      } catch {
        warnings.push('Invalid JSON syntax in MCP configuration.');
      }
    } else if (trimmedConfig.includes('[mcp_servers')) {
      rawServerMap = parseCodexToml(trimmedConfig);
      detectedFormat = 'TOML (OpenAI Codex)';
    } else {
      warnings.push('Unrecognized config format. Paste valid JSON or Codex TOML.');
    }
  }

  const servers: ParsedServer[] = [];

  for (const [name, cfg] of Object.entries(rawServerMap)) {
    const command = cfg?.command || '';
    const args: string[] = Array.isArray(cfg?.args) ? cfg.args : [];
    const url: string | undefined = cfg?.url || cfg?.serverUrl;
    const envKeys = cfg?.env ? Object.keys(cfg.env) : [];

    const fingerprint = `${name} ${command} ${args.join(' ')} ${
      url || ''
    }`.toLowerCase();
    const matchedKey = Object.keys(KNOWN_MCPS).find((k) =>
      fingerprint.includes(k)
    );
    const known = matchedKey ? KNOWN_MCPS[matchedKey] : null;

    const securityFlags: string[] = [];
    if (envKeys.length > 0) {
      securityFlags.push(`${envKeys.length} env key(s) auto-redacted`);
    }
    if (
      command === 'npx' &&
      args.includes('-y') &&
      !args.some((a) => /@\d/.test(a))
    ) {
      securityFlags.push(
        'Unpinned `npx -y` package (pin version for supply-chain safety)'
      );
    }

    servers.push({
      name,
      command,
      args,
      url,
      envKeys,
      estimatedTokens: known ? known.tokens : 5500,
      toolCount: known ? known.tools : 8,
      cliTip: known?.cliTip,
      securityFlags,
    });
  }

  servers.sort((a, b) => b.estimatedTokens - a.estimatedTokens);

  const rulesTokens = countTokens(rawRules);
  const lineCount = rawRules.trim() ? rawRules.split('\n').length : 0;

  if (rulesTokens > 20000) {
    warnings.push(
      `Rules file is ${rulesTokens.toLocaleString()} tokens — Google Antigravity auto-demotes rules above 20K tokens!`
    );
  } else if (rulesTokens > 2500) {
    warnings.push(
      `Rules file is ${rulesTokens.toLocaleString()} tokens (target under 1,800). Split into on-demand Skills or globs.`
    );
  }

  if (lineCount > 180) {
    warnings.push(
      `Rules file has ${lineCount} lines — long always-on instructions cause middle-context drift.`
    );
  }

  if (/```[\s\S]{600,}?```/.test(rawRules)) {
    warnings.push(
      'Large code blocks found in rules file. Replace pasted code with file path pointers.'
    );
  }

  if (/(eslint|prettier|indent|semicolon|quotes|formatting)/i.test(rawRules)) {
    warnings.push(
      'Lint leakage detected: remove code-style rules already handled by ESLint/Prettier.'
    );
  }

  if (servers.length >= 5) {
    warnings.push(
      `${servers.length} MCP servers loaded globally. Scope project-specific servers per repository.`
    );
  }

  const mcpTotalTokens = servers.reduce((acc, s) => acc + s.estimatedTokens, 0);
  const totalStartupTokens = SYSTEM_BASELINE + mcpTotalTokens + rulesTokens;
  const pctOf200k = Number(((totalStartupTokens / 200000) * 100).toFixed(1));
  const pctOf1m = Number(((totalStartupTokens / 1000000) * 100).toFixed(1));

  let grade: UniversalAuditResult['grade'] = 'A';
  if (totalStartupTokens > 55000) grade = 'F';
  else if (totalStartupTokens > 38000) grade = 'D';
  else if (totalStartupTokens > 24000) grade = 'C';
  else if (totalStartupTokens > 12000) grade = 'B';

  const cleanJsonMap: Record<string, any> = {};
  for (const s of servers) {
    const redactedEnv: Record<string, string> = {};
    for (const k of s.envKeys) redactedEnv[k] = `\${${k}}`;

    if (s.url) {
      cleanJsonMap[s.name] = { url: s.url };
    } else {
      cleanJsonMap[s.name] = {
        command: s.command || 'npx',
        args: s.args,
        ...(s.envKeys.length > 0 ? { env: redactedEnv } : {}),
      };
    }
  }

  const claudeJson = JSON.stringify({ mcpServers: cleanJsonMap }, null, 2);
  const antigravityJson = JSON.stringify({ mcpServers: cleanJsonMap }, null, 2);

  const codexLines: string[] = ['# OpenAI Codex (~/.codex/config.toml)'];
  for (const s of servers) {
    codexLines.push(`\n[mcp_servers.${s.name}]`);
    if (s.url) {
      codexLines.push(`url = "${s.url}"`);
    } else {
      codexLines.push(`command = "${s.command || 'npx'}"`);
      const formattedArgs = s.args.map((a) => `"${a}"`).join(', ');
      codexLines.push(`args = [${formattedArgs}]`);
      if (s.envKeys.length > 0) {
        const envPairs = s.envKeys.map((k) => `${k} = "$${k}"`).join(', ');
        codexLines.push(`env = { ${envPairs} }`);
      }
    }
  }
  const codexToml =
    servers.length > 0 ? codexLines.join('\n') : '# No MCP servers detected';

  const markdownReport = [
    `### Agent Context Audit — Grade ${grade} (${totalStartupTokens.toLocaleString()} startup tokens)`,
    `- **200K Window Used:** ${pctOf200k}% | **1M Window Used:** ${pctOf1m}%`,
    `- **Breakdown:** System (${SYSTEM_BASELINE.toLocaleString()}) + MCPs (${mcpTotalTokens.toLocaleString()}) + Rules (${rulesTokens.toLocaleString()})`,
    servers.length > 0
      ? `\n**Top MCP Consumers:**\n` +
        servers
          .map(
            (s) =>
              `- \`${s.name}\`: ~${s.estimatedTokens.toLocaleString()} tokens (${s.toolCount} tools)${
                s.cliTip ? ` → _${s.cliTip}_` : ''
              }`
          )
          .join('\n')
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    detectedFormat,
    totalStartupTokens,
    systemBaselineTokens: SYSTEM_BASELINE,
    mcpTotalTokens,
    rulesTokens,
    pctOf200k,
    pctOf1m,
    grade,
    servers,
    warnings,
    exports: {
      claudeJson,
      antigravityJson,
      codexToml,
      markdownReport,
    },
  };
}
