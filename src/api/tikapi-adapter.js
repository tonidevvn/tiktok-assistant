import { Logger } from '../utils/logger.js';
import { BaseClient } from './base-client.js';

export class TikAPIAdapter extends BaseClient {
  constructor(apiKey) {
    super(apiKey);
    this.baseURL = 'https://api.tikapi.io/public/video';
  }

  async resolveShortUrl(url) {
    // Follow redirects for shortened URLs (vt.tiktok.com, vm.tiktok.com)
    if (url.includes('vt.tiktok.com') || url.includes('vm.tiktok.com')) {
      try {
        const response = await fetch(url, {
          method: 'HEAD',
          redirect: 'follow'
        });
        return response.url;
      } catch (error) {
        // If HEAD fails, try GET
        try {
          const response = await fetch(url, {
            method: 'GET',
            redirect: 'follow'
          });
          return response.url;
        } catch (err) {
          throw new Error(`Failed to resolve shortened URL: ${err.message}`);
        }
      }
    }
    return url;
  }

  extractVideoId(url) {
    // Extract video ID from TikTok URL
    // Format: https://www.tiktok.com/@username/video/1234567890123456789
    const match = url.match(/\/video\/(\d+)/);
    if (match && match[1]) {
      return match[1];
    }
    throw new Error(`Invalid TikTok URL format: ${url}`);
  }

  async getVideoStats(videoUrl) {
    try {
      // Resolve shortened URLs first
      const resolvedUrl = await this.resolveShortUrl(videoUrl);
      const videoId = this.extractVideoId(resolvedUrl);

      const response = await fetch(`${this.baseURL}?id=${videoId}`, {
        method: 'GET',
        headers: {
          'X-API-KEY': this.apiKey,
          'accept': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.itemInfo && data.itemInfo.itemStruct) {
        const video = data.itemInfo.itemStruct;
        const stats = video.stats || {};

        return {
          url: videoUrl,
          videoId: videoId,
          success: true,
          stats: {
            playCount: stats.playCount || 0,
            diggCount: stats.diggCount || 0,
            commentCount: stats.commentCount || 0,
            shareCount: stats.shareCount || 0
          },
          retrieveTime: new Date().toISOString(),
          error: null
        };
      } else {
        throw new Error('Invalid response format from TikAPI');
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
