# `citepack` CLI

Deterministic AI Search Readiness (GEO/AEO) & `llms.txt` Auditor and Fix Pack Generator.

## Free CI Gate (`check`)

Run 15 deterministic technical checks against any public URL and fail CI if your score drops below your threshold:

```bash
npx citepack check https://yoursite.com --min-score 85
```

### GitHub Actions Example (`.github/workflows/citepack.yml`)

```yaml
name: AI Search Readiness Gate
on:
  push:
    branches: [main]
  schedule:
    - cron: "0 9 * * 1"

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - name: Run CitePack AI Search Readiness Check
        run: npx citepack check https://yoursite.com --min-score 85
```

## Multi-Page Fix Pack Generation (`generate`)

Requires a one-time CitePack Maker (\$29) or Agency (\$79) license key from Polar.sh:

```bash
npx citepack generate https://yoursite.com \
  --key "$CITEPACK_LICENSE_KEY" \
  --org "$POLAR_ORG_ID" \
  --out ./public \
  --max-pages 50 \
  --training-bots allow
```

Generates 6 ready-to-deploy files: `llms.txt`, `llms-full.txt`, `robots.txt`, `schema.jsonld`, `audit-report.md`, and `INSTALL.md`.
