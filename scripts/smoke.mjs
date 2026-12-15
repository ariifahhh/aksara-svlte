import assert from 'node:assert/strict';

const base = process.argv[2] || 'http://127.0.0.1:5173';
const home = await fetch(base);
assert.equal(home.status, 200);
const html = await home.text();
assert.ok(html.includes('Yang lama,'));
const assets = [...html.matchAll(/(?:href|src)="([^"]+\.(?:css|js))"/g)].map((match) => match[1]);
assert.ok(assets.length > 0);
for (const asset of assets) assert.equal((await fetch(new URL(asset, base))).status, 200, asset);
const collection = await (await fetch(`${base}/api/collection?q=air`)).json();
assert.ok(collection.total > 0);
assert.equal((await (await fetch(`${base}/api/health`)).json()).status, 'ok');
const invalid = await fetch(`${base}/api/answer`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: ' ' })
});
assert.equal(invalid.status, 400);
console.log(JSON.stringify({ site: 'pass', assets: assets.length, collectionMatches: collection.total, validation: 'pass' }));
if (process.argv.includes('--live')) {
  const response = await fetch(`${base}/api/answer`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Apakah maksud peribahasa bagai aur dengan tebing?', topK: 5, extraction: true, lora: false }),
    signal: AbortSignal.timeout(130_000)
  });
  assert.equal(response.status, 200, await response.clone().text());
  const data = await response.json();
  assert.ok(data.answer.length > 0);
  assert.equal(data.sources.length, 5);
  console.log(JSON.stringify({ backend: 'pass', answer: data.answer, latency: data.latency }));
}
