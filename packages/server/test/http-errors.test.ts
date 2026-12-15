import { describe, expect, it } from 'vitest';
import { createHttp, describeError, NetworkError } from '../src/images/http.js';

describe('képgyűjtő hálózati hibák', () => {
  it('a hibaüzenet tartalmazza a fetch cause-t', () => {
    const err = new TypeError('fetch failed', {
      cause: { code: 'ENETUNREACH', message: 'connect ENETUNREACH' },
    });
    expect(describeError(err)).toBe('fetch failed: ENETUNREACH connect ENETUNREACH');
  });

  it('a NetworkError üzenete az okot is megmutatja', async () => {
    const http = createHttp({
      delayMs: 0,
      fetchImpl: (async () => {
        throw new TypeError('fetch failed', { cause: { code: 'EAI_AGAIN' } });
      }) as typeof fetch,
    });
    const p = http.bytes('https://example.test/x.png');
    await expect(p).rejects.toBeInstanceOf(NetworkError);
    await expect(p).rejects.toThrow(/EAI_AGAIN/u);
  });
});
