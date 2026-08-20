# Daily ICP Leads Agent

This repository now includes a Node.js scheduled agent that finds daily outbound leads matching this ICP:

- US-based B2B SaaS/AI founder profiles (Founder / Co-Founder / CEO)
- ARR **estimated only via proxies** (10-150 employees + bootstrapped-profitable or Seed-Series B)
- Active company site (live pricing page and recent blog/changelog activity in last 90 days)
- Active but inconsistent founder LinkedIn activity (1-8 posts in last 90 days and at least one post gap >21 days)

> ARR is **not verified** and is never fabricated. It is represented only through proxy signals.

## Stack

- Node.js 20
- `fetch` + `cheerio` for web scraping
- Adapter-based clients for Apify, Apollo/Clearbit, Crunchbase/free fallback, and Airtable output sink

## Project structure

- `/src/index.js` — main entrypoint
- `/src/pipeline.js` — candidate enrichment, filtering, scoring, dedupe, outputs
- `/src/adapters/*` — swappable data source/sink adapters
- `/data/seed_companies.json` — seed candidate list (daily pull source)
- `/data/seen_leads.json` — persisted dedupe store
- `/outputs/` — daily CSV and JSON files
- `/logs/runs.log` — daily run stats log
- `/.github/workflows/daily-leads-agent.yml` — scheduled GitHub Actions workflow

## Setup

1. Install dependencies:
   ```bash
   npm ci
   ```
2. Copy environment template:
   ```bash
   cp .env.example .env
   ```
3. Fill `.env` with your API keys.

### Required secrets/env vars

- `APIFY_TOKEN`
- `APIFY_LINKEDIN_ACTOR_ID` (optional override)
- `FIRMOGRAPHICS_PROVIDER` (`apollo` or `clearbit`)
- `APOLLO_API_KEY` (if using Apollo)
- `CLEARBIT_API_KEY` (if using Clearbit)
- `FUNDING_PROVIDER` (`crunchbase` by default)
- `CRUNCHBASE_API_KEY` (optional, free fallback used when missing)
- `AIRTABLE_API_KEY`
- `AIRTABLE_BASE_ID`
- `AIRTABLE_TABLE_NAME`
- `MAX_DAILY_CANDIDATES` (daily cap to control spend)

## Run locally

```bash
npm run run:agent
```

Outputs:
- `outputs/qualified_leads_YYYY-MM-DD.json`
- `outputs/qualified_leads_YYYY-MM-DD.csv`
- `logs/runs.log`

## ICP scoring (1-10)

- Company-stage fit: 0-4
- Founder authority/title fit: 0-3
- Content-gap fit: 0-3

Only leads with score >= 6 are emitted.

## Output schema

Each lead includes:

- `name`
- `title`
- `company`
- `company_url`
- `linkedin_url`
- `employee_count`
- `funding_stage`
- `last_blog_post_date`
- `linkedin_posts_last_90d`
- `longest_post_gap_days`
- `icp_score`
- `score_reason`
- `date_found`

## Scheduling (GitHub Actions)

Workflow: `.github/workflows/daily-leads-agent.yml`

- Cron: `0 13 * * *` (runs daily at 1pm UTC)
- Can also be triggered manually using `workflow_dispatch`
- Uses GitHub Actions Secrets for all API keys (never hardcoded)

## Data source adapters

- Apify adapter: founder post history / activity signal
- Firmographic adapter: Apollo or Clearbit
- Funding adapter: Crunchbase, or free fallback to firmographic proxy when Crunchbase key is unavailable
- Site scraper adapter: pricing-page + blog/changelog recency checks
- Sink adapter: Airtable API push for newly qualified leads
