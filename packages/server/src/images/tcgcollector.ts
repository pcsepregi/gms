import { keyText } from '@gms/shared';
import type { Db } from '../db/open.js';
import { cardPageUrl } from '../tcgcollector/parse.js';
import { localNumber } from './tcgdex.js';
import type { ImageHit, ImageProvider, ImageQuery } from './types.js';

/** Képkód → TCGcollector régió. A nemzetközi lapnak csak angol képe van. */
const REGION: Record<string, string> = { en: 'Intl', ja: 'JP', ko: 'KR', 'zh-cn': 'CN', id: 'ID' };

const alnum = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * A TCGcollectorból korábban felvett lapok (tcgcollector_card tábla) képei. A listaoldalt
 * az app nem tudja letölteni, ezért csak azok a lapok jöhetnek szóba, amelyek a Pokémon
 * felvételekor bekerültek; így a később kézzel felvett sorok is kaphatnak innen képet.
 */
export class TcgcollectorProvider implements ImageProvider {
  readonly name = 'tcgcollector.com';

  constructor(private readonly db: Db) {}

  async findImage(card: ImageQuery, languageCode: string): Promise<ImageHit | null> {
    const region = REGION[languageCode];
    if (!region) return null;
    const rows = this.db
      .prepare(
        `SELECT tc_id, pokemon, set_name, set_code, card_number, image_url
         FROM tcgcollector_card WHERE region = ? AND image_url IS NOT NULL`,
      )
      .all(region) as {
      tc_id: number;
      pokemon: string;
      set_name: string;
      set_code: string | null;
      card_number: string;
      image_url: string;
    }[];
    const wanted = localNumber(card.cardNumber);
    const code = card.setCode?.trim().toLowerCase() ?? null;
    const hit = rows.find(
      (r) =>
        keyText(r.pokemon) === keyText(card.pokemon) &&
        localNumber(r.card_number) === wanted &&
        ((code !== null && r.set_code?.trim().toLowerCase() === code) ||
          alnum(r.set_name) === alnum(card.setName)),
    );
    return hit ? { url: hit.image_url, source: cardPageUrl(hit.tc_id) } : null;
  }
}
