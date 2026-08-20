const path = require('path');

const ROOT_DIR = process.cwd();

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

module.exports = {
  rootDir: ROOT_DIR,
  candidateSource: process.env.CANDIDATE_SOURCE || 'seed',
  seedPath: path.resolve(process.env.SEED_PATH || path.join(ROOT_DIR, 'data', 'seed_companies.json')),
  maxDailyCandidates: toInt(process.env.MAX_DAILY_CANDIDATES, 50),
  lookbackDays: toInt(process.env.LOOKBACK_DAYS, 90),
  maxLinkedInPosts: toInt(process.env.MAX_LINKEDIN_POSTS, 8),
  minLinkedInPosts: toInt(process.env.MIN_LINKEDIN_POSTS, 1),
  minGapDays: toInt(process.env.MIN_LINKEDIN_GAP_DAYS, 21),
  outputDir: path.resolve(process.env.OUTPUT_DIR || path.join(ROOT_DIR, 'outputs')),
  logFile: path.resolve(process.env.LOG_FILE || path.join(ROOT_DIR, 'logs', 'runs.log')),
  seenStorePath: path.resolve(process.env.SEEN_STORE_PATH || path.join(ROOT_DIR, 'data', 'seen_leads.json')),
  apify: {
    token: process.env.APIFY_TOKEN,
    actorId: process.env.APIFY_LINKEDIN_ACTOR_ID || 'curious_coder/linkedin-profile-scraper',
    minIntervalMs: toInt(process.env.APIFY_MIN_INTERVAL_MS, 1200),
  },
  firmographics: {
    provider: (process.env.FIRMOGRAPHICS_PROVIDER || 'apollo').toLowerCase(),
    apolloApiKey: process.env.APOLLO_API_KEY,
    clearbitApiKey: process.env.CLEARBIT_API_KEY,
    minIntervalMs: toInt(process.env.FIRMOGRAPHICS_MIN_INTERVAL_MS, 700),
  },
  funding: {
    provider: (process.env.FUNDING_PROVIDER || 'crunchbase').toLowerCase(),
    crunchbaseApiKey: process.env.CRUNCHBASE_API_KEY,
    minIntervalMs: toInt(process.env.FUNDING_MIN_INTERVAL_MS, 700),
  },
  site: {
    minIntervalMs: toInt(process.env.SITE_SCRAPER_MIN_INTERVAL_MS, 500),
  },
  sink: {
    provider: (process.env.OUTPUT_SINK_PROVIDER || 'airtable').toLowerCase(),
    airtableApiKey: process.env.AIRTABLE_API_KEY,
    airtableBaseId: process.env.AIRTABLE_BASE_ID,
    airtableTableName: process.env.AIRTABLE_TABLE_NAME || 'Leads',
    minIntervalMs: toInt(process.env.SINK_MIN_INTERVAL_MS, 350),
  },
};
