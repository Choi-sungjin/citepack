#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WRANGLER_TOML="$ROOT_DIR/apps/web/wrangler.toml"

echo "============================================================"
echo "  CitePack — Interactive Day 4 Zero-Capital Deploy Wizard"
echo "============================================================"
echo ""
echo "Before running, make sure you have:"
echo "  1. Created a free Polar.sh account + linked Korean bank (Stripe Connect Express)"
echo "  2. Created 2 one-time products ($29 Maker, $79 Agency) with License Keys benefits"
echo ""

read -r -p "Polar Organization ID (POLAR_ORG_ID, leave blank to keep current): " POLAR_ORG_ID
read -r -p "Polar Maker Benefit ID (POLAR_MAKER_BENEFIT_ID, leave blank to keep): " POLAR_MAKER_BENEFIT_ID
read -r -p "Polar Agency Benefit ID (POLAR_AGENCY_BENEFIT_ID, leave blank to keep): " POLAR_AGENCY_BENEFIT_ID
read -r -p "Polar Maker Checkout URL ($29, leave blank to keep): " POLAR_MAKER_CHECKOUT_URL
read -r -p "Polar Agency Checkout URL ($79, leave blank to keep): " POLAR_AGENCY_CHECKOUT_URL

node -e '
const fs = require("node:fs");
const path = process.argv[1];
let content = fs.readFileSync(path, "utf8");
const pairs = [
  ["POLAR_ORG_ID", process.argv[2]],
  ["POLAR_MAKER_BENEFIT_ID", process.argv[3]],
  ["POLAR_AGENCY_BENEFIT_ID", process.argv[4]],
  ["POLAR_MAKER_CHECKOUT_URL", process.argv[5]],
  ["POLAR_AGENCY_CHECKOUT_URL", process.argv[6]],
];
for (const [k, v] of pairs) {
  if (v && v.trim()) {
    const safe = v.trim().replace(/"/g, "\\\"");
    const re = new RegExp(`^${k}\\s*=\\s*".*"$`, "m");
    content = content.replace(re, `${k} = "${safe}"`);
  }
}
content = content.replace(/^ENABLE_DEV_DEMO\s*=\s*".*"$/m, `ENABLE_DEV_DEMO = "false"`);
fs.writeFileSync(path, content, "utf8");
' "$WRANGLER_TOML" "$POLAR_ORG_ID" "$POLAR_MAKER_BENEFIT_ID" "$POLAR_AGENCY_BENEFIT_ID" "$POLAR_MAKER_CHECKOUT_URL" "$POLAR_AGENCY_CHECKOUT_URL"

echo ""
echo "Updated apps/web/wrangler.toml (ENABLE_DEV_DEMO forced to false for production)."
echo ""
echo "Step 1/4: Checking Cloudflare authentication..."
cd "$ROOT_DIR"
if ! npx wrangler whoami >/dev/null 2>&1; then
  npx wrangler login
fi

echo ""
echo "Step 2/4: Running typecheck, unit tests, and production build..."
npm run typecheck
npm test
npm run build

echo ""
echo "Step 3/4: Deploying CitePack to Cloudflare Workers Free Tier..."
DEPLOY_OUT="$(npm run deploy | tee /dev/tty)"
LIVE_URL="$(echo "$DEPLOY_OUT" | grep -Eo 'https://[a-zA-Z0-9.-]+\.workers\.dev' | head -n 1 || true)"

if [[ -n "$LIVE_URL" ]]; then
  echo ""
  echo "Step 4/4: Dogfooding live deployment ($LIVE_URL) & updating Day 6 outreach deep links..."
  node packages/cli/dist/index.js check "$LIVE_URL" --min-score 95
  CITEPACK_PUBLIC_URL="$LIVE_URL" node scripts/outreach-audit.mjs
  echo ""
  echo "LIVE & VERIFIED: $LIVE_URL"
else
  echo ""
  echo "Deployment finished! Re-run outreach deep links with your live URL:"
  echo "  CITEPACK_PUBLIC_URL=https://<your-live-url> node scripts/outreach-audit.mjs"
fi
