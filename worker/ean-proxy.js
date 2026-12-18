// Cloudflare Worker: Vermittlungsdienst für DVD-/Blu-ray-Barcodes.
//
// Fragt opengtindb.org (deutsche Produktdatenbank) mit deiner persönlichen Query-ID ab
// und gibt das Ergebnis als JSON zurück, das die Web-App lesen darf (CORS).
// Die Query-ID bleibt geheim im Worker (Secret OPENGTINDB_QUERYID), nicht in der App.
//
// Einrichtung: siehe README.md, Abschnitt „DVD-Barcode-Scan einrichten“.

const CACHE_SECONDS = 60 * 60 * 24 * 30; // Ergebnisse 30 Tage zwischenspeichern (schont das Tageslimit)

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Cache-Control': `public, max-age=${status === 200 ? CACHE_SECONDS : 3600}`,
    },
  });
}

/** opengtindb antwortet in ISO-8859-1/15; Bytes direkt in Zeichen umwandeln. */
function latin1(buffer) {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (const b of bytes) out += b === 0xa4 ? '€' : String.fromCharCode(b);
  return out;
}

/** Antwort im Format „key=value“ je Zeile, Einträge durch „---“ getrennt. */
function parse(text) {
  const fields = {};
  for (const line of text.split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i > 0) {
      const key = line.slice(0, i).trim();
      if (!(key in fields)) fields[key] = line.slice(i + 1).trim();
    }
  }
  return fields;
}

export default {
  async fetch(request, env, ctx) {
    const origin = env.ALLOWED_ORIGIN || '*';
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, OPTIONS' },
      });
    }
    if (request.method !== 'GET') return json({ error: 'Nur GET erlaubt' }, 405, origin);

    const url = new URL(request.url);
    const ean = (url.searchParams.get('ean') || '').replace(/\D/g, '');
    if (!/^\d{8,14}$/.test(ean)) return json({ error: 'Ungültiger Barcode' }, 400, origin);
    if (!env.OPENGTINDB_QUERYID) return json({ error: 'OPENGTINDB_QUERYID fehlt' }, 500, origin);

    // Zwischenspeicher von Cloudflare nutzen
    const cacheKey = new Request(`https://ean-cache.invalid/${ean}`);
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) return json(await cached.json(), cached.status, origin);

    const res = await fetch(`http://opengtindb.org/?ean=${ean}&cmd=query&queryid=${env.OPENGTINDB_QUERYID}`);
    if (!res.ok) return json({ error: `opengtindb: HTTP ${res.status}` }, 502, origin);
    const data = parse(latin1(await res.arrayBuffer()));

    // error=0: gefunden, 1: nicht gefunden, 2: ungültige EAN, 5/6: Query-ID ungültig / Limit erreicht
    let result;
    if (data.error === '0') {
      result = json(
        {
          ean,
          name: data.name || '',
          detailname: data.detailname || '',
          vendor: data.vendor || '',
          maincat: data.maincat || '',
          subcat: data.subcat || '',
        },
        200,
        origin,
      );
    } else if (data.error === '1') {
      result = json({ error: 'Nicht gefunden' }, 404, origin);
    } else {
      return json({ error: `opengtindb error=${data.error}` }, 502, origin);
    }
    ctx.waitUntil(cache.put(cacheKey, result.clone()));
    return result;
  },
};
