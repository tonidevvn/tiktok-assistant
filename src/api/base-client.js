export class BaseClient {
  constructor(apiKey) {
    if (!apiKey) {
      throw new Error('API key is required');
    }
    this.apiKey = apiKey;
  }

  /**
   * Get video statistics from TikTok URL
   * @param {string} videoUrl - Full TikTok video URL
   * @returns {Promise<Object>} Normalized response with stats
   */
  async getVideoStats(videoUrl) {
    throw new Error('getVideoStats must be implemented by subclass');
  }
}
