import crypto from 'node:crypto';

export interface GitHubSyncConfig {
  enabled: boolean;
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  token: string;
}

export interface GitHubSyncStatus {
  enabled: boolean;
  repo: string;
  branch: string;
  path: string;
  lastSyncedAt: string | null;
  lastError: string | null;
}

let cachedSha: string | null = null;
let lastSyncedAt: string | null = null;
let lastError: string | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let latestPendingPayload: string | null = null;
let pushInFlight = false;

function readConfig(): GitHubSyncConfig {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repoFull = (process.env.GITHUB_REPO || 'Sk21gamers/DK-gfx')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = repoFull.split('/').filter(Boolean);
  const owner = parts[0] || '';
  const repo = parts[1] || '';
  const branch = (process.env.GITHUB_BRANCH || 'main').trim() || 'main';
  const filePath = (process.env.GITHUB_DB_PATH || 'data/dkgfx.json').trim().replace(/^\/+/, '') || 'data/dkgfx.json';

  return {
    enabled: Boolean(token && owner && repo),
    owner,
    repo,
    branch,
    filePath,
    token,
  };
}

export function isGitHubSyncEnabled(): boolean {
  return readConfig().enabled;
}

export function getGitHubSyncStatus(): GitHubSyncStatus {
  const cfg = readConfig();
  return {
    enabled: cfg.enabled,
    repo: cfg.enabled ? `${cfg.owner}/${cfg.repo}` : '',
    branch: cfg.branch,
    path: cfg.filePath,
    lastSyncedAt,
    lastError,
  };
}

function buildContentsUrl(cfg: GitHubSyncConfig, withRef = false): string {
  const encodedPath = cfg.filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`;
  return withRef ? `${base}?ref=${encodeURIComponent(cfg.branch)}` : base;
}

function buildHeaders(cfg: GitHubSyncConfig, accept = 'application/vnd.github+json'): Record<string, string> {
  return {
    Accept: accept,
    Authorization: `Bearer ${cfg.token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'dk-gfx-portfolio-sync',
  };
}

async function fetchGitHubFileMetadata(cfg: GitHubSyncConfig): Promise<{ sha: string; contentText: string | null } | null> {
  const url = buildContentsUrl(cfg, true);
  const res = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(cfg),
    signal: AbortSignal.timeout(7000),
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`GitHub read failed (${res.status}): ${text.slice(0, 160)}`);
  }

  const json = (await res.json()) as {
    sha?: string;
    content?: string;
    encoding?: string;
    git_url?: string;
  };
  const sha = typeof json.sha === 'string' ? json.sha : '';
  if (!sha) return null;

  if (typeof json.content === 'string' && json.content.length > 0) {
    const decoded = Buffer.from(json.content.replace(/\n/g, ''), 'base64').toString('utf8');
    return { sha, contentText: decoded };
  }

  // Files larger than 1 MB omit inline base64 content in Contents API; fetch blob directly
  const blobUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/blobs/${encodeURIComponent(sha)}`;
  const blobRes = await fetch(blobUrl, {
    method: 'GET',
    headers: buildHeaders(cfg),
    signal: AbortSignal.timeout(9000),
  });
  if (!blobRes.ok) {
    return { sha, contentText: null };
  }
  const blobJson = (await blobRes.json()) as { content?: string };
  if (typeof blobJson.content === 'string' && blobJson.content.length > 0) {
    const decoded = Buffer.from(blobJson.content.replace(/\n/g, ''), 'base64').toString('utf8');
    return { sha, contentText: decoded };
  }
  return { sha, contentText: null };
}

export async function pullStoreFromGitHub<T>(): Promise<T | null> {
  const cfg = readConfig();
  if (!cfg.enabled) return null;

  try {
    const meta = await fetchGitHubFileMetadata(cfg);
    if (!meta) {
      cachedSha = null;
      lastError = null;
      return null;
    }
    cachedSha = meta.sha;
    if (!meta.contentText) return null;

    const parsed = JSON.parse(meta.contentText) as T;
    lastSyncedAt = new Date().toISOString();
    lastError = null;
    return parsed;
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'GitHub sync pull error';
    console.warn('GitHub DB pull skipped:', lastError);
    return null;
  }
}

async function putGitHubFile(cfg: GitHubSyncConfig, jsonText: string, sha: string | null): Promise<Response> {
  const url = buildContentsUrl(cfg, false);
  const hashTag = crypto.createHash('sha1').update(jsonText).digest('hex').slice(0, 7);
  const body: Record<string, string> = {
    message: `chore: sync portfolio database (${hashTag}) [skip render] [skip ci]`,
    content: Buffer.from(jsonText, 'utf8').toString('base64'),
    branch: cfg.branch,
  };
  if (sha) {
    body.sha = sha;
  }
  return fetch(url, {
    method: 'PUT',
    headers: {
      ...buildHeaders(cfg),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
}

async function flushGitHubPush(): Promise<void> {
  const cfg = readConfig();
  if (!cfg.enabled || pushInFlight) return;
  if (!latestPendingPayload) return;

  pushInFlight = true;
  try {
    while (latestPendingPayload) {
      const payloadToSend = latestPendingPayload;
      latestPendingPayload = null;

      try {
        if (!cachedSha) {
          const remote = await fetchGitHubFileMetadata(cfg).catch(() => null);
          cachedSha = remote?.sha || null;
        }

        let res = await putGitHubFile(cfg, payloadToSend, cachedSha);

        // Retry once on 409 SHA conflict or 422 missing/stale SHA
        if (res.status === 409 || res.status === 422) {
          const fresh = await fetchGitHubFileMetadata(cfg).catch(() => null);
          cachedSha = fresh?.sha || null;
          res = await putGitHubFile(cfg, payloadToSend, cachedSha);
        }

        if (!res.ok) {
          const text = await res.text().catch(() => '');
          lastError = `GitHub save failed (${res.status}): ${text.slice(0, 140)}`;
          console.warn('GitHub DB push error:', lastError);
          continue;
        }

        const result = (await res.json()) as { content?: { sha?: string } };
        if (result?.content?.sha) {
          cachedSha = result.content.sha;
        }
        lastSyncedAt = new Date().toISOString();
        lastError = null;
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'GitHub save request failed';
        console.warn('GitHub DB push exception:', lastError);
      }
    }
  } finally {
    pushInFlight = false;
  }
}

export function scheduleGitHubPush(data: unknown): void {
  const cfg = readConfig();
  if (!cfg.enabled) return;

  try {
    latestPendingPayload = JSON.stringify(data, null, 2);
  } catch {
    return;
  }

  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void flushGitHubPush();
  }, 400);
}
