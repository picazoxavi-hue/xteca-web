/* Capture regression: the high-intent guides reuse the existing callback, not a new form. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const attribution = require('../script.js');
const guides = [
  ['hipotecas-barcelona.html', 'barcelona'],
  ['como-conseguir-hipoteca-100-sin-ahorros.html', null],
  ['hipoteca-autonomos-documentacion.html', null],
];
const origin = 'https://www.xteca.es';
for (const [file, town] of guides) {
  test(file + ': callback and optional full study, no data in links', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const actions = html.match(/<div class="article-cta-actions">([\s\S]*?)<\/div>/g);
    assert.equal(actions?.length, 1);
    const links = [...actions[0].matchAll(/<a class="article-cta-(call|study)" href="([^"]+)">([^<]+)<\/a>/g)];
    assert.equal(links.length, 2);
    assert.deepEqual(links.map(m => m[1]), ['call', 'study']);
    for (const [, kind, raw, label] of links) {
      const href = raw.replaceAll('&amp;', '&');
      const url = new URL(href, origin);
      assert.equal(url.origin, origin);
      assert.equal(url.pathname, '/estudio/');
      assert.deepEqual([...url.searchParams.keys()].sort(), [
        ...(town ? ['municipio'] : []), ...(kind === 'call' ? ['modo'] : []),
      ].sort());
      assert.equal(url.searchParams.get('municipio'), town);
      assert.equal(url.searchParams.get('modo'), kind === 'call' ? 'llamada' : null);
      assert.equal(label, kind === 'call' ? 'Quiero que me llaméis' : 'Solicitar estudio hipotecario');
      for (const [query, referrer, expected] of [
        ['?utm_source=instagram&income=3000', '', 'instagram'],
        ['', 'https://www.google.es/', 'google'],
        ['?utm_source=unknown&income=3000', '', 'web'],
      ]) {
        const channel = attribution.sourceFrom(query, referrer);
        assert.equal(channel, expected);
        const target = new URL(attribution.internalHref(href, origin + '/' + file + query, channel) || href, origin);
        assert.equal(target.searchParams.get('utm_source'), expected === 'web' ? null : expected);
        assert.equal(target.searchParams.get('municipio'), town);
        assert.equal(target.searchParams.get('modo'), kind === 'call' ? 'llamada' : null);
        assert.equal(target.searchParams.has('income'), false);
      }
    }
    assert.equal(/<form\b/i.test(html), false, 'no independent lead form');
  });
}
test('Barcelona and self-employed guides retain a homepage path independently of rotating blog cards', () => {
  const home = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const editorial = home.match(/<section class="xteca-blog-home" id="blog"[\s\S]*?<\/section>/);
  assert.ok(editorial, 'editorial section exists');
  const durable = home.replace(editorial[0], '');
  assert.match(durable, /href="hipotecas-barcelona\.html"/);
  assert.match(durable, /href="hipoteca-autonomos-documentacion\.html"/);
});
