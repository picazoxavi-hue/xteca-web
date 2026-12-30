const test = require('node:test');
const assert = require('node:assert/strict');
const {normalizeSource, sourceFrom, referrerSource, internalHref} = require('../script.js');
test('canonicaliza solo canales admitidos', () => {
  for (const s of ['instagram','facebook','tiktok','linkedin','youtube','google','bing','web']) assert.equal(normalizeSource(s.toUpperCase()),s);
  for (const s of ['__proto__','https://example.com','email@example.com','colaborador-123','a'.repeat(500),{},null]) assert.equal(normalizeSource(s),null);
});
test('UTM válido tiene prioridad; no se copia texto arbitrario', () => {
  assert.equal(sourceFrom('?utm_source=TikTok','https://www.google.es/'),'tiktok');
  assert.equal(sourceFrom('?utm_source=desconocido',''),'web');
  assert.equal(sourceFrom('?utm_source=instagram&utm_source=tiktok',''),'web');
  assert.equal(sourceFrom('?utm_source=email%40example.com',''),'web');
});
test('referencia externa reconocida por dominio y no por coincidencia parcial', () => {
  assert.equal(referrerSource('https://l.instagram.com/?next=privado'),'instagram');
  assert.equal(referrerSource('https://www.google.es/search?q=privado'),'google');
  assert.equal(referrerSource('https://instagram.com.evil.example/'),null);
  assert.equal(referrerSource('https://evil.example/?x=google.es'),null);
  assert.equal(sourceFrom('','https://www.xteca.es/'),'web');
});
test('mantiene canal en enlaces propios sin introducir parámetros personales', () => {
  const base='https://www.xteca.es/blog.html?utm_source=instagram&gclid=secreto';
  const url=internalHref('index.html#contacto',base,'instagram');
  assert.equal(url,'https://www.xteca.es/index.html?utm_source=instagram#contacto');
  assert.equal(internalHref('/estudio/',base,'google'),'https://www.xteca.es/estudio/?utm_source=google');
  assert.equal(internalHref('/colaboradores.html?utm_source=tiktok',base,'linkedin'),null);
  assert.equal(internalHref('/estudio/?utm_source=bad&x=1',base,'linkedin'),'https://www.xteca.es/estudio/?utm_source=linkedin&x=1');
  for(const href of ['#contacto','https://evil.example/','mailto:admin@xteca.es','/privacidad.html','/assets/logo.svg','javascript:alert(1)','https://user:pass@www.xteca.es/']) assert.equal(internalHref(href,base,'instagram'),null);
  assert.equal(internalHref('/estudio/',base,'web'),null);
});
const vm=require('node:vm');
const fs=require('node:fs');
function mockField(value=''){
 return {value,disabled:false,hidden:false,textContent:'',dataset:{},handlers:{},
  addEventListener(event,fn){this.handlers[event]=fn},querySelectorAll(){return []}};
}
function simulate(path, channel, token) {
 const calls=[], submit=mockField(), status=mockField(), operation=mockField('Compra');
 const form=mockField();form.action='https://crm.xteca.es/api/web-leads';form.reportValidity=()=>true;form.reset=()=>{};
 form.querySelector=s=>s==='.form-submit'?submit:status;
 operation.form=form;
 const elements={tipoOperacion:operation,camposCompra:mockField(),camposInversion:mockField(),camposSubrogacion:mockField(),camposRefinanciacion:mockField(),labelProvincia:mockField(),otrosPrestamos:mockField('No'),cuotaOtros:mockField(),'partner-form':form};
 const window={XTecaAttribution:{currentSource:()=>channel},location:{search:'',replace:()=>{}},addEventListener(){},turnstile:{reset(){}}};
 class TestFormData{constructor(){return [['nombre','Prueba'],['cf-turnstile-response',token]]}}
 vm.runInNewContext(fs.readFileSync(require.resolve(path),'utf8'),{
  document:{getElementById:id=>elements[id],querySelector:()=>null},window,location:window.location,FormData:TestFormData,URLSearchParams,AbortController,
  setTimeout:()=>1,clearTimeout(){},fetch:async(url,options)=>{calls.push({url,params:options.body});return {ok:true,json:async()=>({ok:true})}},
 });
 return {calls,submit:()=>form.handlers.submit({preventDefault(){}})};
}
test('formulario de estudio transmite canal reconocido y conserva verificación',async()=>{
 const x=simulate('../assets/lead-form.js','tiktok','token-sintetico');
 await x.submit();assert.equal(x.calls.length,1);assert.equal(x.calls[0].params.get('utm_source'),'tiktok');
 assert.equal(x.calls[0].params.get('cf-turnstile-response'),'token-sintetico');
 const blocked=simulate('../assets/lead-form.js','linkedin','');
 await blocked.submit();assert.equal(blocked.calls.length,0);
});
test('formulario de colaboraciones también usa el canal canónico',async()=>{
 const x=simulate('../assets/partners-form.js','google','token-sintetico');
 await x.submit();assert.equal(x.calls.length,1);assert.equal(x.calls[0].params.get('utm_source'),'google');
 const blocked=simulate('../assets/partners-form.js','youtube','');
 await blocked.submit();assert.equal(blocked.calls.length,0);
});

test('navegación campaña → contenido → simulador → estudio conserva solo el canal', () => {
 const pages=['blog.html','como-conseguir-hipoteca-100-sin-ahorros.html','comparar-ofertas-hipotecarias.html','preparar-perfil-antes-de-pedir-hipoteca.html','reunificacion-de-deudas.html','hipoteca-100-mas-gastos.html','hipoteca-100-sin-ahorros.html','hipoteca-joven.html','hipotecas-autonomos-pymes-sociedades.html','hipotecas-funcionarios.html','hipotecas-segunda-residencia-inversion.html','mejora-cambio-hipoteca.html','operaciones-hipotecarias-especiales.html','simulador-hipoteca.html'];
 for (const page of pages) {
   const html=fs.readFileSync(require('node:path').join(__dirname,'..',page),'utf8');
   assert.match(html, /src="\/script\.js\?v=[^"\s]+"/, page+' falta script versionado');
   if (html.includes('href="#solicitud"')) {
     // National pages now offer the existing one-screen callback directly.
     assert.ok(html.includes('id="solicitud"'),page+' falta destino de llamada');
     assert.ok(html.includes('action="https://crm.xteca.es/api/web-leads"'),page+' falta ruta de estudio');
     assert.ok(html.includes('name="modalidad" value="contacto"'),page+' falta modalidad de llamada');
     assert.ok(html.includes('name="consentimiento"') && html.includes('data-action="web_lead"'),page+' faltan consentimiento o verificación');
   } else {
     assert.ok(html.includes('href="/estudio/"'),page+' no lleva al estudio');
   }
   assert.ok(!html.includes('href="index.html#contacto"'),page+' conserva CTA indirecto');
   for(const channel of ['instagram','tiktok','linkedin','google','facebook','youtube','bing']){
     const base='https://www.xteca.es/'+page+'?utm_source='+channel+'&income=3000';
     assert.equal(internalHref('/estudio/',base,channel),'https://www.xteca.es/estudio/?utm_source='+channel);
   }
 }
 assert.equal(internalHref('simulador-hipoteca.html','https://www.xteca.es/blog.html?utm_source=tiktok','tiktok'),'https://www.xteca.es/simulador-hipoteca.html?utm_source=tiktok');
});

test('las dos landings de alta intención abren llamada y conservan estudio completo',()=>{
 for(const page of ['hipoteca-100-mas-gastos.html','hipoteca-100-sin-ahorros.html']){
  const html=fs.readFileSync(require.resolve('../'+page),'utf8');
  assert.match(html,/<div class="detail-actions"><a class="button button-primary" href="\/estudio\/\?modo=llamada">Quiero que me llaméis/);
  assert.match(html,/<section class="detail-cta">[\s\S]*?href="\/estudio\/"/);
  const target=new URL(internalHref('/estudio/?modo=llamada','https://www.xteca.es/'+page+'?utm_source=tiktok&income=3000','tiktok'));
  assert.equal(target.searchParams.get('modo'),'llamada');
  assert.equal(target.searchParams.get('utm_source'),'tiktok');
  assert.equal(target.searchParams.has('income'),false);
 }
});
