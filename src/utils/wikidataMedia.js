/**
 * Zero-Backend Wikimedia Commons & Wikidata Photo Resolver
 *
 * Looks up authentic heritage site photography directly in the browser using:
 * 1. Wikidata SPARQL query on Property P1216 (National Heritage List for England number)
 * 2. Fallback to Wikipedia / Wikimedia Commons pageimage lookup by site name
 *
 * Results are cached in memory per List Entry Number so re-opening a station is instant.
 */

import { createSessionCache } from './sessionCache.js';

const mediaCache = createSessionCache('station-media', 120);

function buildCommonsThumbUrl(fileTitle, width = 640) {
  const cleanName = String(fileTitle || '')
    .replace(/^File:/i, '')
    .replace(/^Special:FilePath\//i, '')
    .trim();
  if (!cleanName) return null;
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(cleanName)}?width=${width}`;
}

async function queryWikidataByNhle(listEntry, signal) {
  if (!/^\d+$/.test(String(listEntry))) return null;
  const sparql = `
    SELECT ?item ?itemLabel ?image ?article WHERE {
      ?item wdt:P1216 "${listEntry}".
      OPTIONAL { ?item wdt:P18 ?image. }
      OPTIONAL {
        ?article schema:about ?item ;
                 schema:isPartOf <https://en.wikipedia.org/> .
      }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 1
  `;
  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/sparql-results+json' },
    signal,
  });
  if (!res.ok) return null;
  const data = await res.json();
  const row = data?.results?.bindings?.[0];
  if (!row) return null;

  let thumbUrl = null;
  if (row.image?.value) {
    const raw = row.image.value;
    const match = raw.match(/Special:FilePath\/(.+)$/i);
    if (match) {
      thumbUrl = `${raw}?width=640`;
    } else {
      thumbUrl = buildCommonsThumbUrl(raw.split('/').pop(), 640);
    }
  }

  return {
    thumbUrl,
    wikidataUrl: row.item?.value || null,
    wikipediaUrl: row.article?.value || null,
    label: row.itemLabel?.value || null,
    source: 'Wikidata (P1216) & Wikimedia Commons',
  };
}

async function queryWikipediaFallback(siteName, signal) {
  const cleanQuery = String(siteName || '')
    .replace(/\([^)]*\)/g, '')
    .split(/[:,]/)[0]
    .trim();
  if (!cleanQuery) return null;

  const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    `${cleanQuery} England`
  )}&gsrlimit=1&prop=pageimages|info&inprop=url&pithumbsize=640&format=json&origin=*`;

  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = await res.json();
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  const page = pages[0];
  if (!page || !page.thumbnail?.source) return null;

  return {
    thumbUrl: page.thumbnail.source,
    wikidataUrl: null,
    wikipediaUrl: page.fullurl || null,
    label: page.title || siteName,
    source: 'Wikimedia Commons via Wikipedia',
  };
}

/**
 * Fetch authentic site photography & linked Wikipedia/Wikidata references for an NHLE site.
 */
export async function fetchStationMedia(station, signal) {
  if (!station) return null;
  const cacheKey = `${station.listEntry}::${station.name}`;
  const cached = mediaCache.get(cacheKey);
  if (cached.hit) {
    return cached.value;
  }

  let result = null;
  try {
    result = await queryWikidataByNhle(station.listEntry, signal);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  if (!result || !result.thumbUrl) {
    try {
      const fallback = await queryWikipediaFallback(station.name, signal);
      if (fallback) {
        result = {
          thumbUrl: fallback.thumbUrl,
          wikidataUrl: result?.wikidataUrl || fallback.wikidataUrl,
          wikipediaUrl: result?.wikipediaUrl || fallback.wikipediaUrl,
          label: result?.label || fallback.label,
          source: fallback.source,
        };
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
    }
  }

  mediaCache.set(cacheKey, result);
  return result;
}
