import { BaseClient } from './base-client.js';

export class TikLiveAPIAdapter extends BaseClient {
  constructor(apiKey) {
    super(apiKey);
    this.baseURL = 'https://api.tikliveapi.com';
  }

  async getVideoStats(videoUrl) {
    try {
      // TikLiveAPI accepts full URL, no ID extraction needed
      const encodedUrl = encodeURIComponent(videoUrl);
      const endpoint = `${this.baseURL}/post-detail/?url=${encodedUrl}`;

      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'X-Api-Key': this.apiKey,
          'accept': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      // TikLiveAPI returns flat structure with snake_case fields
      if (data.id && data.play_count !== undefined) {
        return {
          url: videoUrl,
          videoId: data.id,
          success: true,
          stats: {
            playCount: data.play_count || 0,
            diggCount: data.digg_count || 0,
            commentCount: data.comment_count || 0,
            shareCount: data.share_count || 0
          },
          retrieveTime: new Date().toISOString(),
          error: null
        };
      } else {
        throw new Error('Invalid response format from TikLiveAPI');
      }
    } catch (error) {
      return {
        url: videoUrl,
        success: false,
        stats: null,
        retrieveTime: new Date().toISOString(),
        error: error.message || String(error)
      };
    }
  }
}
