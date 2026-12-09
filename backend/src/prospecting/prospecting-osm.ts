import { fetchWithTimeout, type PlaceCandidate } from './prospecting-sources';
import { instagramUrl, whatsappFromLink } from './prospecting-channels';

/** Nominatim y Overpass piden identificarse (política de uso de OSM). */
const OSM_UA = 'MayaCRM/1.0 (+https://mayacrm.site)';
const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
export const MAX_RADIUS_KM = 50;
export const DEFAULT_RADIUS_KM = 5;

export interface GeoArea {
  lat: number;
  lng: number;
  radiusKm: number;
  label?: string;
}

export interface GeoPlace {
  label: string;
  lat: number;
  lng: number;
  /** Radio que cubre el lugar (medio lado de su caja), en km. */
  radiusKm: number;
}

const clampRadius = (km: number) =>
  Math.min(MAX_RADIUS_KM, Math.max(0.5, Math.round(km * 10) / 10));

/** Busca lugares por texto en Nominatim (geocodificación gratuita de OSM). */
export async function geocode(query: string, limit = 5): Promise<GeoPlace[]> {
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams(
    { format: 'jsonv2', q: query, limit: String(limit) },
  ).toString()}`;
  const res = await fetchWithTimeout(
    url,
    { headers: { 'User-Agent': OSM_UA, 'Accept-Language': 'es' } },
    15_000,
  );
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const body = (await res.json()) as {
    display_name?: string;
    lat?: string;
    lon?: string;
    boundingbox?: string[];
  }[];
  return (Array.isArray(body) ? body : [])
    .filter((p) => p.display_name && p.lat && p.lon)
    .map((p) => {
      const lat = Number(p.lat);
      const [south, north, west, east] = (p.boundingbox ?? []).map(Number);
      // 1° de latitud ≈ 111 km; la longitud se encoge con el coseno.
      const halfLat = ((north - south) / 2) * 111;
      const halfLng =
        ((east - west) / 2) * 111 * Math.cos((lat * Math.PI) / 180);
      const radius = Math.max(halfLat, halfLng);
      return {
        label: p.display_name as string,
        lat,
        lng: Number(p.lon),
        radiusKm: clampRadius(
          Number.isFinite(radius) && radius > 0 ? radius : DEFAULT_RADIUS_KM,
        ),
      };
    });
}

/** `clave=valor` de OSM con formato seguro para meter en la consulta. */
const TAG_RE = /^[a-z][a-z_:]{1,30}=[a-z0-9_]{1,40}$/;

export function validOsmTags(tags: unknown[]): string[] {
  const out = new Set<string>();
  for (const t of tags) {
    const tag = String(t).trim().toLowerCase();
    if (TAG_RE.test(tag)) out.add(tag);
  }
  return [...out].slice(0, 12);
}

export function overpassQuery(tags: string[], area: GeoArea, limit: number) {
  const around = `(around:${Math.round(clampRadius(area.radiusKm) * 1000)},${area.lat},${area.lng})`;
  const parts = validOsmTags(tags).map((t) => {
    const [k, v] = t.split('=');
    return `nwr${around}["${k}"="${v}"]["name"];`;
  });
  return `[out:json][timeout:40];(${parts.join('')});out center tags ${limit};`;
}

interface OsmElement {
  type?: string;
  id?: number;
  tags?: Record<string, string>;
}

const CATEGORY_KEYS = [
  'amenity',
  'shop',
  'office',
  'healthcare',
  'craft',
  'tourism',
  'leisure',
];

export function parseOsmElements(elements: OsmElement[]): PlaceCandidate[] {
  return elements
    .filter((e) => e.tags?.name && e.type && e.id)
    .map((e) => {
      const t = e.tags as Record<string, string>;
      const street = [t['addr:street'], t['addr:housenumber']]
        .filter(Boolean)
        .join(' ');
      const address = [
        street,
        t['addr:suburb'] || t['addr:district'],
        t['addr:city'],
      ]
        .filter(Boolean)
        .join(', ');
      const phone = t['contact:phone'] || t.phone || t['contact:mobile'];
      const whatsappTag = t['contact:whatsapp'];
      const categoryKey = CATEGORY_KEYS.find((k) => t[k]);
      return {
        placeId: `osm:${e.type}/${e.id}`,
        name: t.name,
        address: address || undefined,
        phone: phone?.split(';')[0].trim() || undefined,
        website: t['contact:website'] || t.website || t.url || undefined,
        email: (t['contact:email'] || t.email)?.toLowerCase() || undefined,
        instagram: instagramUrl(t['contact:instagram']),
        whatsapp: whatsappTag
          ? (whatsappFromLink(whatsappTag) ??
            `+${whatsappTag.replace(/\D/g, '')}`)
          : undefined,
        category: categoryKey ? t[categoryKey].replace(/_/g, ' ') : undefined,
        mapsUrl: `https://www.openstreetmap.org/${e.type}/${e.id}`,
        description: t.description,
        source: 'osm' as const,
      };
    });
}

/** Empresas de OpenStreetMap con esas etiquetas dentro del círculo. */
export async function overpassSearch(
  tags: string[],
  area: GeoArea,
  limit = 120,
): Promise<PlaceCandidate[]> {
  if (!validOsmTags(tags).length) return [];
  const body = `data=${encodeURIComponent(overpassQuery(tags, area, limit))}`;
  let last = 'sin respuesta';
  // Los servidores públicos de Overpass se saturan: se prueba el siguiente.
  for (const mirror of OVERPASS_MIRRORS) {
    try {
      const res = await fetchWithTimeout(
        mirror,
        {
          method: 'POST',
          headers: {
            'User-Agent': OSM_UA,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body,
        },
        50_000,
      );
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith('{')) {
        last = `HTTP ${res.status}`;
        continue;
      }
      const json = JSON.parse(text) as { elements?: OsmElement[] };
      return parseOsmElements(json.elements ?? []);
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`OpenStreetMap no respondió (${last})`);
}
