const { withRetry, RateLimiter } = require('../utils/retry');

class FundingClient {
  constructor(config) {
    this.config = config;
    this.rateLimiter = new RateLimiter();
  }

  async confirmFundingStage(candidate, firmographics) {
    if (this.config.provider === 'crunchbase' && this.config.crunchbaseApiKey) {
      return this.fromCrunchbase(candidate, firmographics);
    }

    return {
      funding_stage: firmographics.funding_stage || candidate.funding_stage || null,
      funding_source: 'free_alternative:firmographic_proxy',
    };
  }

  async fromCrunchbase(candidate, firmographics) {
    const domain = this.domainFromUrl(candidate.company_url);
    if (!domain) {
      return {
        funding_stage: firmographics.funding_stage || candidate.funding_stage || null,
        funding_source: 'crunchbase_domain_missing',
      };
    }

    await this.rateLimiter.wait('crunchbase', this.config.minIntervalMs);

    const url = `https://api.crunchbase.com/api/v4/entities/organizations/${encodeURIComponent(domain)}?card_ids=raised_investments&user_key=${encodeURIComponent(this.config.crunchbaseApiKey)}`;

    const data = await withRetry(async () => {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`Crunchbase request failed: ${res.status}`);
      return res.json();
    });

    const roundList = data.cards?.raised_investments || [];
    const latestRound = roundList[0]?.funding_round_identifier?.value || null;

    return {
      funding_stage: latestRound || firmographics.funding_stage || candidate.funding_stage || null,
      funding_source: latestRound ? 'crunchbase' : 'crunchbase_fallback_proxy',
    };
  }

  domainFromUrl(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return null;
    }
  }
}

module.exports = {
  FundingClient,
};
