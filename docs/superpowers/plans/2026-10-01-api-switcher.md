# API Switcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add flexible API provider switching between TikAPI and TikLiveAPI with normalized output and environment-based configuration.

**Architecture:** Adapter pattern with factory instantiation. BaseClient defines interface contract, concrete adapters (TikAPIAdapter, TikLiveAPIAdapter) implement provider-specific logic. ClientFactory selects provider based on API_PROVIDER env var. All responses normalized to consistent format.

**Tech Stack:** Node.js (ES modules), native fetch API, dotenv for configuration

---

## File Structure

**Files to Create:**
- `src/api/base-client.js` - Abstract base class defining interface contract
- `src/api/tikliveapi-adapter.js` - TikLiveAPI concrete implementation
- `src/api/client-factory.js` - Factory for provider instantiation

**Files to Modify:**
- `src/api/tikapi.js` → `src/api/tikapi-adapter.js` - Refactor to extend BaseClient
- `src/cli.js:56` - Replace direct instantiation with factory
- `src/formatters/output.js` - Add failed cases CSV export
- `.env:1-2` - Add API_PROVIDER and TIKLIVEAPI_KEY

**Responsibilities:**
- `base-client.js`: Interface contract with abstract getVideoStats method
- `tikapi-adapter.js`: TikAPI implementation, URL resolution, ID extraction, response normalization
- `tikliveapi-adapter.js`: TikLiveAPI implementation, URL encoding, response normalization
- `client-factory.js`: Provider selection, API key validation, adapter instantiation
- `output.js`: Separate CSV output for failed requests

---

## Task 1: Create Base Client Interface

**Files:**
- Create: `src/api/base-client.js`

- [ ] **Step 1: Create abstract base class**

```javascript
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
```

- [ ] **Step 2: Verify file structure**

Run: `ls -la src/api/`

Expected: base-client.js exists

- [ ] **Step 3: Verify syntax**

Run: `node -c src/api/base-client.js`

Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/api/base-client.js
git commit -m "feat: add base client interface for API adapters"
```

---

## Task 2: Refactor TikAPI to Adapter Pattern

**Files:**
- Rename: `src/api/tikapi.js` → `src/api/tikapi-adapter.js`
- Modify: `src/api/tikapi-adapter.js:1-96`

- [ ] **Step 1: Rename file**

Run: `git mv src/api/tikapi.js src/api/tikapi-adapter.js`

Expected: File renamed

- [ ] **Step 2: Update imports and class definition**

Update `src/api/tikapi-adapter.js:1-7`:

```javascript
import { Logger } from '../utils/logger.js';
import { BaseClient } from './base-client.js';

export class TikAPIAdapter extends BaseClient {
  constructor(apiKey) {
    super(apiKey);
    this.baseURL = 'https://api.tikapi.io/public/video';
```

- [ ] **Step 3: Normalize response format**

Update `src/api/tikapi-adapter.js:65-82` to ensure normalized output:

```javascript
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
```

- [ ] **Step 4: Verify syntax**

Run: `node -c src/api/tikapi-adapter.js`

Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/api/tikapi-adapter.js
git commit -m "refactor: convert TikAPIClient to adapter pattern

- Extend BaseClient interface
- Rename TikAPIClient to TikAPIAdapter
- Keep existing logic for URL resolution and ID extraction
- Ensure normalized response format"
```

---

## Task 3: Implement TikLiveAPI Adapter

**Files:**
- Create: `src/api/tikliveapi-adapter.js`

- [ ] **Step 1: Create TikLiveAPI adapter class**

```javascript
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
```

- [ ] **Step 2: Verify syntax**

Run: `node -c src/api/tikliveapi-adapter.js`

Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/api/tikliveapi-adapter.js
git commit -m "feat: add TikLiveAPI adapter implementation

- Implement BaseClient interface
- Handle full URL parameter (no ID extraction needed)
- Normalize snake_case response to camelCase format
- Match normalized output structure"
```

---

## Task 4: Create Client Factory

**Files:**
- Create: `src/api/client-factory.js`

- [ ] **Step 1: Implement factory with provider selection**

```javascript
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
```

- [ ] **Step 2: Verify syntax**

Run: `node -c src/api/client-factory.js`

Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/api/client-factory.js
git commit -m "feat: add client factory for provider selection

- Read API_PROVIDER from environment (default: tikapi)
- Validate provider and API key
- Instantiate correct adapter
- Provide clear error messages for misconfiguration"
```

---

## Task 5: Update CLI to Use Factory

**Files:**
- Modify: `src/cli.js:6,56`

- [ ] **Step 1: Update import statement**

Change line 6 from:
```javascript
import { TikAPIClient } from './api/tikapi.js';
```

To:
```javascript
import { ClientFactory } from './api/client-factory.js';
```

- [ ] **Step 2: Update client instantiation**

Change line 56 from:
```javascript
      const client = new TikAPIClient(process.env.TIKAPI_KEY);
```

To:
```javascript
      const client = ClientFactory.create();
```

- [ ] **Step 3: Remove redundant API key check**

Remove lines 24-29 (validation moved to factory):
```javascript
      // Validate API key
      if (!process.env.TIKAPI_KEY) {
        Logger.error('TIKAPI_KEY not found in environment variables');
        Logger.info('Create a .env file with: TIKAPI_KEY=your_api_key_here');
        process.exit(1);
      }
```

Factory handles validation with provider-aware messages.

- [ ] **Step 4: Verify syntax**

Run: `node -c src/cli.js`

Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/cli.js
git commit -m "refactor: use client factory in CLI

- Replace direct TikAPIClient instantiation with factory
- Remove redundant API key validation
- Factory now handles provider selection and validation"
```

---

## Task 6: Add Environment Configuration

**Files:**
- Modify: `.env:1-2`

- [ ] **Step 1: Add new environment variables**

Update `.env` to:
```
API_PROVIDER=tikapi
TIKAPI_KEY=your_tikapi_key_here
TIKLIVEAPI_KEY=
```

- [ ] **Step 2: Create example file**

Create `.env.example`:
```
API_PROVIDER=tikapi
TIKAPI_KEY=your_tikapi_key_here
TIKLIVEAPI_KEY=your_tikliveapi_key_here
```

- [ ] **Step 3: Verify configuration**

Run: `node -e "require('dotenv').config(); console.log(process.env.API_PROVIDER)"`

Expected: `tikapi`

- [ ] **Step 4: Commit**

```bash
git add .env .env.example
git commit -m "config: add API provider configuration

- Add API_PROVIDER environment variable (default: tikapi)
- Add TIKLIVEAPI_KEY placeholder
- Create .env.example template"
```

---

## Task 7: Add Failed Cases CSV Export

**Files:**
- Modify: `src/formatters/output.js`

- [ ] **Step 1: Read current output.js structure**

Run: `cat src/formatters/output.js`

Expected: See existing printResults and saveToFile methods

- [ ] **Step 2: Add CSV export functionality**

Add new method to OutputFormatter class:

```javascript
  static async saveFailedToCSV(results, outputPath) {
    const failed = results.filter(r => !r.success);
    
    if (failed.length === 0) {
      return null; // No failed cases
    }

    // Generate CSV content
    const headers = ['url', 'error', 'retrieveTime'];
    const rows = failed.map(result => [
      result.url,
      result.error ? `"${result.error.replace(/"/g, '""')}"` : '',
      result.retrieveTime
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    // Determine failed CSV path
    const path = await import('path');
    const ext = path.extname(outputPath);
    const basename = path.basename(outputPath, ext);
    const dirname = path.dirname(outputPath);
    const failedPath = path.join(dirname, `${basename}_failed.csv`);

    // Write file
    const fs = await import('fs/promises');
    await fs.writeFile(failedPath, csvContent, 'utf-8');

    return failedPath;
  }
```

- [ ] **Step 3: Update saveToFile to call CSV export**

Modify existing `saveToFile` method to export failed CSV:

```javascript
  static async saveToFile(results, outputPath) {
    const summary = {
      generatedAt: new Date().toISOString(),
      totalURLs: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results: results
    };

    const fs = await import('fs/promises');
    const path = await import('path');
    
    // Ensure output directory exists
    await fs.mkdir(path.dirname(outputPath), { recursive: true });

    // Save main results
    await fs.writeFile(outputPath, JSON.stringify(summary, null, 2));
    Logger.success(`Results saved to: ${outputPath}`);

    // Save failed cases CSV if any failures
    const failedPath = await this.saveFailedToCSV(results, outputPath);
    if (failedPath) {
      Logger.warn(`Failed cases saved to: ${failedPath}`);
    }
  }
```

- [ ] **Step 4: Verify syntax**

Run: `node -c src/formatters/output.js`

Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/formatters/output.js
git commit -m "feat: add failed cases CSV export

- Create saveFailedToCSV method
- Filter failed results and export to CSV
- CSV includes: url, error, retrieveTime
- Auto-generates filename: {basename}_failed.csv
- Only creates file if failures exist"
```

---

## Task 8: Manual Integration Testing

**Files:**
- Test: All components together

- [ ] **Step 1: Test with TikAPI (default)**

Run: `node src/cli.js --input link-air.csv --column url --output output/test-tikapi.json`

Expected:
- Reads API_PROVIDER=tikapi from .env
- Uses TIKAPI_KEY
- Processes URLs successfully
- Outputs normalized stats: playCount, diggCount, commentCount, shareCount
- No failed CSV if all succeed

- [ ] **Step 2: Verify TikAPI output structure**

Run: `cat output/test-tikapi_*.json | head -30`

Expected JSON structure:
```json
{
  "generatedAt": "2026-10-01T...",
  "totalURLs": N,
  "successful": N,
  "failed": 0,
  "results": [
    {
      "url": "https://...",
      "videoId": "...",
      "success": true,
      "stats": {
        "playCount": 123,
        "diggCount": 456,
        "commentCount": 78,
        "shareCount": 90
      },
      "retrieveTime": "...",
      "error": null
    }
  ]
}
```

- [ ] **Step 3: Switch to TikLiveAPI**

Update `.env`:
```
API_PROVIDER=tikliveapi
```

Run: `node src/cli.js --input link-air.csv --column url --output output/test-tikliveapi.json`

Expected:
- Reads API_PROVIDER=tikliveapi from .env
- Uses TIKLIVEAPI_KEY
- Processes URLs successfully
- Same normalized output format

- [ ] **Step 4: Compare output formats**

Run:
```bash
diff <(cat output/test-tikapi_*.json | jq '.results[0].stats') \
     <(cat output/test-tikliveapi_*.json | jq '.results[0].stats')
```

Expected: Identical stats structure (playCount, diggCount, commentCount, shareCount)

- [ ] **Step 5: Test invalid provider**

Update `.env`:
```
API_PROVIDER=invalid
```

Run: `node src/cli.js --input link-air.csv --column url --output output/test.json`

Expected: Error message "Invalid API_PROVIDER: \"invalid\". Must be \"tikapi\" or \"tikliveapi\""

- [ ] **Step 6: Test missing API key**

Update `.env`:
```
API_PROVIDER=tikliveapi
TIKLIVEAPI_KEY=
```

Run: `node src/cli.js --input link-air.csv --column url --output output/test.json`

Expected: Error message "Missing API key for provider \"tikliveapi\". Set TIKLIVEAPI_KEY in .env"

- [ ] **Step 7: Test failed cases CSV**

Create test CSV with invalid URL:
```bash
echo "url\nhttps://invalid-tiktok-url.com/video/123" > output/test-invalid.csv
```

Run: `node src/cli.js --input output/test-invalid.csv --output output/test-failed.json`

Expected:
- Main JSON shows failed: 1
- Failed CSV created: `output/test-failed_TIMESTAMP_failed.csv`
- CSV contains: url, error message, retrieveTime

- [ ] **Step 8: Verify failed CSV format**

Run: `cat output/test-failed_*_failed.csv`

Expected CSV:
```
url,error,retrieveTime
https://invalid-tiktok-url.com/video/123,"Invalid TikTok URL format: ...",2026-10-01T...
```

- [ ] **Step 9: Restore working configuration**

Update `.env`:
```
API_PROVIDER=tikapi
TIKAPI_KEY=your_tikapi_key_here
TIKLIVEAPI_KEY=
```

- [ ] **Step 10: Final verification**

Run: `node src/cli.js --input link-air.csv --column url --output output/final-test.json`

Expected: Successful execution with TikAPI

- [ ] **Step 11: Commit test results (if desired)**

```bash
git add output/test-*.json output/test-*_failed.csv
git commit -m "test: add integration test results for API switcher"
```

---

## Task 9: Update Documentation

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add API provider configuration section**

Add after line 28 in README.md:

```markdown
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
```

- [ ] **Step 2: Update features section**

Add to Features list (after line 7):

```markdown
- Flexible API provider switching (TikAPI or TikLiveAPI)
- Automatic response normalization across providers
- Failed cases exported to separate CSV
```

- [ ] **Step 3: Add provider switching examples**

Add new section before "## License":

```markdown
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
```

- [ ] **Step 4: Verify markdown syntax**

Run: `npx markdownlint README.md` (if available, otherwise manual review)

Expected: No critical errors

- [ ] **Step 5: Commit documentation**

```bash
git add README.md
git commit -m "docs: update README with API provider switching

- Add API_PROVIDER configuration instructions
- Document supported providers (tikapi, tikliveapi)
- Add provider switching examples
- Document failed cases CSV output
- Update features list"
```

---

## Self-Review Checklist

**Spec Coverage:**
- ✅ Base client interface - Task 1
- ✅ TikAPI adapter refactor - Task 2
- ✅ TikLiveAPI adapter implementation - Task 3
- ✅ Client factory with provider selection - Task 4
- ✅ CLI integration - Task 5
- ✅ Environment configuration - Task 6
- ✅ Failed CSV export - Task 7
- ✅ Response normalization - Tasks 2, 3 (stats transformation)
- ✅ Integration testing - Task 8
- ✅ Documentation - Task 9

**Placeholder Check:**
- No TBD, TODO, or "implement later" found
- All code blocks complete and executable
- All commands have expected outputs
- File paths are exact

**Type Consistency:**
- BaseClient interface: getVideoStats(videoUrl) → returns Promise<Object>
- All adapters implement same interface
- Normalized response structure consistent:
  ```javascript
  {
    url: string,
    videoId: string,
    success: boolean,
    stats: { playCount, diggCount, commentCount, shareCount },
    retrieveTime: ISO string,
    error: string | null
  }
  ```
- Factory returns BaseClient type
- CLI expects getVideoStats method

**Gaps:** None identified. All requirements covered.

---

## Plan Complete

Total tasks: 9
Estimated time: 60-90 minutes
Commit frequency: 1 per task (9 commits)
