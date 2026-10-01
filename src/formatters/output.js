import fs from 'fs';
import path from 'path';
import { Logger } from '../utils/logger.js';

export class OutputFormatter {
  static printResults(results) {
    console.log('\n' + '='.repeat(60));
    console.log('RESULTS SUMMARY');
    console.log('='.repeat(60));

    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    Logger.info(`Total: ${results.length} | Success: ${successful} | Failed: ${failed}`);
    console.log('');

    results.forEach((result, index) => {
      console.log(`\n[${index + 1}] ${result.url}`);
      if (result.success) {
        console.log(`  Views: ${result.stats.playCount.toLocaleString()}`);
        console.log(`  Likes: ${result.stats.diggCount.toLocaleString()}`);
        console.log(`  Comments: ${result.stats.commentCount.toLocaleString()}`);
        console.log(`  Shares: ${result.stats.shareCount.toLocaleString()}`);
      } else {
        Logger.error(`  Error: ${result.error}`);
      }
    });

    console.log('\n' + '='.repeat(60) + '\n');
  }

  static async saveToFile(results, outputPath) {
    try {
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // CSV format
      const headers = ['URL', 'Video ID', 'View Count', 'Like Count', 'Comment Count', 'Share Count', 'Retrieve Time', 'Status', 'Error'];
      const rows = results.map(result => {
        if (result.success) {
          return [
            result.url,
            result.videoId,
            result.stats.playCount,
            result.stats.diggCount,
            result.stats.commentCount,
            result.stats.shareCount,
            result.retrieveTime,
            'Success',
            ''
          ];
        } else {
          return [
            result.url,
            '',
            '',
            '',
            '',
            '',
            result.retrieveTime,
            'Failed',
            result.error
          ];
        }
      });

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      fs.writeFileSync(outputPath, csvContent, 'utf8');
      Logger.success(`Results saved to: ${outputPath}`);
    } catch (error) {
      Logger.error(`Failed to save file: ${error.message}`);
      throw error;
    }
  }
}
