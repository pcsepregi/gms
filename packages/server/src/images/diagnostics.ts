import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import { describeError } from './http.js';

export interface ProbeResult {
  target: string;
  ok: boolean;
  ms: number;
  detail: string;
}

const HOSTS = ['api.tcgdex.net', 'assets.tcgdex.net', 'tcgcollector.com'];

async function timed(target: string, fn: () => Promise<string>): Promise<ProbeResult> {
  const t0 = Date.now();
  try {
    const detail = await fn();
    return { target, ok: true, ms: Date.now() - t0, detail };
  } catch (err) {
    return { target, ok: false, ms: Date.now() - t0, detail: describeError(err) };
  }
}

/** Gyors hálózati és írási próba a képgyűjtőhöz: DNS, HTTPS kérés, képmappa írhatósága. */
export async function imageDiagnostics(imagesDir: string): Promise<ProbeResult[]> {
  const probes: Promise<ProbeResult>[] = [];
  for (const host of HOSTS) {
    probes.push(
      timed(`dns ${host}`, async () => {
        const all = await Promise.race([
          dns.lookup(host, { all: true }),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error('DNS időtúllépés')), 8000)),
        ]);
        return all.map((a) => a.address).join(', ');
      }),
      timed(`https ${host}`, async () => {
        const res = await fetch(`https://${host}/`, {
          signal: AbortSignal.timeout(8000),
          headers: { 'user-agent': 'GMS-local-collection-app' },
        });
        await res.body?.cancel();
        return `HTTP ${res.status}`;
      }),
    );
  }
  probes.push(
    timed('képmappa írható', async () => {
      const f = path.join(imagesDir, `.diag-${process.pid}`);
      fs.mkdirSync(imagesDir, { recursive: true });
      fs.writeFileSync(f, 'x');
      fs.rmSync(f);
      return imagesDir;
    }),
  );
  return Promise.all(probes);
}
