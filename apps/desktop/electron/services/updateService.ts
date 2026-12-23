import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  isNewerVersion,
  type AppUpdateInfo,
  type DownloadProgress,
  type DownloadResult,
} from '@codeshelf/shared';

export interface GitHubAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

export interface GitHubRelease {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  assets?: GitHubAsset[];
}

function selectAssetForPlatform(assets: GitHubAsset[], platform: NodeJS.Platform): GitHubAsset | undefined {
  if (platform === 'win32') {
    return (
      assets.find((a) => a.name.toLowerCase().includes('setup') && a.name.endsWith('.exe')) ||
      assets.find((a) => a.name.endsWith('.exe'))
    );
  }
  if (platform === 'darwin') {
    return (
      assets.find((a) => a.name.endsWith('.dmg')) ||
      assets.find((a) => a.name.endsWith('.zip'))
    );
  }
  return (
    assets.find((a) => a.name.endsWith('.AppImage')) ||
    assets.find((a) => a.name.endsWith('.deb')) ||
    assets.find((a) => a.name.endsWith('.rpm'))
  );
}

export async function checkForUpdates(currentVersion: string): Promise<AppUpdateInfo> {
  const endpoint = new URL('https://api.github.com/repos/sagarkrjha/codeshelf/releases/latest');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'User-Agent': 'CodeShelf-Desktop-App',
        Accept: 'application/vnd.github.v3+json',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.status === 200) {
      const release = (await res.json()) as GitHubRelease;
      const latestTag = release.tag_name || '';
      const latestVersion = latestTag.replace(/^v/i, '');
      const hasUpdate = isNewerVersion(latestVersion, currentVersion);

      const assets: GitHubAsset[] = (release.assets || []).map((a) => ({
        name: a.name,
        browser_download_url: a.browser_download_url,
        size: a.size,
      }));

      const setupAsset = selectAssetForPlatform(assets, process.platform);

      return {
        currentVersion,
        latestVersion,
        latestTag,
        hasUpdate,
        releaseName: release.name || latestTag,
        releaseNotes: release.body || 'No release notes provided for this version.',
        publishedAt: release.published_at || new Date().toISOString(),
        releaseUrl: release.html_url || 'https://github.com/sagarkrjha/codeshelf/releases',
        downloadUrl: setupAsset ? setupAsset.browser_download_url : (release.html_url || ''),
        assets,
      };
    } else {
      return {
        currentVersion,
        latestVersion: currentVersion,
        latestTag: 'v' + currentVersion,
        hasUpdate: false,
        releaseName: 'Up to Date',
        releaseNotes:
          res.status === 404
            ? 'No published releases found on GitHub. You are running the newest local build.'
            : `GitHub check returned status ${res.status}.`,
        publishedAt: new Date().toISOString(),
        releaseUrl: 'https://github.com/sagarkrjha/codeshelf/releases',
        assets: [],
      };
    }
  } catch (err: unknown) {
    clearTimeout(timer);
    const error = err as { name?: string; message?: string };
    const isTimeout = error?.name === 'AbortError';
    return {
      currentVersion,
      latestVersion: currentVersion,
      latestTag: 'v' + currentVersion,
      hasUpdate: false,
      releaseName: isTimeout ? 'Connection Timeout' : 'Connection Offline',
      releaseNotes: isTimeout
        ? 'Update check timed out.'
        : `Could not connect to GitHub release server: ${error?.message || 'Check your network connection.'}`,
      publishedAt: new Date().toISOString(),
      releaseUrl: 'https://github.com/sagarkrjha/codeshelf/releases',
      assets: [],
    };
  }
}

const ALLOWED_UPDATE_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'api.github.com',
]);

function validateUpdateDownloadUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Refusing non-HTTPS update URL: ${parsed.protocol}`);
  }
  if (!ALLOWED_UPDATE_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Refusing update URL from disallowed host: ${parsed.hostname}`);
  }
  return parsed;
}

function sanitizeDownloadFilename(rawName?: string): string {
  const base = path.basename(rawName || 'CodeShelf-Update.exe').replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!base || base === '.' || base === '..') {
    throw new Error('Invalid update filename.');
  }
  return base;
}

export async function downloadUpdateFile(
  rawUrl: string,
  fileName?: string,
  onProgress?: (progress: DownloadProgress) => void,
  expectedSha256?: string
): Promise<DownloadResult> {
  const downloadsDir = path.resolve(app.getPath('downloads'));
  const safeName = sanitizeDownloadFilename(fileName);
  const targetPath = path.resolve(downloadsDir, safeName);
  const rel = path.relative(downloadsDir, targetPath);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Update target path escapes downloads directory.');
  }

  let currentUrl = validateUpdateDownloadUrl(rawUrl);
  let response: Response | null = null;
  for (let redirects = 0; redirects < 5; redirects++) {
    const res = await fetch(currentUrl, {
      headers: {
        'User-Agent': 'CodeShelf-Desktop-App',
      },
      redirect: 'manual',
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Update redirect missing Location header.');
      currentUrl = validateUpdateDownloadUrl(new URL(location, currentUrl).href);
      continue;
    }
    response = res;
    break;
  }

  if (!response) {
    throw new Error('Too many redirects while downloading update.');
  }

  if (!response.ok) {
    throw new Error(`Download failed with status ${response.status}`);
  }

  const total = parseInt(response.headers.get('content-length') || '0', 10);
  let downloaded = 0;

  const outStream = fs.createWriteStream(targetPath);
  const hasher = expectedSha256 ? crypto.createHash('sha256') : null;
  const reader = response.body?.getReader();
  if (!reader) {
    outStream.close();
    throw new Error('Response body reader unavailable');
  }

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        const buf = Buffer.from(value);
        downloaded += buf.length;
        if (hasher) hasher.update(buf);
        outStream.write(buf);
        if (onProgress && total > 0) {
          onProgress({
            percent: Math.min(100, Math.round((downloaded / total) * 100)),
            downloaded,
            total,
          });
        }
      }
    }
    await new Promise<void>((resolve, reject) => {
      outStream.end(() => resolve());
      outStream.on('error', reject);
    });
    if (hasher && expectedSha256) {
      const actual = hasher.digest('hex');
      if (actual.toLowerCase() !== expectedSha256.trim().toLowerCase()) {
        fs.unlinkSync(targetPath);
        throw new Error(`Update checksum mismatch (expected ${expectedSha256}, got ${actual}).`);
      }
    }
    return { success: true, filePath: targetPath, fileName: safeName };
  } catch (err) {
    outStream.close();
    try {
      fs.unlinkSync(targetPath);
    } catch (unlinkErr) {
      console.warn('[CodeShelf Desktop] Failed to remove partial update download:', targetPath, unlinkErr);
    }
    throw err;
  }
}

const ALLOWED_INSTALLER_EXTENSIONS: Record<string, readonly string[]> = {
  win32: ['.exe', '.msi'],
  darwin: ['.dmg', '.pkg'],
  linux: ['.appimage', '.deb', '.rpm'],
};

export async function quitAndInstallUpdate(filePath: string): Promise<boolean> {
  if (!filePath || typeof filePath !== 'string' || !fs.existsSync(filePath)) {
    return false;
  }
  const resolvedTarget = fs.realpathSync(path.resolve(filePath));
  if (!fs.statSync(resolvedTarget).isFile()) {
    return false;
  }

  const ext = path.extname(resolvedTarget).toLowerCase();
  const allowed = ALLOWED_INSTALLER_EXTENSIONS[process.platform] ?? ALLOWED_INSTALLER_EXTENSIONS.linux!;
  if (!allowed.includes(ext)) {
    console.warn('[CodeShelf Desktop] Refusing to launch update with disallowed extension:', ext);
    return false;
  }

  const { spawn } = await import('node:child_process');

  if (process.platform === 'win32') {
    // On Windows, NSIS installers accept /S for silent install or standard execution
    // Spawn detached so installer continues running after app exits
    const child = spawn(resolvedTarget, ['/S'], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
  } else if (process.platform === 'darwin') {
    // On macOS, open the installer/dmg
    const child = spawn('open', [resolvedTarget], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
  } else {
    // Linux: AppImage is executable directly; DEB/RPM should be opened via system package handler
    if (ext === '.appimage') {
      try {
        fs.chmodSync(resolvedTarget, 0o755);
      } catch (chmodErr) {
        console.warn('[CodeShelf Desktop] Failed to mark AppImage executable:', resolvedTarget, chmodErr);
      }
      const child = spawn(resolvedTarget, [], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else {
      const child = spawn('xdg-open', [resolvedTarget], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }
  }

  // Gracefully terminate the current application to let the installer update files
  setTimeout(() => {
    app.quit();
  }, 300);

  return true;
}

