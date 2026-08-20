function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry(task, options = {}) {
  const retries = options.retries ?? 3;
  const initialDelayMs = options.initialDelayMs ?? 500;
  const backoffMultiplier = options.backoffMultiplier ?? 2;

  let attempt = 0;
  let delayMs = initialDelayMs;
  let lastError;

  while (attempt <= retries) {
    try {
      return await task(attempt);
    } catch (error) {
      lastError = error;
      if (attempt === retries) {
        throw lastError;
      }
      await sleep(delayMs);
      delayMs *= backoffMultiplier;
      attempt += 1;
    }
  }

  throw lastError;
}

class RateLimiter {
  constructor() {
    this.lastRunByKey = new Map();
  }

  async wait(key, minIntervalMs) {
    if (!minIntervalMs || minIntervalMs <= 0) {
      return;
    }

    const now = Date.now();
    const last = this.lastRunByKey.get(key) || 0;
    const elapsed = now - last;

    if (elapsed < minIntervalMs) {
      await sleep(minIntervalMs - elapsed);
    }

    this.lastRunByKey.set(key, Date.now());
  }
}

module.exports = {
  sleep,
  withRetry,
  RateLimiter,
};
