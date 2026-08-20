const { readJson } = require('../utils/io');

class SeedCandidateSource {
  constructor(seedPath) {
    this.seedPath = seedPath;
  }

  async getDailyCandidates(limit) {
    const records = readJson(this.seedPath, []);
    return records.slice(0, limit);
  }
}

module.exports = {
  SeedCandidateSource,
};
