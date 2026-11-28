import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { CmsBuildClient } from '../src/build-client.js';

describe('CmsBuildClient security containment', () => {
  let tmpRoot: string;
  let cacheDir: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-client-sec-'));
    cacheDir = path.join(tmpRoot, 'cache');
    fs.mkdirSync(cacheDir, { recursive: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('prevents cache path traversal via malicious entry.id or collection', async () => {
    const escapedPath = path.join(tmpRoot, 'escaped.json');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { id: '../../escaped', title: 'Evil', updated_at: '2026-01-01' },
            { id: '01VALIDID123', title: 'Good', updated_at: '2026-01-01' },
          ],
          next_cursor: null,
        }),
      }),
    );

    const client = new CmsBuildClient({
      baseUrl: 'https://cms.example.com',
      cacheDir,
    });

    const entries = await client.fetchAllEntries('posts');
    expect(entries).toHaveLength(2);
    expect(fs.existsSync(escapedPath)).toBe(false);
    expect(fs.existsSync(path.join(cacheDir, 'posts', '01VALIDID123.json'))).toBe(true);
  });
});
