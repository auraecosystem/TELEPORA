import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('prototype includes all primary product engines', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const label of ['Social Engine','Connect Engine','Intelligence Engine','Community Engine','Media Engine','Economy Engine','Identity Engine','Developer Engine','Spatial Engine']) {
    assert.ok(html.includes(label), `missing ${label}`);
  }
});

test('prototype clearly labels service integrations as demo-only', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const js = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(html, /AI services are not connected yet/);
  assert.match(js, /No AI service was contacted/);
});
