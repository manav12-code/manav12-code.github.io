const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { runPipeline } = require('../src/pipeline');

function makeTempPaths() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lead-agent-'));
  return {
    root,
    outputDir: path.join(root, 'outputs'),
    logFile: path.join(root, 'logs', 'runs.log'),
    seenStorePath: path.join(root, 'data', 'seen.json'),
  };
}

test('runPipeline outputs qualified leads and updates dedupe store', async () => {
  const paths = makeTempPaths();

  const config = {
    outputDir: paths.outputDir,
    logFile: paths.logFile,
    seenStorePath: paths.seenStorePath,
    maxDailyCandidates: 5,
    lookbackDays: 90,
    minLinkedInPosts: 1,
    maxLinkedInPosts: 8,
    minGapDays: 21,
  };

  const adapters = {
    candidateSource: {
      async getDailyCandidates() {
        return [{
          name: 'Test Founder',
          title: 'Founder',
          company: 'GoodCo',
          company_url: 'https://goodco.test',
          linkedin_url: 'https://linkedin.com/in/testfounder',
          employee_count: 40,
          funding_stage: 'Seed',
          country: 'United States',
        }];
      },
    },
    firmographicClient: { async enrich(candidate) { return candidate; } },
    fundingClient: { async confirmFundingStage() { return { funding_stage: 'Seed' }; } },
    linkedinClient: { async getFounderActivity() { return { linkedin_posts_last_90d: 4, longest_post_gap_days: 28 }; } },
    siteClient: {
      async inspect() {
        return { has_live_pricing_page: true, has_recent_activity: true, last_blog_post_date: '2026-08-01' };
      },
    },
    sink: { async pushLeads() { return { pushed: 1, skipped: 0, sink: 'test' }; } },
  };

  const result = await runPipeline(config, adapters);
  assert.equal(result.qualifiedCount, 1);

  const seenData = JSON.parse(fs.readFileSync(paths.seenStorePath, 'utf8'));
  assert.equal(seenData.keys.length, 1);
  assert.ok(fs.existsSync(path.join(paths.outputDir, `qualified_leads_${result.dateFound}.json`)));
  assert.ok(fs.existsSync(path.join(paths.outputDir, `qualified_leads_${result.dateFound}.csv`)));
});
