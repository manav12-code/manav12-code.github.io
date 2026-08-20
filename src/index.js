require('dotenv').config();

const config = require('./config');
const { runPipeline } = require('./pipeline');
const { SeedCandidateSource } = require('./adapters/candidateSource');
const { FirmographicClient } = require('./adapters/firmographicClient');
const { FundingClient } = require('./adapters/fundingClient');
const { ApifyLinkedInClient } = require('./adapters/apifyLinkedInClient');
const { SiteSignalClient } = require('./adapters/siteSignalClient');
const { AirtableSink } = require('./adapters/airtableSink');

async function main() {
  const adapters = {
    candidateSource: new SeedCandidateSource(config.seedPath),
    firmographicClient: new FirmographicClient(config.firmographics),
    fundingClient: new FundingClient(config.funding),
    linkedinClient: new ApifyLinkedInClient(config.apify),
    siteClient: new SiteSignalClient(config.site),
    sink: new AirtableSink(config.sink),
  };

  const result = await runPipeline(config, adapters);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Daily lead pipeline failed:', error);
  process.exitCode = 1;
});
