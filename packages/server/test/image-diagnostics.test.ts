import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { imageDiagnostics } from '../src/images/diagnostics.js';

describe('képgyűjtő diagnosztika', () => {
  it('minden próbát visszaad, a képmappa írhatóságát is', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gms-diag-'));
    const res = await imageDiagnostics(path.join(dir, 'images'));
    expect(res).toHaveLength(7);
    expect(res.find((r) => r.target === 'képmappa írható')?.ok).toBe(true);
    for (const r of res) expect(typeof r.detail).toBe('string');
  }, 30_000);
});
