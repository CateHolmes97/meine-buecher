// Vercel-Funktion: GET /api/ean?ean=5051890009920
// Schlägt einen DVD-/Blu-ray-Barcode nach und gibt das Ergebnis für die Web-App frei (CORS).
// Nimmt nur Barcodes an – kein allgemeiner Proxy.
import { lookupEan } from '../lib/lookup.mjs';

// Wer den Dienst aus dem Browser nutzen darf (Komma-getrennt, per Umgebungsvariable änderbar)
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://cateholmes97.github.io,http://localhost:8081')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const DAY = 60 * 60 * 24;

function headers(origin, cacheSeconds) {
  const h = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    Vary: 'Origin',
  };
  if (origin && ALLOWED_ORIGINS.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  // Gefundene Barcodes 30 Tage im Vercel-Zwischenspeicher halten (schont das Tageslimit der Datenbank)
  h['Vercel-CDN-Cache-Control'] = cacheSeconds ? `max-age=${cacheSeconds}` : 'no-store';
  h['Cache-Control'] = cacheSeconds ? 'public, max-age=3600' : 'no-store';
  return h;
}

export default {
  async fetch(request) {
    const origin = request.headers.get('origin');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin, 0) });
    if (request.method !== 'GET') {
      return Response.json({ error: 'Nur GET erlaubt' }, { status: 405, headers: headers(origin, 0) });
    }

    const ean = new URL(request.url).searchParams.get('ean');
    const { status, body } = await lookupEan(ean, { opengtindbQueryId: process.env.OPENGTINDB_QUERYID });
    const cache = status === 200 ? 30 * DAY : status === 404 ? DAY : 0;
    return Response.json(body, { status, headers: headers(origin, cache) });
  },
};
