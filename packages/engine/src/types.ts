export type CheckStatus = "pass" | "warn" | "fail";

export type CheckCategory =
  | "ai-crawlers"
  | "llms-txt"
  | "ssr-content"
  | "entity-schema";

export interface AuditCheck {
  id: string;
  category: CheckCategory;
  title: string;
  status: CheckStatus;
  score: number;
  maxScore: number;
  summary: string;
  recommendation: string;
  evidence?: string;
}

export type BotRole = "search" | "training";

export interface AiBotRule {
  bot: string;
  vendor: string;
  role: BotRole;
  allowed: boolean;
  matchedRule: string;
  userAgentGroup: string;
}

export interface RobotsReport {
  found: boolean;
  statusCode: number | null;
  rawText: string;
  sitemaps: string[];
  bots: AiBotRule[];
  searchBotsBlocked: string[];
  trainingBotsBlocked: string[];
}

export interface LlmsTxtReport {
  found: boolean;
  statusCode: number | null;
  contentType: string | null;
  isHtmlFallbackTrap: boolean;
  hasValidH1: boolean;
  hasSummaryBlockquote: boolean;
  h2Sections: string[];
  linkCount: number;
  estimatedTokens: number;
  rawPreview: string;
  issues: string[];
  fullFound: boolean;
  fullStatusCode: number | null;
  fullIsHtmlTrap: boolean;
  fullEstimatedTokens: number;
}

export interface JsonLdReport {
  scriptCount: number;
  validCount: number;
  parseErrors: string[];
  types: string[];
  hasOrganizationOrBrand: boolean;
  hasProductOrSoftware: boolean;
  hasFaqOrArticle: boolean;
}

export interface PageExtract {
  url: string;
  finalUrl: string;
  statusCode: number;
  contentType: string | null;
  rawHtmlBytes: number;
  title: string;
  description: string;
  canonical: string;
  lang: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  h1List: string[];
  h2List: string[];
  markdown: string;
  plainTextLength: number;
  wordCount: number;
  estimatedTokens: number;
  signalToNoiseRatio: number;
  top30WordDensity: number;
  isLikelyJsShell: boolean;
  jsShellSignals: string[];
  jsonLd: JsonLdReport;
  internalLinks: string[];
}

export interface CategoryScore {
  category: CheckCategory;
  label: string;
  score: number;
  maxScore: number;
  percentage: number;
}

export type LetterGrade = "A+" | "A" | "B+" | "B" | "C" | "D" | "F";

export interface AuditReport {
  targetUrl: string;
  origin: string;
  domain: string;
  auditedAt: string;
  score: number;
  grade: LetterGrade;
  categories: CategoryScore[];
  checks: AuditCheck[];
  robots: RobotsReport;
  llmsTxt: LlmsTxtReport;
  sitemap: {
    found: boolean;
    url: string | null;
    urlCount: number;
    sampleUrls: string[];
  };
  page: PageExtract;
  discoveredUrls: string[];
  starterLlmsTxt: string;
}

export interface CrawledPageSummary {
  url: string;
  title: string;
  description: string;
  section: "Docs" | "Product" | "Pricing" | "Blog" | "Company" | "Other";
  markdown: string;
  wordCount: number;
  estimatedTokens: number;
  statusCode: number;
  error?: string;
}

export interface WhiteLabelConfig {
  agencyName?: string;
  agencyWebsite?: string;
  clientName?: string;
  accentColor?: string;
}

export interface FixPackOptions {
  trainingBotPolicy?: "allow" | "disallow";
  whiteLabel?: WhiteLabelConfig;
}

export interface FixPackFiles {
  "llms.txt": string;
  "llms-full.txt": string;
  "robots.txt": string;
  "schema.jsonld": string;
  "audit-report.md": string;
  "INSTALL.md": string;
}

export type LicenseTier = "free" | "maker" | "agency";

export interface LicenseStatus {
  valid: boolean;
  tier: LicenseTier;
  maxPages: number;
  whiteLabel: boolean;
  demo?: boolean;
  displayKey?: string;
  message?: string;
}
