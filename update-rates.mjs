// Updates rates.json (Toman prices) from public sources. Runs in GitHub Actions on Node 20+.
import fs from 'node:fs';

const FILE = new URL('../rates.json', import.meta.url);
const SPECIAL = {
  g18: 'GOLD_18K_IRR', g24: 'GOLD_24K_IRR', emami: 'COIN_EMAMI_IRR',
  half: 'COIN_HALF_IRR', quarter: 'COIN_QUARTER_IRR', gcoin: 'COIN_GRAMI_IRR',
};
const IRAN = 'https://iran-market.github.io/data/';
const IRAN_CDN = 'https://cdn.jsdelivr.net/gh/iran-market/iran-market.github.io@main/data/';
const SRC = {
  toman: [IRAN + 'latest-toman.json', IRAN_CDN + 'latest-toman.json'],
  rial: [IRAN + 'latest.json', IRAN_CDN + 'latest.json'],
  world: ['https://open.er-api.com/v6/latest/USD'],
  world2: ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'],
};

async function getJson(urls) {
  for (const u of urls) {
    try {
      const r = await fetch(u, { headers: { 'user-agent': 'fx-gold-converter' }, signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.json();
      console.warn('HTTP', r.status, u);
    } catch (e) { console.warn('fetch failed:', u, String(e)); }
  }
  return null;
}

function priceMap(j, div) {
  const arr = Array.isArray(j?.data) ? j.data : Object.values(j?.data || {});
  const m = {};
  for (const it of arr) {
    const p = Number(it?.price);
    if (it?.symbol && p > 0) m[it.symbol] = p / div;
  }
  return m;
}

const round = v => (v >= 1000 ? Math.round(v) : Number(v.toPrecision(4)));
const persianDate = d => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Tehran' }).format(d);

const old = JSON.parse(fs.readFileSync(FILE, 'utf8'));

let src = await getJson(SRC.toman), prices = priceMap(src, 1);
if (!prices.USD_IRR_FREE) { src = await getJson(SRC.rial); prices = priceMap(src, 10); }
if (!prices.USD_IRR_FREE) { console.error('USD price not found; keeping rates.json as is.'); process.exit(1); }
const usd = prices.USD_IRR_FREE;

let world = {};
const w1 = await getJson(SRC.world);
if (w1?.rates) world = w1.rates;
else {
  const w2 = await getJson(SRC.world2);
  if (w2?.usd) world = Object.fromEntries(Object.entries(w2.usd).map(([k, v]) => [k.toUpperCase(), v]));
}

const next = { ...old.rates };
let direct = 0, cross = 0, skipped = [];
for (const id of Object.keys(old.rates)) {
  const code = id.toUpperCase();
  let v, how;
  if (SPECIAL[id]) { v = prices[SPECIAL[id]]; how = 'direct'; }
  else if (prices[code + '_IRR_FREE']) { v = prices[code + '_IRR_FREE']; how = 'direct'; }
  else if (world[code] > 0) { v = usd / world[code]; how = 'cross'; }
  if (!(v > 0) || !Number.isFinite(v)) { skipped.push(id); continue; }
  v = round(v);
  const prev = old.rates[id];
  if (v < prev * 0.2 || v > prev * 5) { console.warn(`Skipping ${id}: ${v} is far from ${prev}`); skipped.push(id); continue; }
  next[id] = v;
  how === 'direct' ? direct++ : cross++;
}
console.log(`updated: ${direct} direct, ${cross} cross-rate, skipped: ${skipped.join(',') || '-'}`);

const t = Date.parse(src?.meta?.published_at);
const when = Number.isFinite(t) ? new Date(t) : new Date();
const changed = Object.keys(next).some(k => next[k] !== old.rates[k]);
const lastTs = old.updated_at ? Date.parse(old.updated_at) : 0;
if (!changed && Date.now() - lastTs < 6 * 3600e3) { console.log('No change.'); process.exit(0); }

fs.writeFileSync(FILE, JSON.stringify({
  date: persianDate(when),
  updated_at: when.toISOString(),
  source: old.source,
  note: old.note,
  rates: next,
}, null, 2) + '\n');
console.log('rates.json written.');
