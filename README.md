# TikAPI Stats Checker

Node.js app to crawl TikTok video statistics from a list of URLs with flexible API provider support.

## Features

- Flexible API provider switching (TikAPI or TikLiveAPI)
- Automatic response normalization across providers
- Failed cases exported to separate CSV
- Read TikTok URLs from CSV file with configurable column selection
- Fetch video stats: Views (playCount), Likes (diggCount), Comments (commentCount), Shares (shareCount)
- Sequential processing with automatic retry on failures
- Output to both console and JSON file
- Detailed progress tracking

## Installation

```bash
npm install
```

## Configuration

1. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

2. Configure your API provider in `.env`:
```
API_PROVIDER=tikapi
TIKAPI_KEY=your_tikapi_key_here
TIKLIVEAPI_KEY=your_tikliveapi_key_here
```

**Supported providers:**
- `tikapi` - TikAPI.io (default) - Get key from: https://tikapi.io
- `tikliveapi` - TikLiveAPI - Get key from: https://www.tikliveapi.com

**Note:** Only the API key for your selected provider is required.

## Usage

```bash
node src/cli.js --input urls.csv --column url --output results.json
```

### Options

- `-i, --input <file>` - Input CSV file path (required)
- `-c, --column <name>` - CSV column name containing URLs (default: "url")
- `-o, --output <file>` - Output JSON file path (default: "output/results.json")
- `-r, --retries <number>` - Max retry attempts per URL (default: 3)

### Example

**Input CSV (urls.csv):**
```csv
url,label
https://www.tiktok.com/@user/video/123456789,Video 1
https://www.tiktok.com/@user/video/987654321,Video 2
```

**Command:**
```bash
node src/cli.js --input urls.csv --column url --output results.json
```

**Output JSON structure:**
```json
{
  "generatedAt": "2026-09-16T10:30:00.000Z",
  "totalURLs": 2,
  "successful": 2,
  "failed": 0,
  "results": [
    {
      "url": "https://www.tiktok.com/@user/video/123456789",
      "success": true,
      "stats": {
        "playCount": 1234567,
        "diggCount": 45678,
        "commentCount": 1234,
        "shareCount": 567
      },
      "retrieveTime": "2026-09-16T10:30:05.123Z",
      "error": null
    }
  ]
}
```

## CSV Format

CSV file must have headers. Specify which column contains TikTok URLs using `--column` flag.

Example formats:

**Simple (column: "url"):**
```csv
url
https://www.tiktok.com/@user/video/123
https://www.tiktok.com/@user/video/456
```

**With metadata (column: "tiktok_url"):**
```csv
id,tiktok_url,campaign
1,https://www.tiktok.com/@user/video/123,Campaign A
2,https://www.tiktok.com/@user/video/456,Campaign B
```

## Error Handling

- Failed requests are retried automatically (configurable with `--retries`)
- Exponential backoff between retries
- Failed URLs are included in output with error details
- Processing continues even if individual URLs fail

## Switching API Providers

To switch between API providers, update `API_PROVIDER` in `.env`:

**Using TikAPI (default):**
```
API_PROVIDER=tikapi
TIKAPI_KEY=your_key_here
```

**Using TikLiveAPI:**
```
API_PROVIDER=tikliveapi
TIKLIVEAPI_KEY=your_key_here
```

Both providers return normalized output with the same structure:
- `playCount` - Video views
- `diggCount` - Likes
- `commentCount` - Comments
- `shareCount` - Shares

## Failed Cases Output

When URLs fail to process, a separate CSV file is automatically created:
- Filename: `{output}_failed.csv`
- Contains: URL, error message, timestamp
- Only created when failures occur

## License

MIT
