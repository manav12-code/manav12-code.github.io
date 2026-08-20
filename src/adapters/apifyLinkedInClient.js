const { withRetry, RateLimiter } = require('../utils/retry');
const { daysBetween, toDate } = require('../utils/time');

class ApifyLinkedInClient {
  constructor(config) {
    this.config = config;
    this.rateLimiter = new RateLimiter();
  }

  async getFounderActivity(candidate, lookbackDays) {
    let posts = [];

    if (this.config.token && candidate.linkedin_url) {
      posts = await this.fetchFromApify(candidate.linkedin_url);
    } else {
      posts = Array.isArray(candidate.mock_linkedin_posts) ? candidate.mock_linkedin_posts : [];
    }

    const now = new Date();
    const cutoff = new Date(now.getTime() - lookbackDays * 24 * 60 * 60 * 1000);

    const filtered = posts
      .map((p) => ({
        publishedAt: toDate(p.publishedAt || p.date || p),
      }))
      .filter((p) => p.publishedAt && p.publishedAt >= cutoff)
      .sort((a, b) => a.publishedAt - b.publishedAt);

    let maxGap = 0;
    for (let i = 1; i < filtered.length; i += 1) {
      const gap = daysBetween(filtered[i - 1].publishedAt, filtered[i].publishedAt);
      if (gap !== null && gap > maxGap) {
        maxGap = gap;
      }
    }

    return {
      linkedin_posts_last_90d: filtered.length,
      longest_post_gap_days: maxGap,
      linkedin_source: this.config.token ? 'apify' : 'seed_proxy',
    };
  }

  async fetchFromApify(linkedinUrl) {
    await this.rateLimiter.wait('apify', this.config.minIntervalMs);

    const url = `https://api.apify.com/v2/acts/${this.config.actorId}/run-sync-get-dataset-items?token=${encodeURIComponent(this.config.token)}`;

    const items = await withRetry(async () => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileUrls: [linkedinUrl],
          includePosts: true,
          includeActivity: true,
        }),
      });
      if (!res.ok) throw new Error(`Apify scrape failed: ${res.status}`);
      return res.json();
    });

    const [profile] = Array.isArray(items) ? items : [];
    if (!profile) return [];

    const activityPosts = Array.isArray(profile.posts) ? profile.posts : [];
    return activityPosts.map((post) => ({
      publishedAt: post.postedAt || post.date || post.publishedDate,
    }));
  }
}

module.exports = {
  ApifyLinkedInClient,
};
