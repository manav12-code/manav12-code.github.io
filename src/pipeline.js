const path = require('path');
const { formatDate } = require('./utils/time');
const { readJson, writeJson, appendLine, writeCsv, ensureDir } = require('./utils/io');

const OUTPUT_HEADERS = [
  'name',
  'title',
  'company',
  'company_url',
  'linkedin_url',
  'employee_count',
  'funding_stage',
  'last_blog_post_date',
  'linkedin_posts_last_90d',
  'longest_post_gap_days',
  'icp_score',
  'score_reason',
  'date_found',
];

function isUsBased(country) {
  const value = (country || '').toLowerCase();
  return value.includes('united states') || value === 'us' || value === 'usa';
}

function stageFits(stage = '') {
  const normalized = stage.toLowerCase();
  return ['seed', 'series a', 'series b', 'bootstrapped', 'profitable'].some((token) => normalized.includes(token));
}

function titleFits(title = '') {
  const normalized = title.toLowerCase();
  return ['founder', 'co-founder', 'ceo'].some((token) => normalized.includes(token));
}

function employeeCountFits(count) {
  const n = Number(count);
  return Number.isFinite(n) && n >= 10 && n <= 150;
}

function computeScore(record) {
  let stageScore = 0;
  if (employeeCountFits(record.employee_count)) stageScore += 2;
  if (stageFits(record.funding_stage || '')) stageScore += 2;

  const titleScore = titleFits(record.title) ? 3 : 0;

  let gapScore = 0;
  if (record.linkedin_posts_last_90d >= 1 && record.linkedin_posts_last_90d <= 8) {
    gapScore += 1;
  }
  if (record.longest_post_gap_days > 21) {
    gapScore += 2;
  }

  const total = stageScore + titleScore + gapScore;
  const reason = `ARR proxy only (not verified): employees=${record.employee_count || 'n/a'} + stage=${record.funding_stage || 'n/a'}; title=${record.title}; linkedin_posts_90d=${record.linkedin_posts_last_90d}; max_gap_days=${record.longest_post_gap_days}`;

  return { total, reason };
}

function passesIcp(record, config) {
  const rules = {
    us_based: isUsBased(record.country),
    title_fit: titleFits(record.title),
    employee_fit: employeeCountFits(record.employee_count),
    stage_fit: stageFits(record.funding_stage || ''),
    active_site: Boolean(record.has_live_pricing_page && record.has_recent_activity),
    linkedin_post_count_fit:
      record.linkedin_posts_last_90d >= config.minLinkedInPosts && record.linkedin_posts_last_90d <= config.maxLinkedInPosts,
    linkedin_gap_fit: record.longest_post_gap_days > config.minGapDays,
  };

  const failedRules = Object.entries(rules)
    .filter(([, passed]) => !passed)
    .map(([key]) => key);

  return {
    passed: failedRules.length === 0,
    failedRules,
  };
}

function toOutputRow(candidate, enriched, score, dateFound) {
  return {
    name: candidate.name || '',
    title: candidate.title || '',
    company: candidate.company || '',
    company_url: candidate.company_url || '',
    linkedin_url: candidate.linkedin_url || '',
    employee_count: enriched.employee_count || '',
    funding_stage: enriched.funding_stage || '',
    last_blog_post_date: enriched.last_blog_post_date || '',
    linkedin_posts_last_90d: enriched.linkedin_posts_last_90d,
    longest_post_gap_days: enriched.longest_post_gap_days,
    icp_score: score.total,
    score_reason: score.reason,
    date_found: dateFound,
  };
}

function leadKey(lead) {
  return `${lead.linkedin_url || ''}::${lead.company_url || lead.company}`.toLowerCase();
}

async function runPipeline(config, adapters) {
  ensureDir(config.outputDir);
  ensureDir(path.dirname(config.logFile));

  const dateFound = formatDate(new Date());
  const candidates = await adapters.candidateSource.getDailyCandidates(config.maxDailyCandidates);

  const seen = readJson(config.seenStorePath, { keys: [] });
  const seenSet = new Set(seen.keys || []);

  const filteredOutStats = {};
  const qualified = [];

  for (const candidate of candidates) {
    let firmographics;
    let funding;
    let founder;
    let site;
    try {
      firmographics = await adapters.firmographicClient.enrich(candidate);
      funding = await adapters.fundingClient.confirmFundingStage(candidate, firmographics);
      founder = await adapters.linkedinClient.getFounderActivity(candidate, config.lookbackDays);
      site = await adapters.siteClient.inspect(candidate.company_url, config.lookbackDays);
    } catch (error) {
      filteredOutStats.enrichment_error = (filteredOutStats.enrichment_error || 0) + 1;
      continue;
    }

    const enriched = {
      ...firmographics,
      ...funding,
      ...founder,
      ...site,
      title: candidate.title,
    };

    const icp = passesIcp(enriched, config);

    if (!icp.passed) {
      for (const reason of icp.failedRules) {
        filteredOutStats[reason] = (filteredOutStats[reason] || 0) + 1;
      }
      continue;
    }

    const score = computeScore({ ...candidate, ...enriched });
    if (score.total < 6) {
      filteredOutStats.score_below_6 = (filteredOutStats.score_below_6 || 0) + 1;
      continue;
    }

    const row = toOutputRow(candidate, enriched, score, dateFound);
    const key = leadKey(row);
    if (seenSet.has(key)) {
      filteredOutStats.duplicate = (filteredOutStats.duplicate || 0) + 1;
      continue;
    }

    seenSet.add(key);
    qualified.push(row);
  }

  const jsonPath = path.join(config.outputDir, `qualified_leads_${dateFound}.json`);
  const csvPath = path.join(config.outputDir, `qualified_leads_${dateFound}.csv`);
  writeJson(jsonPath, qualified);
  writeCsv(csvPath, qualified, OUTPUT_HEADERS);

  writeJson(config.seenStorePath, { keys: [...seenSet] });

  const sinkResult = await adapters.sink.pushLeads(qualified);

  appendLine(
    config.logFile,
    JSON.stringify({
      date: dateFound,
      candidates_pulled: candidates.length,
      filtered_out: filteredOutStats,
      qualified_count: qualified.length,
      sink: sinkResult,
    })
  );

  return {
    dateFound,
    candidatesPulled: candidates.length,
    qualifiedCount: qualified.length,
    filteredOutStats,
    outputs: { jsonPath, csvPath },
    sinkResult,
  };
}

module.exports = {
  runPipeline,
};
