'use client';

import { useState } from 'react';
import { signOut, useSession } from '@/lib/auth-client';

interface VideoStats {
  playCount: number;
  diggCount: number;
  commentCount: number;
  shareCount: number;
}

interface VideoResult {
  url: string;
  videoId: string;
  success: boolean;
  stats: VideoStats | null;
  retrieveTime: string;
  error: string | null;
}

export default function Home() {
  const [urls, setUrls] = useState('');
  const [results, setResults] = useState<VideoResult[]>([]);
  const [csvData, setCsvData] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const { data: session } = useSession();

  const handleCheck = async () => {
    setError('');
    setResults([]);
    setCsvData('');
    setProgress({ current: 0, total: 0 });

    const urlList = urls
      .split('\n')
      .map(u => u.trim())
      .filter(u => u.length > 0);

    if (urlList.length === 0) {
      setError('Enter at least one URL');
      return;
    }

    setLoading(true);
    setProgress({ current: 0, total: urlList.length });

    try {
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: urlList })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Request failed');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      const allResults: VideoResult[] = [];

      if (reader) {
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const jsonStr = line.slice(6);
              if (jsonStr === '[DONE]') continue;
              try {
                const event = JSON.parse(jsonStr);
                if (event.type === 'progress') {
                  setProgress({ current: event.current, total: event.total });
                } else if (event.type === 'result') {
                  allResults.push(event.data);
                  setResults([...allResults]);
                } else if (event.type === 'complete') {
                  setCsvData(event.csv);
                }
              } catch {}
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
      setProgress({ current: 0, total: 0 });
    }
  };

  const downloadCSV = () => {
    if (!csvData) return;

    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    link.href = url;
    link.download = `tiktok-stats-${timestamp}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const formatNumber = (num: number) => num.toLocaleString();

  const successCount = results.filter(r => r.success).length;
  const failedCount = results.filter(r => !r.success).length;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-900">
      <header className="bg-white dark:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-8 py-4 flex items-center gap-4">
          <img
            src="/uno-logo.svg"
            alt="UNO Media"
            className="h-8 w-auto"
          />
          <div className="h-6 w-px bg-zinc-300 dark:bg-zinc-600" />
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            TikTok Video Stats Checker
          </h1>
          <div className="ml-auto flex items-center gap-3">
            {session?.user?.image ? (
              <img
                src={session.user.image}
                alt={session.user.name || 'User'}
                className="w-8 h-8 rounded-full"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-zinc-300 dark:bg-zinc-600 flex items-center justify-center text-sm font-medium text-zinc-600 dark:text-zinc-300">
                {session?.user?.name?.[0]?.toUpperCase() || '?'}
              </div>
            )}
            <button
              onClick={() => signOut().then(() => window.location.href = '/login')}
              className="p-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              title="Sign Out"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-8">

        <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-md p-6 mb-6">
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
            Enter TikTok URLs (one per line)
          </label>
          <textarea
            className="w-full h-40 p-3 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono text-sm resize-y focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="https://www.tiktok.com/@username/video/1234567890123456789&#10;https://vt.tiktok.com/abc123/"
            value={urls}
            onChange={(e) => setUrls(e.target.value)}
            disabled={loading}
          />
          <div className="mt-4 flex gap-4">
            <button
              onClick={handleCheck}
              disabled={loading}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? 'Checking...' : 'Check URLs'}
            </button>
            {csvData && (
              <button
                onClick={downloadCSV}
                className="px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors cursor-pointer"
              >
                Download CSV
              </button>
            )}
          </div>

          {loading && progress.total > 0 && (
            <div className="mt-4">
              <div className="flex justify-between text-sm text-zinc-600 dark:text-zinc-400 mb-1">
                <span>Checking URLs...</span>
                <span>{progress.current} / {progress.total}</span>
              </div>
              <div className="w-full bg-zinc-200 dark:bg-zinc-700 rounded-full h-2.5">
                <div
                  className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 p-4 rounded-lg mb-6">
            {error}
          </div>
        )}

        {results.length > 0 && (
          <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-md overflow-hidden">
            <div className="p-4 border-b border-zinc-200 dark:border-zinc-700">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Results
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                Total: {results.length} | Success: {successCount} | Failed: {failedCount}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-zinc-100 dark:bg-zinc-700">
                  <tr>
                    <th className="text-left p-3 font-medium text-zinc-700 dark:text-zinc-300">#</th>
                    <th className="text-left p-3 font-medium text-zinc-700 dark:text-zinc-300">URL</th>
                    <th className="text-right p-3 font-medium text-zinc-700 dark:text-zinc-300">Views</th>
                    <th className="text-right p-3 font-medium text-zinc-700 dark:text-zinc-300">Likes</th>
                    <th className="text-right p-3 font-medium text-zinc-700 dark:text-zinc-300">Comments</th>
                    <th className="text-right p-3 font-medium text-zinc-700 dark:text-zinc-300">Shares</th>
                    <th className="text-left p-3 font-medium text-zinc-700 dark:text-zinc-300">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result, index) => (
                    <tr key={index} className="border-t border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700/50">
                      <td className="p-3 text-zinc-600 dark:text-zinc-400">{index + 1}</td>
                      <td className="p-3 max-w-xs truncate">
                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {result.url}
                        </a>
                      </td>
                      {result.success && result.stats ? (
                        <>
                          <td className="p-3 text-right text-zinc-900 dark:text-zinc-100">{formatNumber(result.stats.playCount)}</td>
                          <td className="p-3 text-right text-zinc-900 dark:text-zinc-100">{formatNumber(result.stats.diggCount)}</td>
                          <td className="p-3 text-right text-zinc-900 dark:text-zinc-100">{formatNumber(result.stats.commentCount)}</td>
                          <td className="p-3 text-right text-zinc-900 dark:text-zinc-100">{formatNumber(result.stats.shareCount)}</td>
                          <td className="p-3">
                            <span className="px-2 py-1 text-xs font-medium bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 rounded">
                              Success
                            </span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="p-3 text-right text-zinc-400">-</td>
                          <td className="p-3 text-right text-zinc-400">-</td>
                          <td className="p-3 text-right text-zinc-400">-</td>
                          <td className="p-3 text-right text-zinc-400">-</td>
                          <td className="p-3">
                            <span className="px-2 py-1 text-xs font-medium bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 rounded" title={result.error || ''}>
                              Failed
                            </span>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <footer className="mt-auto bg-white dark:bg-zinc-800 border-t border-zinc-200 dark:border-zinc-700">
        <div className="max-w-6xl mx-auto px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <p>© 2026 UNO Media. All rights reserved.</p>
          <a
            href="mailto:info@unomedia.vn"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Liên hệ hỗ trợ
          </a>
        </div>
      </footer>
    </div>
  );
}
