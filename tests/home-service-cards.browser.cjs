/* Browser QA for the eight homepage capture cards. Local fixtures only:
 * block all third-party traffic and all non-GET requests. No personal data. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://www.xteca.es';
const services = [
  ['hipoteca-100-sin-ahorros.html','llamada'],
  ['hipoteca-100-mas-gastos.html','llamada'],
  ['hipoteca-joven.html','estudio'],
  ['hipotecas-funcionarios.html','inline'],
  ['hipotecas-autonomos-pymes-sociedades.html','estudio'],
  ['hipotecas-segunda-residencia-inversion.html','estudio'],
  ['operaciones-hipotecarias-especiales.html','estudio'],
  ['mejora-cambio-hipoteca.html','estudio'],
];
const widths = [320,375,390,560,561,768,900,901,1024,1280,1363,1440];
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.json':'application/json','.ico':'image/x-icon','.woff2':'font/woff2' };
const baseline = process.env.XTECA_EXPECT_BASELINE === '1';
const label = process.env.XTECA_FIXTURE_LABEL || 'candidate';
async function screenshot(locator, name) {
  if(process.env.XTECA_SCREENSHOTS !== '1') return;
  const buffer=await locator.screenshot({type:'jpeg',quality:40});
  console.log('XTECA_SCREENSHOT '+name+' '+buffer.toString('base64'));
}
async function geometry(page) {
  return page.locator('#servicios .service-card').evaluateAll(cards => cards.map(c=>{
    const a=c.querySelector(':scope > .service-card-link'), p=c.querySelector(':scope > p');
    const ar=a.getBoundingClientRect(), pr=p.getBoundingClientRect(), cr=c.getBoundingClientRect();
    return { title:c.querySelector('h3').textContent, link:a.getAttribute('href'),
      gap: Math.round((ar.top-pr.bottom)*100)/100, height:ar.height, width:ar.width,
      inside:ar.left>=cr.left-1&&ar.right<=cr.right+1&&ar.top>=cr.top-1&&ar.bottom<=cr.bottom+1,
      withinViewport:cr.left>=-1&&cr.right<=document.documentElement.clientWidth+1,
      position:getComputedStyle(a).position, bottom:Math.round(ar.bottom), cardBottom:Math.round(cr.bottom),
      inlineGuide:!!p.querySelector('a') };
  }));
}
function urlWithChannel(href, base, expectedPath, mode, source) {
  const u=new URL(href,base);
  assert.equal(u.origin,origin);
  assert.equal(u.pathname,expectedPath);
  assert.equal(u.searchParams.get('utm_source'),source);
  assert.equal(u.searchParams.get('modo'),mode);
  assert.equal(u.searchParams.has('income'),false);
  return u;
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  let baselineOverlaps=0, baselineSmall=0;
  try {
    for(const width of (baseline?[901,1024,1280,1363]:widths)){
      const ctx=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,isMobile:width<=560,hasTouch:width<=560,locale:'es-ES',serviceWorkers:'block'});
      let unsafe=0;
      const errors=[];
      await ctx.route('**/*',async route=>{
        const req=route.request(), url=new URL(req.url());
        if(req.method()!=='GET'){unsafe++;return route.abort();}
        if(url.origin!==origin)return route.abort();
        let file=decodeURIComponent(url.pathname).replace(/^\/+/, '');
        if(!file || file.endsWith('/')) file+='index.html';
        const absolute=path.resolve(root,file);
        assert.ok(absolute.startsWith(root+path.sep),'path outside repo');
        try {
          const content=await fs.readFile(absolute);
          return route.fulfill({status:200,contentType:mime[path.extname(absolute)]||'application/octet-stream',body:content});
        } catch(e) { if(e.code!=='ENOENT' && e.code!=='EISDIR')throw e; return route.fulfill({status:404,body:'Not found'}); }
      });
      const page=await ctx.newPage();
      page.on('pageerror',err=>errors.push(err.message));
      const source=width<=560?'instagram':'linkedin';
      const homepage=origin+'/?utm_source='+source+'&income=3000';
      await page.goto(homepage,{waitUntil:'domcontentloaded'});
      const cards=await geometry(page);
      assert.equal(cards.length,services.length);
      const columns=await page.locator('#servicios .service-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(/\s+/).length);
      assert.equal(columns,width<=560?1:width<=900?2:4,'existing grid breakpoints');
      if(baseline){
        const bad=cards.filter(c=>c.gap<0);
        baselineOverlaps+=bad.length;
        baselineSmall+=cards.filter(c=>c.height<44).length;
        console.log('BASELINE '+width+' '+JSON.stringify({overlaps:bad.map(c=>({title:c.title,gap:c.gap})),minHeight:Math.min(...cards.map(c=>c.height))}));
        if(width===1363)await screenshot(page.locator('#servicios .service-grid'),'baseline-1363');
      }else{
        for(let i=0;i<cards.length;i++){
          const c=cards[i], [file]=services[i];
          assert.equal(c.position,'static',c.title+' CTA must participate in layout');
          assert.ok(c.gap>=9,c.title+' gap '+c.gap+' at '+width);
          assert.ok(c.height>=44 && c.width>=44,c.title+' CTA target dimensions');
          assert.ok(c.inside&&c.withinViewport,c.title+' card/CTA outside bounds at '+width);
          urlWithChannel(c.link,homepage,'/'+file,null,source);
        }
        // Cards sharing a row retain their bottom alignment.
        for(let i=0;i<cards.length;i+=columns){
          const row=cards.slice(i,i+columns);
          assert.ok(row.every(c=>Math.abs(c.cardBottom-row[0].cardBottom)<=1), 'cards in row align');
          // #33 adds a bottom padding to its service card in the isolated
          // combination: check non-overlap, not exact CTA y alignment on that row.
          const regular=row.filter(c=>!c.inlineGuide);
          assert.ok(regular.every(c=>Math.abs(c.bottom-regular[0].bottom)<=1),'normal CTAs align in row');
        }
        console.log('OK layout '+label+' '+width+' '+JSON.stringify({cards:cards.length,columns,minGap:Math.min(...cards.map(c=>c.gap)),minHeight:Math.min(...cards.map(c=>c.height)),inlineGuide:cards.some(c=>c.inlineGuide)}));
        if([375,901].includes(width))await screenshot(page.locator('#servicios .service-card').nth(1),label+'-100-gastos-'+width);
        if(width===1363)await screenshot(page.locator('#servicios .service-grid'),label+'-grid-1363');
        if(width===375)await screenshot(page.locator('#servicios .service-card').nth(4),label+'-autonomos-375');
        if([375,1363].includes(width)){
          for(let i=0;i<services.length;i++){
            const [file,mode]=services[i];
            await page.goto(homepage,{waitUntil:'domcontentloaded'});
            const link=page.locator('#servicios .service-card>.service-card-link').nth(i);
            assert.ok(await link.isVisible(),file);
            await link.click();
            await page.waitForURL(u=>u.pathname==='/'+file);
            urlWithChannel(page.url(),homepage,'/'+file,null,source);
            const cta=page.locator('.detail-hero .button-primary');
            assert.ok(await cta.isVisible(),file+' primary');
            if(mode==='inline'){
              assert.equal(await cta.getAttribute('href'),'#solicitud');
              await cta.click();
              assert.equal(new URL(page.url()).hash,'#solicitud');
              const form=page.locator('#sim-request');
              assert.ok(await form.isVisible());
              assert.equal(await form.locator('[name=modalidad]').inputValue(),'contacto');
              assert.equal(await form.locator('[name=consentimiento]').isChecked(),false);
              assert.equal(await form.locator('[name=ingresos_netos_mensuales]').count(),0);
            }else{
              urlWithChannel(await cta.getAttribute('href'),page.url(),'/estudio/',mode==='llamada'?'llamada':null,source);
              await cta.click();
              await page.waitForURL(u=>u.pathname==='/estudio/');
              urlWithChannel(page.url(),homepage,'/estudio/',mode==='llamada'?'llamada':null,source);
              assert.ok(await page.locator('[name=modalidad][value='+(mode==='llamada'?'contacto':'estudio')+']').isChecked());
              assert.equal(await page.locator('[name=consentimiento]').isChecked(),false);
              if(mode==='llamada'){
                assert.equal(await page.locator('h1').innerText(),'Te llamamos');
                assert.equal(await page.locator('[data-lead-finance]').evaluate(f=>f.disabled),true);
              }else assert.equal(await page.locator('h1').innerText(),'Solicita tu estudio hipotecario');
            }
            console.log('OK recorrido '+label+' '+width+' '+file+' '+mode+' '+source);
          }
        }
      }
      assert.equal(unsafe,0,'zero POST/unsafe methods');
      assert.deepEqual(errors,[],'no JS page errors');
      await ctx.close();
    }
    if(baseline){
      assert.ok(baselineOverlaps>0,'must reproduce overlapping text and CTA');
      assert.ok(baselineSmall>0,'must reproduce undersized CTA');
      console.log('BASELINE CONFIRMED '+baselineOverlaps+' overlaps; '+baselineSmall+' undersized targets');
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
