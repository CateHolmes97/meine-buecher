// Barcode (EAN) → Produktname. Quellen:
//  1. UPCitemdb (kostenlos, ohne Schlüssel, ca. 100 Abfragen/Tag)
//  2. opengtindb.org (optional, nur wenn OPENGTINDB_QUERYID gesetzt ist)
//
// Liefert { status, body }: 200 gefunden, 404 unbekannt, 400 ungültig, 429 Tageslimit, 502 Quelle gestört.

/** EAN-13 (oder UPC-A mit 12 Stellen) inkl. Prüfziffer prüfen. */
export function cleanEan(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length === 12 ? `0${digits}` : digits;
}

export function isValidEan(ean) {
  if (!/^\d{13}$/.test(ean)) return false;
  const sum = [...ean.slice(0, 12)].reduce((acc, c, i) => acc + Number(c) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(ean[12]);
}

async function fromUpcItemDb(ean, fetchFn) {
  const res = await fetchFn(`https://api.upcitemdb.com/prod/trial/lookup?upc=${ean}`, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 429) return { status: 429 };
  if (res.status === 404 || res.status === 400) return { status: 404 };
  if (!res.ok) return { status: 502, error: `UPCitemdb: HTTP ${res.status}` };
  const data = await res.json();
  const item = data.items?.[0];
  if (!item?.title) return { status: 404 };
  return { status: 200, product: { name: item.title, detailname: '', brand: item.brand || '', source: 'upcitemdb' } };
}

/** opengtindb antwortet in ISO-8859-1/15 mit „key=value“-Zeilen. */
function parseOpenGtinDb(buffer) {
  let text = '';
  for (const b of new Uint8Array(buffer)) text += b === 0xa4 ? '€' : String.fromCharCode(b);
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

async function fromOpenGtinDb(ean, queryId, fetchFn) {
  const res = await fetchFn(`http://opengtindb.org/?ean=${ean}&cmd=query&queryid=${encodeURIComponent(queryId)}`);
  if (!res.ok) return { status: 502, error: `opengtindb: HTTP ${res.status}` };
  const data = parseOpenGtinDb(await res.arrayBuffer());
  if (data.error === '0' && (data.name || data.detailname)) {
    return {
      status: 200,
      product: { name: data.name || '', detailname: data.detailname || '', brand: data.vendor || '', source: 'opengtindb' },
    };
  }
  if (data.error === '1') return { status: 404 };
  if (data.error === '6') return { status: 429 };
  return { status: 502, error: `opengtindb: error=${data.error}` };
}

export async function lookupEan(rawEan, { opengtindbQueryId, fetchFn = fetch } = {}) {
  const ean = cleanEan(rawEan);
  if (!isValidEan(ean)) return { status: 400, body: { error: 'Ungültiger Barcode' } };

  const results = [];
  try {
    results.push(await fromUpcItemDb(ean, fetchFn));
  } catch (e) {
    results.push({ status: 502, error: `UPCitemdb: ${e.message}` });
  }
  if (results[0].status !== 200 && opengtindbQueryId) {
    try {
      results.push(await fromOpenGtinDb(ean, opengtindbQueryId, fetchFn));
    } catch (e) {
      results.push({ status: 502, error: `opengtindb: ${e.message}` });
    }
  }

  const found = results.find((r) => r.status === 200);
  if (found) return { status: 200, body: { ean, ...found.product } };
  // Nicht gefunden hat Vorrang vor Limit/Störung, wenn mindestens eine Quelle sicher „unbekannt“ sagt
  if (results.some((r) => r.status === 404)) return { status: 404, body: { ean, error: 'Nicht gefunden' } };
  if (results.some((r) => r.status === 429)) return { status: 429, body: { ean, error: 'Tageslimit erreicht' } };
  return { status: 502, body: { ean, error: results.map((r) => r.error).filter(Boolean).join('; ') || 'Quelle gestört' } };
}
