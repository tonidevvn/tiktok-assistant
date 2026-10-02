#!/usr/bin/env node

import { Command } from 'commander';
import dotenv from 'dotenv';
import path from 'path';
import { ClientFactory } from './api/client-factory.js';
import { CSVParser } from './parsers/csv.js';
import { OutputFormatter } from './formatters/output.js';
import { Logger } from './utils/logger.js';

dotenv.config();

const program = new Command();

program
  .name('tikapi-checker')
  .description('Crawl TikTok video statistics using TikAPI')
  .version('1.0.0')
  .requiredOption('-i, --input <file>', 'Input CSV file path')
  .option('-c, --column <name>', 'CSV column name containing URLs', 'url')
  .option('-o, --output <file>', 'Output CSV file path (default: {input-basename}-updated-{timestamp}.csv)')
  .action(async (options) => {
    try {
      // Generate output filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);

      let timestampedOutput;
      if (options.output) {
        // User specified output path
        const ext = path.extname(options.output);
        const basename = path.basename(options.output, ext);
        const dirname = path.dirname(options.output);
        timestampedOutput = path.join(dirname, `${basename}_${timestamp}${ext}`);
      } else {
        // Generate from input filename in output folder
        const inputBasename = path.basename(options.input, path.extname(options.input));
        timestampedOutput = path.join('output', `${inputBasename}-updated-${timestamp}.csv`);
      }

      Logger.info('Starting TikAPI Stats Crawler');
      Logger.info(`Input file: ${options.input}`);
      Logger.info(`URL column: ${options.column}`);
      Logger.info(`Output file: ${timestampedOutput}`);
      console.log('');

      // Parse CSV
      Logger.info('Parsing CSV file...');
      const urls = await CSVParser.parseURLs(options.input, options.column);
      Logger.success(`Found ${urls.length} URLs`);
      console.log('');

      if (urls.length === 0) {
        Logger.warn('No URLs found in CSV file');
        process.exit(0);
      }

      // Initialize API client
      const client = ClientFactory.create();

      // Process URLs sequentially with rate limiting
      // Rate limit: 200 requests/min = 300ms minimum, using 350ms to be safe
      const DELAY_MS = 350;
      const results = [];

      for (let i = 0; i < urls.length; i++) {
        Logger.progress(i + 1, urls.length, urls[i]);
        const result = await client.getVideoStats(urls[i]);
        results.push(result);

        if (result.success) {
          Logger.success(`Views: ${result.stats.playCount.toLocaleString()}`);
        } else {
          Logger.error(`Failed: ${result.error}`);
        }
        console.log('');

        // Delay between requests (except last one)
        if (i < urls.length - 1) {
          await new Promise(resolve => setTimeout(resolve, DELAY_MS));
        }
      }

      // Output results
      OutputFormatter.printResults(results);
      await OutputFormatter.saveToFile(results, timestampedOutput);

      Logger.success('Processing complete!');
    } catch (error) {
      Logger.error(`Fatal error: ${error.message}`);
      process.exit(1);
    }
  });

program.parse();
