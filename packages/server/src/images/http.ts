/** A képgyűjtő HTTP-kliense: egyszerre egy kérés, a kérések között szünet (spec 7.1). */
import dns from 'node:dns/promises';
import net from 'node:net';

/** Hálózati szintű hiba (nincs kapcsolat, időtúllépés): nincs értelme a további kéréseknek. */
export class NetworkError extends Error {}

/** A forrás hibát adott (5xx, 429). */
export class SourceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Egy IP-cím nem nyilvános-e (loopback, privát, link-local, CGNAT, multicast, nem megadott). */
export function isPrivateAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/iu.exec(address)?.[1];
  const ip = mapped ?? address;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number) as [number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    return (
      l === '::' || l === '::1' || /^f[cd]/u.test(l) || /^fe[89ab]/u.test(l) || l.startsWith('ff')
    );
  }
  return true;
}

/** Csak nyilvános címre mutató http(s) URL engedett (SSRF ellen: helyi szolgáltatások, LAN). */
export async function assertPublicUrl(raw: string): Promise<void> {
  const url = new URL(raw);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SourceError(`${raw}: nem http(s) link`, 400);
  }
  const host = url.hostname.replace(/^\[|\]$/gu, '');
  if (host === 'localhost' || host.endsWith('.localhost')) {
    throw new SourceError(`${raw}: helyi cím nem engedett`, 400);
  }
  const addresses = net.isIP(host)
    ? [host]
    : (await dns.lookup(host, { all: true, verbatim: true })).map((a) => a.address);
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new SourceError(`${raw}: belső hálózati cím nem engedett`, 400);
  }
}

export interface Http {
  /** JSON; `null`, ha a forrás 404-et ad. */
  json<T>(url: string): Promise<T | null>;
  text(url: string, maxBytes?: number): Promise<string | null>;
  bytes(url: string): Promise<Buffer | null>;
}

export interface HttpOptions {
  fetchImpl?: typeof fetch;
  /** Két kérés kezdete között eltelő legkisebb idő. */
  delayMs?: number;
  timeoutMs?: number;
  userAgent?: string;
  /**
   * Belső / helyi címekre mutató URL-ek (és átirányítások) tiltása. Alapból bekapcsolt,
   * kivéve, ha `fetchImpl` van megadva (tesztek).
   */
  blockPrivateHosts?: boolean;
}

const MAX_REDIRECTS = 5;

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export function createHttp(opts: HttpOptions = {}): Http {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const delayMs = opts.delayMs ?? 1000;
  const timeoutMs = opts.timeoutMs ?? 20000;
  const userAgent = opts.userAgent ?? 'GMS-local-collection-app';
  const guard = opts.blockPrivateHosts ?? opts.fetchImpl === undefined;

  let chain: Promise<unknown> = Promise.resolve();
  let lastStart = 0;

  /** Sorba állítja a kérést, hogy egyszerre csak egy fusson, szünettel. */
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = chain.then(async () => {
      const wait = lastStart + delayMs - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastStart = Date.now();
      return task();
    });
    chain = run.catch(() => undefined);
    return run;
  }

  async function get(url: string): Promise<Response | null> {
    return serial(async () => {
      let res: Response;
      let current = url;
      for (let hop = 0; ; hop++) {
        if (guard) {
          try {
            await assertPublicUrl(current);
          } catch (err) {
            if (err instanceof SourceError) throw err;
            throw new NetworkError(`${current}: ${(err as Error).message}`);
          }
        }
        try {
          res = await fetchImpl(current, {
            headers: { 'user-agent': userAgent, accept: '*/*' },
            signal: AbortSignal.timeout(timeoutMs),
            // Kézi átirányítás, hogy minden lépést ellenőrizhessünk.
            redirect: guard ? 'manual' : 'follow',
          });
        } catch (err) {
          throw new NetworkError(`${current}: ${(err as Error).message}`);
        }
        const location = res.headers.get('location');
        if (guard && res.status >= 300 && res.status < 400 && location) {
          await res.body?.cancel();
          if (hop >= MAX_REDIRECTS) throw new SourceError(`${url}: túl sok átirányítás`, 508);
          current = new URL(location, current).toString();
          continue;
        }
        break;
      }
      if (res.status === 404 || res.status === 403) {
        await res.body?.cancel();
        return null;
      }
      if (!res.ok) {
        await res.body?.cancel();
        throw new SourceError(`${url}: HTTP ${res.status}`, res.status);
      }
      return res;
    });
  }

  async function readBody(res: Response, url: string, max: number): Promise<Buffer> {
    try {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > max) throw new SourceError(`${url}: túl nagy válasz`, 413);
      return buf;
    } catch (err) {
      if (err instanceof SourceError) throw err;
      throw new NetworkError(`${url}: ${(err as Error).message}`);
    }
  }

  return {
    async json<T>(url: string) {
      const res = await get(url);
      if (!res) return null;
      const body = await readBody(res, url, 20 * 1024 * 1024);
      try {
        return JSON.parse(body.toString('utf8')) as T;
      } catch {
        throw new SourceError(`${url}: érvénytelen JSON`, 502);
      }
    },
    async text(url, maxBytes = 2 * 1024 * 1024) {
      const res = await get(url);
      return res ? (await readBody(res, url, maxBytes)).toString('utf8') : null;
    },
    async bytes(url) {
      const res = await get(url);
      return res ? readBody(res, url, MAX_IMAGE_BYTES) : null;
    },
  };
}
