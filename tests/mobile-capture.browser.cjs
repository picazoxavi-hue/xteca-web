/* Browser integration test. Serve the checked-out website entirely through
 * local fixtures; no requests are sent to XTeca, CRM, CAPTCHA or third parties.
 * Run with a pinned Playwright installed in a separate temp directory. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://www.xteca.es';
const guides = [
  ['hipoteca-100-madrid.html','Madrid'], ['hipotecas-sin-ahorros-valencia.html','Valencia'],
  ['broker-hipotecario-alicante.html','Alicante'], ['hipotecas-jovenes-andalucia.html',''],
  ['hipoteca-contrato-temporal.html',''], ['hipotecas-funcionarios.html',''],
  ['hipotecas-murcia.html','Murcia'], ['hipotecas-pais-vasco.html',''],
  ['hipotecas-navarra.html','Navarra'], ['hipotecas-toledo.html','Toledo'],
  ['hipotecas-guadalajara.html','Guadalajara'], ['hipotecas-asturias.html','Asturias'],
];
const priority = ['hipoteca-100-mas-gastos.html','hipoteca-100-sin-ahorros.html'];
const details = [
  'hipotecas-castelldefels.html', 'hipotecas-baix-llobregat-sitges.html',
  'hipotecas-autonomos-pymes-sociedades.html', 'hipoteca-joven.html',
  'hipotecas-segunda-residencia-inversion.html', 'operaciones-hipotecarias-especiales.html',
  'mejora-cambio-hipoteca.html',
];
const localTowns = [['castelldefels','Castelldefels'],['gava','Gavà'],['viladecans','Viladecans'],['sitges','Sitges']];

const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.json':'application/json','.ico':'image/x-icon','.woff2':'font/woff2' };
async function fits(page, label) {
  const size = await page.evaluate(() => ({
    layout: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
    inner: window.innerWidth,
  }));
  assert.ok(size.layout <= size.viewport + 1, label + ': overflow ' + JSON.stringify(size));
}
async function control(page, selector, width) {
  const el=page.locator(selector);
  assert.ok(await el.isVisible(), selector+' visible');
  await el.scrollIntoViewIfNeeded();
  const b=await el.boundingBox();
  assert.ok(b && b.x>=-1 && b.x+b.width<=width+1 && b.height>=32, selector+' cabe y es pulsable '+JSON.stringify(b));
  return el;
}
async function screenshot(page,label) {
  if(process.env.XTECA_SCREENSHOTS !== '1') return;
  // Small ephemeral screenshot in runner log, no artifact storage. Size and
  // content are the public test pages only, no entered personal information.
  const buffer=await page.screenshot({type:'jpeg',quality:40});
  console.log('XTECA_SCREENSHOT '+label+' '+buffer.toString('base64'));
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    for(const width of [375,390]){
      const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'es-ES',serviceWorkers:'block'});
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
      for(const [file,province] of guides){
        await page.goto(origin+'/'+file+'?utm_source=tiktok',{waitUntil:'domcontentloaded'});
        await fits(page,file);
        const cta=await control(page,'.detail-actions a[href="#solicitud"]',width);await cta.tap();
        assert.equal(new URL(page.url()).hash,'#solicitud');
        const form=page.locator('#sim-request');assert.ok(await form.isVisible());
        assert.equal(await form.locator('[name=provincia]').inputValue(),province);
        await control(page,'#sim-request [name=telefono]',width);
        assert.equal(await form.locator('[name=telefono]').getAttribute('type'),'tel');
        assert.equal(await form.locator('[name=email]').getAttribute('type'),'email');
        assert.equal(await form.locator('[name=modalidad]').inputValue(),'contacto');
        assert.equal(await form.locator('[name=consentimiento]').isChecked(),false);
        assert.equal(await form.locator('[data-action=web_lead]').count(),1);
        assert.equal(await form.locator('[name=ingresos_netos_mensuales]').count(),0);
        await fits(page,file+' formulario');
        if(file==='hipotecas-funcionarios.html')await screenshot(page,'funcionarios-'+width);
        console.log('OK '+width+' '+file+' CTA, provincia, formulario');
      }
      for(const file of priority){
        await page.goto(origin+'/'+file+'?utm_source=tiktok&income=3000',{waitUntil:'domcontentloaded'});
        await fits(page,file);
        const cta=await control(page,'.detail-actions a.button-primary',width);
        const target=new URL(await cta.getAttribute('href'),origin);
        assert.equal(target.pathname,'/estudio/');
        assert.equal(target.searchParams.get('modo'),'llamada');
        assert.equal(target.searchParams.get('utm_source'),'tiktok');
        assert.equal(target.searchParams.has('income'),false);
        assert.ok(await page.locator('.detail-cta a[href*="/estudio/"]').isVisible());
        if(file===priority[0])await screenshot(page,'100-mas-gastos-'+width);
        await cta.tap();
        await page.waitForURL(/\/estudio\/\?modo=llamada/);
        await page.locator('h1').waitFor();
        assert.equal(await page.locator('h1').innerText(),'Te llamamos');
        assert.ok(await page.locator('input[name=modalidad][value=contacto]').isChecked());
        assert.equal(await page.locator('[data-lead-step=finance]').isVisible(),false);
        // Native disabled fieldset: verify its property and actual form serialization.
        assert.equal(await page.locator('[data-lead-finance]').evaluate(fieldset => fieldset.disabled),true);
        assert.ok(await page.locator('[name=ingresos_netos_mensuales]').isDisabled());
        assert.equal(await page.locator('form.lead-form').evaluate(form => new FormData(form).has('ingresos_netos_mensuales')),false);
        await control(page,'input[name=telefono]',width);
        assert.ok(await page.locator('#call-slot').isVisible());
        assert.ok(await page.getByText('Prefiero hacer el estudio completo',{exact:true}).isVisible());
        assert.equal(await page.locator('input[name=consentimiento]').isChecked(),false);
        await fits(page,file+' llamada');
        if(file===priority[0])await screenshot(page,'llamada-'+width);
        console.log('OK '+width+' '+file+' llamada sin economía, UTM permitido, estudio completo disponible');
      }
      // Remaining detail templates: check the effective grid tracks and
      // actual primary CTA, not just the presence of a CSS declaration.
      for (const file of details) {
        const url=origin+'/'+file+'?utm_source=instagram&income=3000';
        await page.goto(url,{waitUntil:'domcontentloaded'});
        await fits(page,file);
        const grids=await page.locator('.detail-intro,.detail-columns,.detail-steps').evaluateAll(nodes =>
          nodes.map(node => ({className:node.className, tracks:getComputedStyle(node).gridTemplateColumns.split(/\s+/).length})));
        assert.ok(grids.length>=2,file+' contiene las rejillas esperadas');
        assert.ok(grids.every(grid=>grid.tracks===1),file+' rejillas móviles '+JSON.stringify(grids));
        if(file==='hipotecas-castelldefels.html'||file==='hipotecas-autonomos-pymes-sociedades.html'){
          await page.locator('.detail-steps').scrollIntoViewIfNeeded();
          await screenshot(page,file.replace('.html','')+'-pasos-'+width);
        }
        const cta=await control(page,'.detail-hero .button-primary',width);
        const target=new URL(await cta.getAttribute('href'),origin);
        assert.equal(target.pathname,'/estudio/');
        assert.equal(target.searchParams.get('utm_source'),'instagram');
        assert.equal(target.searchParams.has('income'),false);
        if(file==='hipotecas-castelldefels.html') assert.equal(target.searchParams.get('municipio'),'castelldefels');
        await cta.tap();
        await page.waitForURL(/\/estudio\//);
        assert.equal(await page.locator('h1').innerText(),'Solicita tu estudio hipotecario');
        assert.ok(await page.locator('input[name=modalidad][value=estudio]').isChecked());
        assert.ok(await page.locator('[data-lead-step=project]').isVisible());
        await fits(page,file+' estudio');
        console.log('OK '+width+' '+file+' rejillas de una columna, CTA, estudio');
        if(file==='hipotecas-castelldefels.html'){
          await page.goto(url,{waitUntil:'domcontentloaded'});
          const call=await control(page,'.detail-hero .detail-back',width);
          await call.tap();
          await page.waitForURL(/\/estudio\//);
          const current=new URL(page.url());
          assert.equal(current.searchParams.get('modo'),'llamada');
          assert.equal(current.searchParams.get('municipio'),'castelldefels');
          assert.equal(current.searchParams.get('utm_source'),'instagram');
          assert.equal(await page.locator('h1').innerText(),'Te llamamos');
          assert.equal(await page.locator('[name=provincia]').inputValue(),'Barcelona');
          assert.equal(await page.locator('#lead-project-title').innerText(),'Compra en Castelldefels');
          assert.equal(await page.locator('[data-lead-finance]').evaluate(fieldset=>fieldset.disabled),true);
          assert.equal(await page.locator('[name=consentimiento]').isChecked(),false);
          await fits(page,'Castelldefels llamada');
          console.log('OK '+width+' Castelldefels llamada local, sin economía ni consentimiento marcado');
        }
        if(file==='hipotecas-baix-llobregat-sitges.html'){
          for(const [slug,town] of localTowns){
            await page.goto(url,{waitUntil:'domcontentloaded'});
            const link=await control(page,'#'+slug+' a[href*="/estudio/"]',width);
            await link.tap();
            await page.waitForURL(/\/estudio\//);
            assert.equal(new URL(page.url()).searchParams.get('municipio'),slug);
            assert.equal(new URL(page.url()).searchParams.get('utm_source'),'instagram');
            assert.equal(await page.locator('[name=provincia]').inputValue(),'Barcelona');
            assert.equal(await page.locator('#lead-project-title').innerText(),'Compra en '+town);
            await fits(page,town+' estudio');
            console.log('OK '+width+' '+town+' municipio y provincia, UTM conservado');
          }
        }
      }
      await page.goto(origin+'/simulador-hipoteca.html',{waitUntil:'domcontentloaded'});
      await fits(page,'simulador');
      await page.locator('#cap-pay').fill('3000');
      await page.locator('#cap-debt').fill('300');
      assert.match(await page.locator('#cap-monthly').innerText(),/750/);
      await page.locator('#cap-debt').fill('');
      assert.match(await page.locator('#cap-monthly').innerText(),/—/);
      await page.locator('#cap-debt').fill('300');
      for(const panel of ['capacity','by-price','rent-buy']){
        await page.locator('.sim-switch button[aria-controls="'+panel+'"]').tap();
        await fits(page,'simulador '+panel);
        await page.locator('#'+panel+' .sim-cta a').tap();
        const dialog=page.locator('#sim-contact');
        assert.ok(await dialog.isVisible());
        assert.equal(await page.locator('#rv-share').isChecked(),false);
        assert.equal(await dialog.locator('[name=consentimiento]').isChecked(),false);
        const b=await dialog.boundingBox();
        assert.ok(b.x>=-1&&b.x+b.width<=width+1&&b.height<=844, 'modal dentro de pantalla '+JSON.stringify(b));
        if(panel==='by-price')await screenshot(page,'simulador-modal-'+width);
        await dialog.locator('.rv-close').tap();
        assert.equal(await dialog.isVisible(),false);
      }
      assert.equal(unsafe,0,'ninguna solicitud POST');
      assert.deepEqual(errors,[],'errores JS de páginas probadas');
      await ctx.close();
      console.log('OK '+width+' simulador 3 pestañas, modal y consentimiento; cero POST');
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
