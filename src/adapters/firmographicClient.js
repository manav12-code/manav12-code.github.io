const { withRetry, RateLimiter } = require('../utils/retry');

class FirmographicClient {
  constructor(config) {
    this.config = config;
    this.rateLimiter = new RateLimiter();
  }

  async enrich(candidate) {
    if (this.config.provider === 'clearbit') {
      return this.enrichWithClearbit(candidate);
    }

    if (this.config.provider === 'apollo') {
      return this.enrichWithApollo(candidate);
    }

    return this.fallback(candidate, 'unsupported_provider');
  }

  async enrichWithApollo(candidate) {
    if (!this.config.apolloApiKey || !candidate.company_url) {
      return this.fallback(candidate, 'apollo_unavailable');
    }

    const domain = this.domainFromUrl(candidate.company_url);
    if (!domain) return this.fallback(candidate, 'apollo_domain_missing');

    await this.rateLimiter.wait('apollo', this.config.minIntervalMs);

    const url = `https://api.apollo.io/api/v1/organizations/enrich?domain=${encodeURIComponent(domain)}&api_key=${encodeURIComponent(this.config.apolloApiKey)}`;

    const data = await withRetry(async () => {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`Apollo enrich failed: ${res.status}`);
      return res.json();
    });

    const organization = data.organization || {};
    return {
      employee_count: organization.estimated_num_employees ?? candidate.employee_count ?? null,
      funding_stage: organization.latest_funding_stage ?? candidate.funding_stage ?? null,
      industry_tags: organization.industry || candidate.industry_tags || null,
      country: organization.country || candidate.country || null,
      firmographic_source: 'apollo',
    };
  }

  async enrichWithClearbit(candidate) {
    if (!this.config.clearbitApiKey || !candidate.company_url) {
      return this.fallback(candidate, 'clearbit_unavailable');
    }

    const domain = this.domainFromUrl(candidate.company_url);
    if (!domain) return this.fallback(candidate, 'clearbit_domain_missing');

    await this.rateLimiter.wait('clearbit', this.config.minIntervalMs);

    const url = `https://company.clearbit.com/v2/companies/find?domain=${encodeURIComponent(domain)}`;

    const data = await withRetry(async () => {
      const res = await fetch(url, {
        headers: {
          Authorization: 'Bearer ' + this.config.clearbitApiKey,
          Accept: 'application/json',
        },
      });
      if (!res.ok) throw new Error(`Clearbit enrich failed: ${res.status}`);
      return res.json();
    });

    return {
      employee_count: data.metrics?.employees ?? candidate.employee_count ?? null,
      funding_stage: data.category?.sector ?? candidate.funding_stage ?? null,
      industry_tags: data.category?.industry || candidate.industry_tags || null,
      country: data.geo?.country || candidate.country || null,
      firmographic_source: 'clearbit',
    };
  }

  fallback(candidate, reason) {
    return {
      employee_count: candidate.employee_count ?? null,
      funding_stage: candidate.funding_stage ?? null,
      industry_tags: candidate.industry_tags || null,
      country: candidate.country || null,
      firmographic_source: `seed_proxy:${reason}`,
    };
  }

  domainFromUrl(url) {
    try {
      const parsed = new URL(url);
      return parsed.hostname.replace(/^www\./, '');
    } catch {
      return null;
    }
  }
}

module.exports = {
  FirmographicClient,
};
