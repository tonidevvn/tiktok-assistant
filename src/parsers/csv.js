import fs from 'fs';
import { parse } from 'csv-parse';

export class CSVParser {
  static async parseURLs(filePath, columnName = 'url') {
    return new Promise((resolve, reject) => {
      const urls = [];

      fs.createReadStream(filePath)
        .pipe(parse({
          columns: true,
          skip_empty_lines: true,
          trim: true
        }))
        .on('data', (row) => {
          if (row[columnName]) {
            urls.push(row[columnName]);
          }
        })
        .on('end', () => {
          resolve(urls);
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }
}
