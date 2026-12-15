import { NetworkError, SourceError, type Http } from './http.js';
import type { ImageHit, ImageProvider, ImageQuery } from './types.js';

interface PtcgResponse {
  data?: { id: string; images?: { large?: string; small?: string } }[];
}

/** Ennyi ideig nem próbálkozunk újra a forrással, miután hibát adott (a szolgáltatás gyakran napokig 500-at ad). */
const COOLDOWN_MS = 10 * 60 * 1000;

/**
 * Pokémon TCG API: angol nyelvű tartalék a TCGdex mellett (spec 7.2). Csak `en`.
 * Csak tartalék: ha a szolgáltatás hibázik (gyakori 5xx, lassú válasz), nem a kártya hibája,
 * ezért a hiba nem állítja `error`-ra a lapot, a forrást pedig egy időre kihagyjuk.
 */
export class PokemonTcgProvider implements ImageProvider {
  readonly name = 'pokemontcg.io';

  private downUntil = 0;

  constructor(
    private readonly http: Http,
    private readonly now: () => number = Date.now,
  ) {}

  async findImage(card: ImageQuery, languageCode: string): Promise<ImageHit | null> {
    if (languageCode !== 'en' || !card.setCode) return null;
    const number = (card.cardNumber.split('/')[0] ?? '').trim().replace(/^0+(?=\d)/u, '');
    if (!number || /["\\]/u.test(number + card.setCode)) return null;
    const q = `number:"${number}" set.ptcgoCode:"${card.setCode.trim().toUpperCase()}"`;
    if (this.now() < this.downUntil) return null;
    let res: PtcgResponse | null;
    try {
      res = await this.http.json<PtcgResponse>(
        `https://api.pokemontcg.io/v2/cards?pageSize=5&select=id,images&q=${encodeURIComponent(q)}`,
      );
    } catch (err) {
      if (err instanceof SourceError || err instanceof NetworkError) {
        this.downUntil = this.now() + COOLDOWN_MS;
        return null;
      }
      throw err;
    }
    const hit = res?.data?.[0];
    const url = hit?.images?.large ?? hit?.images?.small;
    return hit && url ? { url, source: `https://api.pokemontcg.io/v2/cards/${hit.id}` } : null;
  }
}
