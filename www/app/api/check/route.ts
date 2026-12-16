import { NextRequest, NextResponse } from 'next/server';

const TIKLIVEAPI_BASE_URL = 'https://api.tikliveapi.com';
const BATCH_SIZE = 10;
const BATCH_DELAY_MS = 3000;

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

interface VideoResult {
  url: string;
  videoId: string;
  success: boolean;
  stats: {
    playCount: number;
    diggCount: number;
    commentCount: number;
    shareCount: number;
  } | null;
  retrieveTime: string;
  error: string | null;
}

async function getVideoStats(videoUrl: string, apiKey: string): Promise<VideoResult> {
  try {
    const encodedUrl = encodeURIComponent(videoUrl);
    const response = await fetch(`${TIKLIVEAPI_BASE_URL}/post-detail/?url=${encodedUrl}`, {
      method: 'GET',
      headers: {
        'X-Api-Key': apiKey,
        'accept': 'application/json'
      }
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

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
      videoId: '',
      success: false,
      stats: null,
      retrieveTime: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const { urls } = await request.json();

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json({ error: 'No URLs provided' }, { status: 400 });
    }

    const apiKey = process.env.TIKLIVEAPI_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'API key not configured' }, { status: 500 });
    }

    const urlList = urls.map((u: string) => u.trim()).filter((u: string) => u.length > 0);
    const total = urlList.length;

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        const results: VideoResult[] = [];
        const cache = new Map<string, VideoResult>();

        const send = (data: object) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        for (let batchStart = 0; batchStart < urlList.length; batchStart += BATCH_SIZE) {
          const batchEnd = Math.min(batchStart + BATCH_SIZE, urlList.length);
          const batch = urlList.slice(batchStart, batchEnd);

          send({ type: 'progress', current: batchStart, total });

          const batchPromises = batch.map(async (url, idx) => {
            const globalIdx = batchStart + idx;
            let result: VideoResult;

            if (cache.has(url)) {
              result = { ...cache.get(url)!, retrieveTime: new Date().toISOString() };
            } else {
              result = await getVideoStats(url, apiKey);
              cache.set(url, result);
            }

            return { globalIdx, result };
          });

          const batchResults = await Promise.all(batchPromises);
          batchResults.sort((a, b) => a.globalIdx - b.globalIdx);

          for (const { result } of batchResults) {
            results.push(result);
            send({ type: 'result', data: result });
          }

          if (batchEnd < urlList.length) {
            await new Promise(resolve => setTimeout(resolve, BATCH_DELAY_MS));
          }
        }

        send({ type: 'progress', current: total, total });
        send({ type: 'complete', csv: generateCSV(results) });
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

function generateCSV(results: VideoResult[]): string {
  const headers = ['URL', 'View Count', 'Like Count', 'Comment Count', 'Share Count', 'Retrieve Time', 'Status', 'Error'];

  const rows = results.map(result => {
    if (result.success && result.stats) {
      return [
        result.url,
        result.stats.playCount.toString(),
        result.stats.diggCount.toString(),
        result.stats.commentCount.toString(),
        result.stats.shareCount.toString(),
        formatTimestamp(result.retrieveTime),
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
        formatTimestamp(result.retrieveTime),
        'Failed',
        result.error || ''
      ];
    }
  });

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  return csvContent;
}
