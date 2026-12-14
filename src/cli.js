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
        timestampedOutput = path.join('_output', `${inputBasename}-updated-${timestamp}.csv`);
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

      // Batch processing for safety (100 URLs per batch)
      const BATCH_SIZE = 100;
      const DELAY_MS = 350; // Rate limit: 200 req/min
      const batches = [];
      for (let i = 0; i < urls.length; i += BATCH_SIZE) {
        batches.push(urls.slice(i, i + BATCH_SIZE));
      }

      const needsBatching = urls.length > BATCH_SIZE;
      if (needsBatching) {
        Logger.info(`Large dataset detected. Splitting into ${batches.length} batches of ${BATCH_SIZE} URLs each`);
        console.log('');
      }

      // Process each batch
      const allResults = [];
      const inputBasename = path.basename(options.input, path.extname(options.input));

      for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
        const batch = batches[batchIndex];
        const batchNumber = batchIndex + 1;

        if (needsBatching) {
          Logger.info(`Processing Batch ${batchNumber}/${batches.length} (${batch.length} URLs)`);
          console.log('');
        }

        const batchResults = [];
        for (let i = 0; i < batch.length; i++) {
          const globalIndex = batchIndex * BATCH_SIZE + i + 1;
          Logger.progress(globalIndex, urls.length, batch[i]);
          const result = await client.getVideoStats(batch[i]);
          batchResults.push(result);

          if (result.success) {
            Logger.success(`Views: ${result.stats.playCount.toLocaleString()}`);
          } else {
            Logger.error(`Failed: ${result.error}`);
          }
          console.log('');

          // Delay between requests (except last one in last batch)
          if (!(batchIndex === batches.length - 1 && i === batch.length - 1)) {
            await new Promise(resolve => setTimeout(resolve, DELAY_MS));
          }
        }

        allResults.push(...batchResults);

        // Save batch file if multiple batches (no failed CSV for batches)
        if (needsBatching) {
          const batchOutput = path.join('output', `${inputBasename}-batch-${batchNumber}-${timestamp}.csv`);
          await OutputFormatter.saveToFile(batchResults, batchOutput, false);
          Logger.info(`Batch ${batchNumber} saved`);
          console.log('');
        }
      }

      // Output final results
      OutputFormatter.printResults(allResults);

      if (needsBatching) {
        // Save merged file
        const mergedOutput = path.join('output', `${inputBasename}-merged-${timestamp}.csv`);
        await OutputFormatter.saveToFile(allResults, mergedOutput);
        Logger.success(`All batches merged into: ${mergedOutput}`);
      } else {
        // Single file output
        await OutputFormatter.saveToFile(allResults, timestampedOutput);
      }

      Logger.success('Processing complete!');
    } catch (error) {
      Logger.error(`Fatal error: ${error.message}`);
      process.exit(1);
    }
  });

program.parse();
