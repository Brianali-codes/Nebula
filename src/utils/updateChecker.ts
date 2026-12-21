import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Point this to EITHER:
 * 1) A static JSON file (GitHub Raw, Gist, Cloudflare Pages, Netlify, etc.):
 *    https://raw.githubusercontent.com/<user>/<repo>/main/latest.json
 * 2) The GitHub Releases API (auto-uses your release tag, notes & APK asset):
 *    https://api.github.com/repos/<user>/<repo>/releases/latest
 */
export const UPDATE_FEED_URL =
  'https://raw.githubusercontent.com/Brianali-codes/Nebula/master/latest.json';

const SKIPPED_VERSION_KEY = '@nebula_skipped_update_version_v1';

// Reads directly from app.json so it always stays in sync when you bump versions
export const CURRENT_APP_VERSION: string =
  (require('../../app.json') as { expo?: { version?: string } })?.expo?.version ?? '1.0.0';

export interface AppUpdateInfo {
  latestVersion: string;
  currentVersion: string;
  downloadUrl: string;
  changelog: string[];
  releaseDate?: string;
  forceUpdate?: boolean;
}

/** Returns true if `remote` is strictly newer than `local` (e.g. 1.2.0 > 1.1.0) */
export function isNewerVersion(remote: string, local: string): boolean {
  const clean = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const r = clean(remote);
  const l = clean(local);
  const len = Math.max(r.length, l.length);

  for (let i = 0; i < len; i++) {
    const rv = r[i] ?? 0;
    const lv = l[i] ?? 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

/** Parses Markdown bullet lines (from GitHub Releases) or string arrays into clean bullets */
function parseChangelog(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*•]\s*/, '').replace(/^#+\s*/, '').trim())
      .filter(Boolean);
  }
  return [];
}

export async function skipUpdateVersion(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(SKIPPED_VERSION_KEY, version.replace(/^v/i, ''));
  } catch {
    // Ignore storage errors
  }
}

export async function checkForAppUpdate(
  options: { ignoreSkipped?: boolean } = {}
): Promise<AppUpdateInfo | null> {
  if (!UPDATE_FEED_URL || UPDATE_FEED_URL.includes('YOUR_USERNAME')) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(UPDATE_FEED_URL, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as Record<string, unknown>;

    // Supports both GitHub Releases API (`tag_name`, `body`, `assets`) and custom `latest.json`
    const rawVersion =
      typeof data.version === 'string'
        ? data.version
        : typeof data.tag_name === 'string'
          ? data.tag_name
          : null;

    if (!rawVersion) return null;
    const latestVersion = rawVersion.replace(/^v/i, '').trim();

    if (!isNewerVersion(latestVersion, CURRENT_APP_VERSION)) {
      return null;
    }

    const forceUpdate = Boolean(data.forceUpdate);

    if (!options.ignoreSkipped && !forceUpdate) {
      const skipped = await AsyncStorage.getItem(SKIPPED_VERSION_KEY);
      if (skipped === latestVersion) return null;
    }

    // Prefer direct .apk asset URL if using GitHub Releases API
    let downloadUrl =
      typeof data.downloadUrl === 'string'
        ? data.downloadUrl
        : typeof data.html_url === 'string'
          ? data.html_url
          : '';

    if (!data.downloadUrl && Array.isArray(data.assets)) {
      const apkAsset = (data.assets as { name?: string; browser_download_url?: string }[]).find(
        (a) => typeof a.name === 'string' && a.name.endsWith('.apk') && a.browser_download_url
      );
      if (apkAsset?.browser_download_url) {
        downloadUrl = apkAsset.browser_download_url;
      }
    }

    if (!downloadUrl) return null;

    const changelog = parseChangelog(data.changelog ?? data.body);

    return {
      latestVersion,
      currentVersion: CURRENT_APP_VERSION,
      downloadUrl,
      changelog:
        changelog.length > 0 ? changelog : ['Performance improvements and bug fixes.'],
      releaseDate:
        typeof data.releaseDate === 'string'
          ? data.releaseDate
          : typeof data.published_at === 'string'
            ? data.published_at.slice(0, 10)
            : undefined,
      forceUpdate,
    };
  } catch {
    // Offline or timed out — fail silently
    return null;
  } finally {
    clearTimeout(timeout);
  }
}