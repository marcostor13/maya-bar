import { fetchWithTimeout, type PlaceCandidate } from './prospecting-sources';
import { instagramUrl, whatsappFromLink } from './prospecting-channels';

/** Nominatim y Overpass piden identificarse (política de uso de OSM). */
const OSM_UA = 'MayaCRM/1.0 (+https://mayacrm.site)';
const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
/** Tiempo máximo por servidor: los públicos se saturan y hay que pasar al siguiente. */
const OVERPASS_TIMEOUT_MS = 30_000;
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

/** Caja [sur, oeste, norte, este] que contiene el círculo. */
export function areaBox(area: GeoArea): [number, number, number, number] {
  const km = clampRadius(area.radiusKm);
  const dLat = km / 111.32;
  const dLng = km / (111.32 * Math.cos((area.lat * Math.PI) / 180));
  const r = (n: number) => Math.round(n * 1e5) / 1e5;
  return [
    r(area.lat - dLat),
    r(area.lng - dLng),
    r(area.lat + dLat),
    r(area.lng + dLng),
  ];
}

/**
 * Consulta por caja y sin filtro de nombre: en los servidores públicos el
 * círculo (`around`) con `["name"]` agota el tiempo (medido el 2026-12-09);
 * la caja responde en segundos. El círculo y el nombre se filtran aquí.
 */
export function overpassQuery(tags: string[], area: GeoArea, limit: number) {
  const parts = validOsmTags(tags).map((t) => {
    const [k, v] = t.split('=');
    return `nw["${k}"="${v}"];`;
  });
  return `[out:json][timeout:25][bbox:${areaBox(area).join(',')}];(${parts.join('')});out center tags ${limit};`;
}

interface OsmElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

const CONTACT_TAGS = [
  'website',
  'contact:website',
  'phone',
  'contact:phone',
  'contact:mobile',
  'email',
  'contact:email',
  'contact:instagram',
  'contact:whatsapp',
];
const hasContact = (e: OsmElement) => CONTACT_TAGS.some((k) => !!e.tags?.[k]);

/** Distancia en km de un elemento al centro; sin coordenadas no se descarta. */
function distanceKm(e: OsmElement, area: GeoArea): number {
  const lat = e.lat ?? e.center?.lat;
  const lon = e.lon ?? e.center?.lon;
  if (lat == null || lon == null) return 0;
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat - area.lat) * rad) / 2) ** 2 +
    Math.cos(area.lat * rad) *
      Math.cos(lat * rad) *
      Math.sin(((lon - area.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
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
  // Se pide de más: la caja es mayor que el círculo y hay elementos sin nombre.
  const fetchLimit = Math.min(400, Math.max(150, limit * 3));
  const body = `data=${encodeURIComponent(overpassQuery(tags, area, fetchLimit))}`;
  const radius = clampRadius(area.radiusKm);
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
        OVERPASS_TIMEOUT_MS,
      );
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith('{')) {
        last = `HTTP ${res.status}`;
        continue;
      }
      const json = JSON.parse(text) as {
        elements?: OsmElement[];
        remark?: string;
      };
      const elements = json.elements ?? [];
      // Un 200 con "remark" y sin elementos es una consulta que no terminó.
      if (!elements.length && json.remark) {
        last = json.remark.slice(0, 120);
        continue;
      }
      const near = elements
        .map((e) => ({ e, km: distanceKm(e, area) }))
        .filter((x) => x.km <= radius)
        // Primero los que traen cómo contactarlos; dentro de cada grupo, los más cercanos.
        .sort(
          (a, b) =>
            Number(hasContact(b.e)) - Number(hasContact(a.e)) || a.km - b.km,
        )
        .map((x) => x.e);
      return parseOsmElements(near).slice(0, limit);
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`OpenStreetMap no respondió (${last})`);
}
