/* Local-route browser QA: no live requests, CAPTCHA, form submissions or personal data. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://www.xteca.es';
const guides = [
  ['hipotecas-barcelona.html', 'barcelona'],
  ['como-conseguir-hipoteca-100-sin-ahorros.html', null],
  ['hipoteca-autonomos-documentacion.html', null],
];
const sources = [
  { query: '?utm_source=instagram&income=3000', referrer: undefined, channel: 'instagram' },
  { query: '?income=3000', referrer: 'https://www.google.es/', channel: 'google' },
];
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.json':'application/json','.ico':'image/x-icon','.woff2':'font/woff2' };
async function fits(page) {
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(size[0] <= size[1]+1, 'overflow ' + JSON.stringify(size));
}
async function control(page, selector, width) {
  const el = page.locator(selector);
  assert.ok(await el.isVisible(), selector);
  await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox();
  assert.ok(b && b.x >= -1 && b.x+b.width <= width+1 && b.height >= 44, selector+' tap target '+JSON.stringify(b));
  return el;
}
function target(url, town, mode, channel) {
  assert.equal(url.origin, origin);
  assert.equal(url.pathname, '/estudio/');
  assert.equal(url.searchParams.get('municipio'), town);
  assert.equal(url.searchParams.get('modo'), mode);
  assert.equal(url.searchParams.get('utm_source'), channel);
  assert.equal(url.searchParams.has('income'), false);
}
async function screenshot(page,label) {
  if(process.env.XTECA_SCREENSHOTS !== '1') return;
  const buffer=await page.screenshot({type:'jpeg',quality:40});
  console.log('XTECA_SCREENSHOT '+label+' '+buffer.toString('base64'));
}
(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    for(const width of [375,390,1280]) {
      const ctx = await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:width<600,hasTouch:width<600,locale:'es-ES',serviceWorkers:'block'});
      let unsafe=0;
      const errors=[];
      await ctx.route('**/*',async route=>{
        const req=route.request(), url=new URL(req.url());
        if(req.method()!=='GET'){unsafe++;return route.abort();}
        if(url.origin!==origin) return route.abort();
        let file=decodeURIComponent(url.pathname).replace(/^\/+/, '');
        if(!file || file.endsWith('/')) file+='index.html';
        const absolute=path.resolve(root,file);
        assert.ok(absolute.startsWith(root+path.sep), 'Ruta fuera del repositorio');
        try {
          const content=await fs.readFile(absolute);
          return route.fulfill({status:200,contentType:mime[path.extname(absolute)]||'application/octet-stream',body:content});
        } catch(e) { if(e.code!=='ENOENT' && e.code!=='EISDIR') throw e; return route.fulfill({status:404,body:'Not found'}); }
      });
      const page=await ctx.newPage();
      page.on('pageerror',err=>errors.push(err.message));
      for(const [selector, destination] of [
        ['#servicios a[href*="hipoteca-autonomos-documentacion.html"]','hipoteca-autonomos-documentacion.html'],
        ['#guias-locales p a[href*="hipotecas-barcelona.html"]','hipotecas-barcelona.html'],
      ]) {
        await page.goto(origin+'/?utm_source=instagram',{waitUntil:'domcontentloaded'});
        const link=page.locator(selector);
        assert.ok(await link.isVisible(),selector);
        await link.scrollIntoViewIfNeeded();
        const b=await link.boundingBox();
        assert.ok(b && b.x>=-1 && b.x+b.width<=width+1,selector+' '+JSON.stringify(b));
        if(destination==='hipoteca-autonomos-documentacion.html') {
          const separated=await link.evaluate(el=>{
            const main=el.closest('.service-card').querySelector('.service-card-link');
            return main.getBoundingClientRect().top-el.getBoundingClientRect().bottom>=6;
          });
          assert.ok(separated,'la guía no se solapa con el CTA de servicio');
          await screenshot(page,'portada-enlace-autonomos-'+width);
        }
        await link.click();
        await page.waitForURL(u=>u.pathname==='/'+destination);
        assert.equal(new URL(page.url()).searchParams.get('utm_source'),'instagram');
        console.log('OK '+width+' portada no editorial -> '+destination);
      }
      for(const [file,town] of guides) {
        for(const {query,referrer,channel} of sources) {
          const url=origin+'/'+file+query;
          const options={waitUntil:'domcontentloaded',...(referrer?{referer:referrer}:{})};
          await page.goto(url,options);
          await fits(page);
          const call=await control(page,'.article-cta-call',width);
          const study=await control(page,'.article-cta-study',width);
          target(new URL(await call.getAttribute('href'),origin),town,'llamada',channel);
          target(new URL(await study.getAttribute('href'),origin),town,null,channel);
          if(channel==='instagram') await screenshot(page,file.replace('.html','')+'-cta-'+width);
          await call.click();
          await page.waitForURL(/\/estudio\//);
          target(new URL(page.url()),town,'llamada',channel);
          assert.equal(await page.locator('h1').innerText(),'Te llamamos');
          assert.ok(await page.locator('[name=modalidad][value=contacto]').isChecked());
          assert.equal(await page.locator('[data-lead-finance]').evaluate(f=>f.disabled),true);
          const data=await page.locator('form.lead-form').evaluate(form=>Array.from(new FormData(form).keys()));
          for(const field of ['ingresos_netos_mensuales','ahorro_capital_previsto','compra_precio']) assert.ok(!data.includes(field),field);
          assert.equal(await page.locator('[name=consentimiento]').isChecked(),false);
          assert.equal(await page.locator('[name=provincia]').inputValue(),town?'Barcelona':'');
          if(town) {
            assert.equal(await page.locator('#lead-project-title').innerText(),'Compra en Barcelona');
            assert.match(await page.locator('[name=mensaje]').inputValue(),/Municipio de compra: Barcelona/);
          } else {
            // Non-identifying synthetic project choices; never enter contact details.
            await page.locator('[name=tipo_de_operacion]').selectOption('Compra');
            await page.locator('[name=provincia]').selectOption('Madrid');
          }
          // The current quick mode deliberately shows both project and contact
          // together, without a Next button; submission is never attempted.
          assert.ok(await page.locator('[data-lead-step=project]').isVisible());
          assert.ok(await page.locator('[data-lead-step=contact]').isVisible());
          assert.equal(await page.locator('[data-lead-progress]').isVisible(),false);
          assert.equal(await page.locator('[data-lead-next]').isVisible(),false);
          assert.ok(await page.locator('.form-submit').isVisible());
          assert.ok(await page.locator('#call-slot').isVisible());
          assert.equal(await page.locator('[name=telefono]').getAttribute('type'),'tel');
          assert.equal(await page.locator('[name=email]').getAttribute('type'),'email');
          assert.equal(await page.locator('[name=consentimiento]').isChecked(),false);
          assert.equal(await page.locator('[name=nombre]').inputValue(),'');
          assert.equal(await page.locator('[name=telefono]').inputValue(),'');
          assert.equal(await page.locator('[name=email]').inputValue(),'');
          await fits(page);
          const full=page.getByText('Prefiero hacer el estudio completo',{exact:true});
          assert.ok(await full.isVisible());
          target(new URL(await full.getAttribute('href'),origin),town,null,channel);
          await full.click();
          await page.waitForURL(u=>u.pathname==='/estudio/'&&!u.searchParams.has('modo'));
          assert.equal(await page.locator('h1').innerText(),'Solicita tu estudio hipotecario');
          assert.ok(await page.locator('[name=modalidad][value=estudio]').isChecked());
          // Verify the independent direct full-study link too.
          await page.goto(url,options);
          await (await control(page,'.article-cta-study',width)).click();
          await page.waitForURL(/\/estudio\//);
          target(new URL(page.url()),town,null,channel);
          assert.ok(await page.locator('[name=modalidad][value=estudio]').isChecked());
          await fits(page);
          console.log('OK '+width+' '+file+' '+channel+' llamada, contacto, estudio, atribución, consentimiento');
        }
      }
      assert.equal(unsafe,0);
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
