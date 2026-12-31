import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('product interface exposes all primary TELEPORA engines', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const label of ['Social Engine','Connect Engine','Intelligence Engine','Community Engine','Media Engine','Economy Engine','Identity Engine','Developer Engine','Spatial Engine']) assert.ok(html.includes(label), `missing ${label}`);
});

test('interface labels AI as an unconnected integration rather than a live service', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const js = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(html, /AI services are not connected yet/);
  assert.match(js, /AI integration is not connected in this local build/);
});

test('authentication UI and local API integration are present', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const js = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(html, /id="authForm"/);
  assert.match(js, /\/api\/auth\/\$\{mode/);
  assert.match(js, /\/api\/posts/);
});
