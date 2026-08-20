const { withRetry, RateLimiter } = require('../utils/retry');

class AirtableSink {
  constructor(config) {
    this.config = config;
    this.rateLimiter = new RateLimiter();
  }

  isConfigured() {
    return Boolean(this.config.airtableApiKey && this.config.airtableBaseId && this.config.airtableTableName);
  }

  async pushLeads(leads) {
    if (!this.isConfigured() || leads.length === 0) {
      return { pushed: 0, skipped: leads.length, sink: 'airtable_not_configured' };
    }

    let pushed = 0;
    for (let i = 0; i < leads.length; i += 10) {
      const batch = leads.slice(i, i + 10);
      await this.rateLimiter.wait('airtable', this.config.minIntervalMs);

      await withRetry(async () => {
        const url = `https://api.airtable.com/v0/${this.config.airtableBaseId}/${encodeURIComponent(this.config.airtableTableName)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + this.config.airtableApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            records: batch.map((lead) => ({ fields: lead })),
            typecast: true,
          }),
        });

        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Airtable push failed: ${res.status} ${body}`);
        }
      }, { retries: 3, initialDelayMs: 600 });

      pushed += batch.length;
    }

    return { pushed, skipped: 0, sink: 'airtable' };
  }
}

module.exports = {
  AirtableSink,
};
