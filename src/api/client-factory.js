import { TikAPIAdapter } from './tikapi-adapter.js';
import { TikLiveAPIAdapter } from './tikliveapi-adapter.js';

export class ClientFactory {
  /**
   * Create API client based on environment configuration
   * @returns {BaseClient} Configured API client adapter
   */
  static create() {
    const provider = process.env.API_PROVIDER || 'tikapi';

    // Map providers to their API keys
    const providerConfig = {
      tikapi: {
        key: process.env.TIKAPI_KEY,
        adapter: TikAPIAdapter
      },
      tikliveapi: {
        key: process.env.TIKLIVEAPI_KEY,
        adapter: TikLiveAPIAdapter
      }
    };

    // Validate provider
    if (!providerConfig[provider]) {
      throw new Error(
        `Invalid API_PROVIDER: "${provider}". Must be "tikapi" or "tikliveapi"`
      );
    }

    const config = providerConfig[provider];

    // Validate API key exists
    if (!config.key) {
      throw new Error(
        `Missing API key for provider "${provider}". ` +
        `Set ${provider === 'tikapi' ? 'TIKAPI_KEY' : 'TIKLIVEAPI_KEY'} in .env`
      );
    }

    // Instantiate and return adapter
    return new config.adapter(config.key);
  }
}
