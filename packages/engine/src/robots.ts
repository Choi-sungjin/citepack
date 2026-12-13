import type { AiBotRule, BotRole, RobotsReport } from "./types.js";

export interface BotDefinition {
  bot: string;
  vendor: string;
  role: BotRole;
}

export const AI_BOT_DEFINITIONS: readonly BotDefinition[] = [
  { bot: "OAI-SearchBot", vendor: "OpenAI", role: "search" },
  { bot: "ChatGPT-User", vendor: "OpenAI", role: "search" },
  { bot: "PerplexityBot", vendor: "Perplexity", role: "search" },
  { bot: "Claude-Web", vendor: "Anthropic", role: "search" },
  { bot: "GPTBot", vendor: "OpenAI", role: "training" },
  { bot: "ClaudeBot", vendor: "Anthropic", role: "training" },
  { bot: "Google-Extended", vendor: "Google", role: "training" },
  { bot: "Applebot-Extended", vendor: "Apple", role: "training" },
  { bot: "CCBot", vendor: "Common Crawl", role: "training" }
] as const;

interface Directive {
  type: "allow" | "disallow";
  pattern: string;
}

interface RobotsGroup {
  agents: string[];
  directives: Directive[];
}

function parseRobotsGroups(rawText: string): { groups: RobotsGroup[]; sitemaps: string[] } {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];

  let currentAgents: string[] = [];
  let currentDirectives: Directive[] = [];
  let seenRuleInGroup = false;

  const flush = () => {
    if (currentAgents.length > 0) {
      groups.push({ agents: currentAgents, directives: currentDirectives });
    }
    currentAgents = [];
    currentDirectives = [];
    seenRuleInGroup = false;
  };

  for (const rawLine of lines) {
    const commentIdx = rawLine.indexOf("#");
    const clean = (commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine).trim();
    if (!clean) continue;

    const colonIdx = clean.indexOf(":");
    if (colonIdx <= 0) continue;

    const field = clean.slice(0, colonIdx).trim().toLowerCase();
    const value = clean.slice(colonIdx + 1).trim();

    if (field === "sitemap") {
      if (value && !sitemaps.includes(value)) {
        sitemaps.push(value);
      }
      continue;
    }

    if (field === "user-agent") {
      if (seenRuleInGroup) {
        flush();
      }
      if (value) {
        currentAgents.push(value.toLowerCase());
      }
      continue;
    }

    if (field === "allow" || field === "disallow") {
      if (currentAgents.length === 0) continue;
      seenRuleInGroup = true;
      currentDirectives.push({ type: field, pattern: value });
    }
  }
  flush();

  return { groups, sitemaps };
}

function patternMatchesPath(pattern: string, path: string): boolean {
  if (pattern === "") return false;
  const hasEndAnchor = pattern.endsWith("$");
  const core = hasEndAnchor ? pattern.slice(0, -1) : pattern;
  const escaped = core
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  const regex = new RegExp(`^${escaped}${hasEndAnchor ? "$" : ""}`);
  return regex.test(path);
}

export function evaluateBotAccess(
  groups: RobotsGroup[],
  botName: string,
  targetPath = "/"
): { allowed: boolean; matchedRule: string; userAgentGroup: string } {
  const botLower = botName.toLowerCase();

  // RFC 9309: collect all groups matching specific product token first, otherwise fall back to "*"
  const exactGroups = groups.filter((g) => g.agents.includes(botLower));
  const selectedGroups =
    exactGroups.length > 0
      ? exactGroups
      : groups.filter((g) => g.agents.includes("*"));

  if (selectedGroups.length === 0) {
    return {
      allowed: true,
      matchedRule: "Default Allow (no matching rule)",
      userAgentGroup: "none"
    };
  }

  const groupLabel = exactGroups.length > 0 ? botName : "*";
  const allDirectives = selectedGroups.flatMap((g) => g.directives);

  let bestMatch: Directive | null = null;
  let bestLength = -1;

  for (const directive of allDirectives) {
    if (directive.pattern === "") continue; // Empty Disallow means allow all
    if (!patternMatchesPath(directive.pattern, targetPath)) continue;

    const length = directive.pattern.length;
    if (
      length > bestLength ||
      (length === bestLength && directive.type === "allow" && bestMatch?.type === "disallow")
    ) {
      bestLength = length;
      bestMatch = directive;
    }
  }

  if (!bestMatch) {
    return {
      allowed: true,
      matchedRule: "Allowed (no matching Disallow)",
      userAgentGroup: groupLabel
    };
  }

  return {
    allowed: bestMatch.type === "allow",
    matchedRule: `${bestMatch.type === "allow" ? "Allow" : "Disallow"}: ${bestMatch.pattern}`,
    userAgentGroup: groupLabel
  };
}

export function analyzeRobotsTxt(
  rawText: string,
  statusCode: number | null,
  targetPath = "/"
): RobotsReport {
  const found = statusCode !== null && statusCode >= 200 && statusCode < 300;
  const cleanText = found ? rawText : "";
  const { groups, sitemaps } = parseRobotsGroups(cleanText);

  const bots: AiBotRule[] = AI_BOT_DEFINITIONS.map((def) => {
    const res = found
      ? evaluateBotAccess(groups, def.bot, targetPath)
      : { allowed: true, matchedRule: "Allowed (no robots.txt)", userAgentGroup: "none" };
    return {
      bot: def.bot,
      vendor: def.vendor,
      role: def.role,
      allowed: res.allowed,
      matchedRule: res.matchedRule,
      userAgentGroup: res.userAgentGroup
    };
  });

  const searchBotsBlocked = bots
    .filter((b) => b.role === "search" && !b.allowed)
    .map((b) => b.bot);
  const trainingBotsBlocked = bots
    .filter((b) => b.role === "training" && !b.allowed)
    .map((b) => b.bot);

  return {
    found,
    statusCode,
    rawText: cleanText.slice(0, 8000),
    sitemaps,
    bots,
    searchBotsBlocked,
    trainingBotsBlocked
  };
}
