/* Local browser integration. All remote requests are blocked or mocked.
   Run with node tests/lead-steps.browser.cjs (Playwright + Chromium required). */
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 let pathname=new URL(req.url,'http://127.0.0.1').pathname;
 if(pathname.endsWith('/'))pathname+='index.html';
 const file=path.resolve(root,'.'+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:1280,height:950},{width:390,height:844}]){
  for(const entry of ['/estudio/','/']){
   const page=await browser.newPage({viewport});
   const posted=[],errors=[];let replyStatus=200;
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(url.startsWith('https://challenges.cloudflare.com/turnstile/v0/api.js')){
      return route.fulfill({contentType:'application/javascript',body:`(()=>{const widget=document.querySelector('.cf-turnstile');const add=()=>{let input=widget.querySelector('input');if(!input){input=document.createElement('input');input.type='hidden';input.name='cf-turnstile-response';widget.append(input);}input.value='fixture-token';};window.turnstile={reset:add};add();})();`});
    }
    if(url==='https://crm.xteca.es/api/web-leads'){
      posted.push(new URLSearchParams(route.request().postData()));return route.fulfill({status:replyStatus,contentType:'application/json',headers:{'Access-Control-Allow-Origin':origin},body:JSON.stringify({ok:replyStatus===200})});
    }
    await route.abort();
   });
   const base=origin+entry+'?utm_source=tiktok';
   const next=page.locator('[data-lead-next]'),back=page.locator('[data-lead-back]'),submit=page.locator('.form-submit');
   const label=page.locator('[data-lead-step-label]');
   const start=async()=>{
    await page.goto(base);
    await label.waitFor({state:'visible'});
    assert.equal(await label.textContent(),'Paso 1 de 3');
    assert.equal(await page.locator('[data-lead-step="finance"]').isVisible(),false);
    assert.equal(await page.locator('[data-lead-step="contact"]').isVisible(),false);
    assert.equal(await submit.isVisible(),false);
    await next.click();
    assert.equal(await label.textContent(),'Paso 1 de 3');
   };
   const choose=async op=>{
    await page.locator('#tipoOperacion').selectOption(op);
    await page.locator('[name=provincia]').selectOption('Barcelona');
    await page.locator('[name=plazo_proyecto]').selectOption('Menos de 3 meses');
   };
   const fillContact=async()=>{
    await page.locator('[name=nombre]').fill('Contacto Sintético');
    await page.locator('[name=telefono]').fill('600000000');
    await page.locator('[name=email]').fill('cliente@example.invalid');
    await page.locator('[name=consentimiento]').check();
   };
   await start();await choose('Compra');
   await page.locator('[name=modalidad][value=contacto]').check();
   assert.equal(await label.textContent(),'Paso 1 de 2');
   await next.click();assert.equal(await label.textContent(),'Paso 2 de 2');
   assert.equal(await page.locator('[data-lead-finance]').isDisabled(),true);
   assert.equal(await page.locator('[data-lead-step="finance"]').isVisible(),false);
   await submit.click();assert.equal(posted.length,0);
   await back.click();assert.equal(await page.locator('#tipoOperacion').inputValue(),'Compra');
   await next.click();await fillContact();
   replyStatus=429;await submit.click();
   await page.locator('.form-status').filter({hasText:'demasiados intentos'}).waitFor();
   assert.equal(posted.length,1);assert.equal(posted[0].get('modalidad'),'contacto');assert.equal(posted[0].get('utm_source'),'tiktok');
   assert.equal(posted[0].get('plazo_proyecto'),'Menos de 3 meses');
   assert.equal(posted[0].get('cf-turnstile-response'),'fixture-token');
   assert.ok(!posted[0].has('ingresos_netos_mensuales'));assert.ok(!posted[0].has('compra_precio'));
   assert.equal(await page.locator('[name=email]').inputValue(),'cliente@example.invalid');
   replyStatus=200;await submit.click();await page.waitForURL(origin+'/gracias.html');
   assert.equal(posted.length,2);
   await start();await choose('Compra');await next.click();assert.equal(await label.textContent(),'Paso 2 de 3');
   await next.click();assert.equal(await label.textContent(),'Paso 2 de 3');
   await page.locator('[name=compra_precio]').fill('243517.28');
   await page.locator('[name=situacion_laboral]').selectOption('Indefinido');
   await page.locator('[name=ingresos_netos_mensuales]').fill('2734.17');
   await page.locator('#otrosPrestamos').selectOption('Si');
   await page.locator('#cuotaOtros').fill('326.25');
   await page.locator('[name=ahorro_capital_previsto]').fill('21234.56');
   await next.click();assert.equal(await label.textContent(),'Paso 3 de 3');
   await back.click();assert.equal(await page.locator('[name=compra_precio]').inputValue(),'243517.28');
   await next.click();await fillContact();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,entry+' viewport overflow');
   await submit.click();await page.waitForURL(origin+'/gracias.html');
   assert.equal(posted[2].get('modalidad'),'estudio');assert.equal(posted[2].get('compra_precio'),'243517.28');assert.equal(posted[2].get('ingresos_netos_mensuales'),'2734.17');assert.ok(!posted[2].has('inversion_precio'));
   await start();await choose('Subrogacion');await next.click();assert.equal(await page.locator('#camposCompra').isVisible(),false);assert.equal(await page.locator('#camposSubrogacion').isVisible(),true);assert.equal(await page.locator('#camposSubrogacion [name=subrogacion_capital]').isVisible(),true);
   await back.click();await choose('Inversion');await next.click();assert.equal(await page.locator('#camposInversion').isVisible(),true);assert.equal(await page.locator('[name=subrogacion_capital]').isDisabled(),true);
   await back.click();await choose('Refinanciacion');await next.click();assert.equal(await page.locator('#camposRefinanciacion').isVisible(),true);assert.equal(await page.locator('[name=inversion_precio]').isDisabled(),true);
   assert.deepEqual(errors,[]);
   console.log(entry+' · '+viewport.width+' px: contacto rápido y estudio completo, campos dinámicos, consentimiento, atribución, reintento y diseño sin desbordamiento OK');
   await page.close();
  }
 }
 } finally {await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
