/**
 * A TCGcollector adatainak beolvasása.
 *
 * A Pokémon listaoldalát (pokedex/<sorszám>) a TCGcollector csak valódi böngészőnek adja ki,
 * ezért a lapok listáját a felhasználó böngészője adja át: a „GMS” könyvjelző a megnyitott
 * oldalról kimásolja (`ClipboardPayload`), és a felhasználó beilleszti az appba. A lapok
 * saját oldalai (szettkód, nagyobb kép) és a képek közvetlenül letölthetők.
 */
import { z } from 'zod';

export const PAYLOAD_KIND = 'tcgcollector-pokedex';

export const TC_BASE = 'https://www.tcgcollector.com';
export const cardPageUrl = (id: number) => `${TC_BASE}/cards/${id}`;
/** A Pokémon listaoldala; a TCGcollector a helyes címre irányít. */
export const pokedexPageUrl = (dex: number) => `${TC_BASE}/pokedex/${dex}`;

/** A TCGcollector régiói (a könyvjelző a rövid nevüket küldi). */
export type TcRegion = 'Intl' | 'JP' | 'KR' | 'CN' | 'ID';
export const TC_REGIONS: readonly TcRegion[] = ['Intl', 'JP', 'KR', 'CN', 'ID'];

export interface TcCard {
  /** A TCGcollector lapazonosítója (`/cards/<id>`). */
  id: number;
  /** A lap neve a címből, pl. "Pikachu" vagy "Pikachu ex". */
  name: string;
  setName: string;
  cardNumber: string;
  /** Ismeretlen régió esetén `null` (az ilyen lapot kihagyjuk). */
  region: TcRegion | null;
  regionLabel: string;
  variants: string[];
  image: string | null;
  /** A TCGcollector-gyűjteményben angolul meglévő variánsok (csak a set-könyvjelző adja). */
  ownedVariants?: string[];
}

export interface TcPokedex {
  dex: number;
  /** Az oldalon az összes régió volt-e kiválasztva. */
  allRegions: boolean;
  cards: TcCard[];
}

export class TcParseError extends Error {}

const payloadSchema = z.object({
  gms: z.literal(PAYLOAD_KIND),
  v: z.literal(1),
  dex: z.number().int().positive(),
  allRegions: z.boolean().optional(),
  cards: z
    .array(
      z.object({
        id: z.number().int().positive(),
        title: z.string(),
        region: z.string(),
        variants: z.array(z.string()),
        image: z.string().nullable().optional(),
      }),
    )
    .max(20000),
});

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/giu, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const clean = (s: string) => decodeEntities(s).replace(/\s+/gu, ' ').trim();

/**
 * A lap címe: "Pikachu (Scarlet & Violet 063/198)". A zárójelen belül az utolsó szó a
 * kártyaszám, előtte a szett neve (ami maga is tartalmazhat zárójelet).
 */
export function parseTitle(title: string): { name: string; setName: string; cardNumber: string } {
  const t = clean(title);
  const open = t.indexOf(' (');
  if (open < 0 || !t.endsWith(')')) return { name: t, setName: '', cardNumber: '' };
  const inner = t.slice(open + 2, -1).trim();
  const space = inner.lastIndexOf(' ');
  // „… Promos No. 500”: a „No.” a kártyaszám előtagja, nem a setnév része.
  const setName =
    space < 0
      ? ''
      : inner
          .slice(0, space)
          .trim()
          .replace(/\s+No\.$/u, '');
  return {
    name: t.slice(0, open).trim(),
    setName,
    cardNumber: space < 0 ? inner : inner.slice(space + 1),
  };
}

const toRegion = (label: string): TcRegion | null =>
  TC_REGIONS.find((r) => r.toLowerCase() === label.trim().toLowerCase()) ?? null;

function isTcImage(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'static.tcgcollector.com' ? u.href : null;
  } catch {
    return null;
  }
}

/** A könyvjelző által kimásolt szöveg. Hibás vagy idegen szövegnél `TcParseError`. */
export function parsePayload(text: string): TcPokedex {
  let raw: unknown;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new TcParseError(
      'A beillesztett szöveg nem a GMS könyvjelző eredménye. Kattints a könyvjelzőre a TCGcollector oldalán, és illeszd be újra.',
    );
  }
  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) {
    throw new TcParseError(
      'A beillesztett szöveg nem a GMS könyvjelző eredménye, vagy hiányos. Kattints újra a könyvjelzőre.',
    );
  }
  const p = parsed.data;
  return {
    dex: p.dex,
    allRegions: p.allRegions ?? true,
    cards: p.cards.map((c) => ({
      id: c.id,
      ...parseTitle(c.title),
      region: toRegion(c.region),
      regionLabel: c.region,
      variants: [...new Set(c.variants.map(clean).filter(Boolean))],
      image: isTcImage(c.image),
    })),
  };
}

export interface TcCardPage {
  setName: string | null;
  setCode: string | null;
  cardNumber: string | null;
  /** A legnagyobb elérhető kép a lap oldaláról. */
  image: string | null;
}

/** Egy lap saját oldala (`/cards/<id>`): szett neve, kódja, száma és a nagy kép. */
export function parseCardPage(html: string): TcCardPage {
  const span = (id: string) => {
    const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`, 'u').exec(html);
    const v = m ? clean(m[1]!) : '';
    return v || null;
  };
  const numberBlock =
    /card-info-footer-item-title">\s*Card number\s*<\/div>[\s\S]*?<span[^>]*>([^<]*)<\/span>/u.exec(
      html,
    );
  const mainImg = /<img\b[^>]*fetchpriority="high"[^>]*>/u.exec(html)?.[0] ?? '';
  let image: string | null = null;
  const srcset = /srcset="([^"]*)"/u.exec(mainImg)?.[1];
  if (srcset) {
    const best = srcset
      .split(',')
      .map((part) => {
        const [url, w] = part.trim().split(/\s+/u);
        return { url: isTcImage(url), w: Number.parseInt(w ?? '0', 10) || 0 };
      })
      .filter((x) => x.url)
      .sort((a, b) => b.w - a.w)[0];
    image = best?.url ?? null;
  }
  image ??= isTcImage(/src="([^"]*)"/u.exec(mainImg)?.[1]);
  return {
    setName: span('card-info-footer-item-text-expansion-name'),
    setCode: span('card-info-footer-item-text-expansion-code'),
    cardNumber: numberBlock ? clean(numberBlock[1]!) || null : null,
    image,
  };
}

/**
 * A set oldalának logója: az `og:image` meta. Csak a TCGcollector képtárából fogadja el;
 * ha nincs, vagy más host, `null`.
 */
export function parseSetLogo(html: string): string | null {
  const tag = /<meta\b[^>]*\bproperty=["']og:image["'][^>]*>/iu.exec(html)?.[0];
  const content = tag ? /\bcontent=["']([^"']*)["']/iu.exec(tag)?.[1] : undefined;
  return isTcImage(content?.replaceAll('&amp;', '&'));
}

/** A „GMS” könyvjelző kódja (a böngészőben fut, a TCGcollector Pokémon-oldalán). */
export const BOOKMARKLET_SOURCE = `(()=>{const s=window.tcgcollector&&window.tcgcollector.appState;const m=location.pathname.match(/\\/pokedex\\/(\\d+)/);if(!s||!s.cardIds||!m){alert('GMS: ezt a TCGcollector egyik Pokémon-oldalán használd (Pokédex, pl. tcgcollector.com/pokedex/25).');return}const R={};for(const r of s.tcgRegionDtos||[])R[r.id]=r.shortName;const T=s.idToCardVariantTypeDtoMap||{};const V=s.cardIdToCardVariantTypeIdsMap||{};const G=s.cardIdToTcgRegionIdMap||{};const cards=s.cardIds.map(id=>{const el=document.querySelector('[data-card-id="'+id+'"]');const a=el&&el.querySelector('a[title]');const img=el&&el.querySelector('img.card-image-grid-item-image');return{id:id,title:a?a.title:'',region:R[G[id]]||'',variants:(V[id]||[]).map(v=>T[v]&&T[v].name).filter(Boolean),image:img?img.src:null}});const txt=JSON.stringify({gms:'${PAYLOAD_KIND}',v:1,dex:Number(m[1]),allRegions:s.tcgRegionId===null,cards:cards});const ok=()=>alert('GMS: '+cards.length+' lap kimásolva. Menj vissza az appba, és illeszd be (Cmd+V).');navigator.clipboard.writeText(txt).then(ok,()=>prompt('GMS: másold ki ezt a szöveget (Cmd+C), és illeszd be az appba:',txt))})()`;

export const bookmarkletHref = () => `javascript:${encodeURIComponent(BOOKMARKLET_SOURCE)}`;

/** A set oldalán (sets/<azonosító>/<név>) használt könyvjelző kimenete (MS, Masterset). */
export const SET_PAYLOAD_KIND = 'tcgcollector-set';
export const setPageUrl = (id: number) => `${TC_BASE}/sets/${id}`;

export interface TcSet {
  /** A TCGcollector set-azonosítója (`/sets/<id>/...`). */
  setId: number;
  setName: string;
  /** Az oldalon a nemzetközi (angol) régió volt-e kiválasztva. */
  intl: boolean;
  /** A set logója (a set-oldal `og:image`), ha a könyvjelző elküldte; csak TCGcollector-kép. */
  logoUrl: string | null;
  cards: TcCard[];
}

const setPayloadSchema = z.object({
  gms: z.literal(SET_PAYLOAD_KIND),
  v: z.literal(1),
  setId: z.number().int().positive(),
  setName: z.string().min(1).max(200),
  logo: z.string().max(2000).nullish(),
  cards: z
    .array(payloadSchema.shape.cards.element.extend({ owned: z.array(z.string()).optional() }))
    .max(20000),
});

/** A set-könyvjelző által kimásolt szöveg. Hibás vagy idegen szövegnél `TcParseError`. */
export function parseSetPayload(text: string): TcSet {
  let raw: unknown;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new TcParseError(
      'A beillesztett szöveg nem a GMS set-könyvjelző eredménye. Kattints a könyvjelzőre a TCGcollector set-oldalán, és illeszd be újra.',
    );
  }
  const parsed = setPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    throw new TcParseError(
      'A beillesztett szöveg nem a GMS set-könyvjelző eredménye, vagy hiányos. Kattints újra a könyvjelzőre.',
    );
  }
  const p = parsed.data;
  const cards = p.cards.map((c) => ({
    id: c.id,
    ...parseTitle(c.title),
    region: toRegion(c.region),
    regionLabel: c.region,
    variants: [...new Set(c.variants.map(clean).filter(Boolean))],
    image: isTcImage(c.image),
    ownedVariants: [...new Set((c.owned ?? []).map(clean).filter(Boolean))],
  }));
  return {
    setId: p.setId,
    setName: clean(p.setName),
    intl: cards.length > 0 && cards.every((c) => c.region === 'Intl'),
    logoUrl: isTcImage(p.logo),
    cards,
  };
}

/** A set-oldali „GMS” könyvjelző kódja (a böngészőben fut, a TCGcollector set-oldalán). */
export const SET_BOOKMARKLET_SOURCE = `(()=>{const s=window.tcgcollector&&window.tcgcollector.appState;const m=location.pathname.match(/\\/sets\\/(\\d+)/);if(!s||!s.cardIds||!m){alert('GMS: ezt a TCGcollector egyik set-oldalán használd (Sets, pl. tcgcollector.com/sets/11641/prismatic-evolutions).');return}const R={};for(const r of s.tcgRegionDtos||[])R[r.id]=r.shortName;const T=s.idToCardVariantTypeDtoMap||{};const V=s.cardIdToCardVariantTypeIdsMap||{};const G=s.cardIdToTcgRegionIdMap||{};const O=s.cardIdToCardCollectionCardDtoMap||{};const h=document.querySelector('h1');const lg=document.querySelector('meta[property="og:image"]');const cards=s.cardIds.map(id=>{const el=document.querySelector('[data-card-id="'+id+'"]');const a=el&&el.querySelector('a[title]');const img=el&&el.querySelector('img.card-image-grid-item-image');return{id:id,title:a?a.title:'',region:R[G[id]]||'',variants:(V[id]||[]).map(v=>T[v]&&T[v].name).filter(Boolean),owned:((O[id]&&O[id].entries)||[]).filter(e=>e.cardLanguageId===1&&e.cardCount>0).map(e=>T[e.cardVariantTypeId]&&T[e.cardVariantTypeId].name).filter(Boolean),image:img?img.src:null}});const txt=JSON.stringify({gms:'${SET_PAYLOAD_KIND}',v:1,setId:Number(m[1]),setName:h?h.textContent.trim().replace(/\\s+/g,' '):'',logo:lg?lg.content:null,cards:cards});const ok=()=>alert('GMS: '+cards.length+' lap kimásolva. Menj vissza az appba, és illeszd be (Cmd+V).');navigator.clipboard.writeText(txt).then(ok,()=>prompt('GMS: másold ki ezt a szöveget (Cmd+C), és illeszd be az appba:',txt))})()`;

export const setBookmarkletHref = () => `javascript:${encodeURIComponent(SET_BOOKMARKLET_SOURCE)}`;
