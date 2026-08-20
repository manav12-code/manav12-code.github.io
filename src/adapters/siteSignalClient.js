const cheerio = require('cheerio');
const { withRetry, RateLimiter } = require('../utils/retry');
const { formatDate, toDate, isWithinDays } = require('../utils/time');

class SiteSignalClient {
  constructor(config) {
    this.config = config;
    this.rateLimiter = new RateLimiter();
  }

  async inspect(companyUrl, lookbackDays) {
    if (!companyUrl) {
      return {
        has_live_pricing_page: false,
        last_blog_post_date: null,
        has_recent_activity: false,
        site_source: 'missing_company_url',
      };
    }

    const homeHtml = await this.getHtml(companyUrl).catch(() => null);
    if (!homeHtml) {
      return {
        has_live_pricing_page: false,
        last_blog_post_date: null,
        has_recent_activity: false,
        site_source: 'unreachable_site',
      };
    }

    const $ = cheerio.load(homeHtml);
    const links = $('a[href]')
      .map((_, a) => $(a).attr('href'))
      .get()
      .filter(Boolean);

    const pricingUrl = this.findLikelyUrl(companyUrl, links, ['pricing']);
    const blogUrl = this.findLikelyUrl(companyUrl, links, ['blog', 'changelog', 'updates', 'news']);

    const pricingLive = await this.urlRespondsOk(pricingUrl || `${companyUrl.replace(/\/$/, '')}/pricing`);

    let lastBlogDate = null;
    if (blogUrl) {
      const blogHtml = await this.getHtml(blogUrl).catch(() => null);
      if (blogHtml) {
        lastBlogDate = this.extractLatestDate(blogHtml);
      }
    }

    const hasRecentActivity = lastBlogDate ? isWithinDays(lastBlogDate, lookbackDays) : false;

    return {
      has_live_pricing_page: pricingLive,
      last_blog_post_date: formatDate(lastBlogDate),
      has_recent_activity: hasRecentActivity,
      site_source: 'scrape',
    };
  }

  async getHtml(url) {
    await this.rateLimiter.wait('site', this.config.minIntervalMs);
    return withRetry(async () => {
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      return res.text();
    }, { retries: 2, initialDelayMs: 400 });
  }

  async urlRespondsOk(url) {
    if (!url) return false;
    await this.rateLimiter.wait('site', this.config.minIntervalMs);
    return withRetry(async () => {
      const res = await fetch(url, { method: 'GET', redirect: 'follow' });
      return res.ok;
    }, { retries: 1, initialDelayMs: 250 }).catch(() => false);
  }

  findLikelyUrl(baseUrl, hrefs, needles) {
    for (const href of hrefs) {
      const normalized = href.toLowerCase();
      if (needles.some((needle) => normalized.includes(needle))) {
        try {
          return new URL(href, baseUrl).toString();
        } catch {
          continue;
        }
      }
    }
    return null;
  }

  extractLatestDate(html) {
    const dateMatches = html.match(/\b\d{4}-\d{2}-\d{2}\b/g) || [];
    const monthMatches = html.match(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}\b/gi) || [];
    const all = [...dateMatches, ...monthMatches]
      .map((v) => toDate(v))
      .filter(Boolean)
      .sort((a, b) => b - a);
    return all[0] || null;
  }
}

module.exports = {
  SiteSignalClient,
};
