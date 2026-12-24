const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stepSequence}=require('../assets/lead-steps.js');
const source=fs.readFileSync(require.resolve('../assets/lead-steps.js'),'utf8');
test('dos pasos para contacto inicial, tres para estudio',()=>{
 assert.deepEqual(stepSequence('contacto'),['project','contact']);
 assert.deepEqual(stepSequence('estudio'),['project','finance','contact']);
 assert.deepEqual(stepSequence('malformado'),['project','finance','contact']);
});
function element(props={}){
 const x={hidden:false,disabled:false,checked:false,value:'',name:'',textContent:'',handlers:{},focus(){},scrollIntoView(){},
  constraint:true,custom:'',get validity(){return {valid:this.constraint&&!this.custom}},
  get willValidate(){return !this.disabled&&!this.fieldset?.disabled},
  setCustomValidity(s){this.custom=s},reportValidity(){this.reported=true;return this.validity.valid},
  addEventListener(event,fn){this.handlers[event]=fn},
  ...props
 };
 return x;
}
function fixture(){
 const progress=element({hidden:true}),bar=element(),step=element(),name=element(),back=element({hidden:true}),next=element({hidden:true}),submit=element(),fieldset=element();
 const full=element({value:'estudio',checked:true}),quick=element({value:'contacto'}),operation=element({constraint:false}),province=element({constraint:false});
 const price=element({fieldset,constraint:false}),income=element({fieldset,constraint:false}),disabledOther=element({disabled:true,constraint:false});
 const tel=element({name:'telefono',value:'600000000'}),person=element({name:'nombre',value:'Contacto sintético'}),consent=element({constraint:false});
 const panels={project:element(),finance:element(),contact:element()};
 const inputs={project:[operation,province,full,quick],finance:[price,income,disabledOther],contact:[person,tel,consent]};
 Object.entries(panels).forEach(([key,panel])=>{panel.querySelectorAll=()=>inputs[key];panel.querySelector=()=>element()});
 const selectors={'[data-lead-finance]':fieldset,'[data-lead-progress]':progress,'[data-lead-progress-bar]':bar,'[data-lead-step-label]':step,'[data-lead-step-name]':name,'[data-lead-back]':back,'[data-lead-next]':next,'.form-submit':submit};
 for(const k of Object.keys(panels))selectors['[data-lead-step="'+k+'"]']=panels[k];
 const form={querySelector:s=>selectors[s],querySelectorAll:s=>[full,quick]};
 const context={window:{},document:{}};
 vm.runInNewContext(source,context);const api=context.window.XTecaLeadSteps.initialize(form);
 return {api,form,step,back,next,submit,full,quick,fieldset,operation,province,price,income,tel,person,consent,panels,inputs,
  selectQuick(){full.checked=false;quick.checked=true;quick.handlers.change()},
  clickNext(){next.handlers.click()},clickBack(){back.handlers.click()}};
}
test('incompleto no avanza; contacto inicial deshabilita economía y no permite enviar sin consentimiento',()=>{
 const f=fixture();assert.equal(f.step.textContent,'Paso 1 de 3');assert.equal(f.form.noValidate,true);
 f.clickNext();assert.equal(f.step.textContent,'Paso 1 de 3');assert.equal(f.operation.reported,true);
 f.operation.constraint=f.province.constraint=true;f.selectQuick();assert.equal(f.fieldset.disabled,true);
 f.clickNext();assert.equal(f.step.textContent,'Paso 2 de 2');assert.equal(f.panels.finance.hidden,true);
 assert.equal(f.api.allowSubmit(),false);assert.equal(f.consent.reported,true);
 f.consent.constraint=true;assert.equal(f.api.allowSubmit(),true);
 f.tel.value='mal';assert.equal(f.api.allowSubmit(),false);assert.match(f.tel.custom,/teléfono/);
 f.tel.value='+34 600 000 000';f.tel.handlers.input();assert.equal(f.api.allowSubmit(),true);
 f.submit.disabled=true;f.clickBack();assert.equal(f.step.textContent,'Paso 2 de 2');
});
test('estudio completo conserva validaciones y datos al volver al paso anterior',()=>{
 const f=fixture();f.operation.constraint=f.province.constraint=true;f.clickNext();
 assert.equal(f.step.textContent,'Paso 2 de 3');assert.equal(f.fieldset.disabled,false);
 assert.equal(f.api.allowSubmit(),false);assert.equal(f.price.reported,true);
 f.price.value='243517.28';f.price.constraint=f.income.constraint=true;f.clickNext();
 assert.equal(f.step.textContent,'Paso 3 de 3');assert.equal(f.submit.hidden,false);
 f.clickBack();assert.equal(f.price.value,'243517.28');f.clickNext();f.consent.constraint=true;
 f.price.constraint=false;assert.equal(f.api.allowSubmit(),false);assert.equal(f.step.textContent,'Paso 2 de 3');
 assert.equal(f.price.reported,true);
});
test('ambos HTML mantienen el endpoint, protección, consentimiento y los tres paneles',()=>{
 const fields=['tipoOperacion','labelProvincia','camposCompra','camposInversion','camposSubrogacion','camposRefinanciacion','otrosPrestamos','cuotaOtros'];
 for(const file of ['../index.html','../estudio/index.html']){
  const html=fs.readFileSync(require.resolve(file),'utf8');
  for(const key of ['project','finance','contact'])assert.ok(html.includes('data-lead-step="'+key+'"'));
  for(const id of fields)assert.ok(html.includes('id="'+id+'"'));
  assert.ok(html.includes('action="https://crm.xteca.es/api/web-leads"'));
  assert.ok(html.includes('name="consentimiento"'));
  assert.ok(html.includes('data-action="web_lead"'));
  assert.ok(html.includes('lead-steps.js?v=20261224-conversion'));
  assert.ok(html.includes('lead-form.js?v=20261224-conversion'));
 }
});
