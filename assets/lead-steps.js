(()=>{
  'use strict';
  const sections=['project','finance','contact'];
  const names={project:'Tu proyecto',finance:'Tu situación económica',contact:'Tus datos de contacto'};
  function stepSequence(mode){return mode==='contacto'?['project','contact']:sections.slice();}
  if(typeof module!=='undefined'&&module.exports)module.exports={stepSequence};
  if(typeof window==='undefined'||typeof document==='undefined')return;
  window.XTecaLeadSteps={initialize(form){
    const panels=Object.fromEntries(sections.map(key=>[key,form.querySelector('[data-lead-step="'+key+'"]')]));
    const finance=form.querySelector('[data-lead-finance]'),progress=form.querySelector('[data-lead-progress]'),
      progressBar=form.querySelector('[data-lead-progress-bar]'),stepLabel=form.querySelector('[data-lead-step-label]'),
      stepName=form.querySelector('[data-lead-step-name]'),back=form.querySelector('[data-lead-back]'),
      next=form.querySelector('[data-lead-next]'),submit=form.querySelector('.form-submit');
    const radioModes=Array.from(form.querySelectorAll('input[name="modalidad"]'));
    if(!finance||!progress||!progressBar||!stepLabel||!stepName||!back||!next||!submit||radioModes.length!==2||sections.some(key=>!panels[key]))return null;
    let active='project';
    const mode=()=>radioModes.find(r=>r.checked)?.value==='contacto'?'contacto':'estudio';
    const sequence=()=>stepSequence(mode());
    const fields=key=>Array.from(panels[key].querySelectorAll('input,select,textarea')).filter(field=>field.willValidate);
    function render(focus=false){
      const flow=sequence();
      if(!flow.includes(active))active='project';
      const quick=mode()==='contacto';
      progress.hidden=quick;
      finance.disabled=quick;
      for(const key of sections)panels[key].hidden=quick ? key==='finance' : key!==active;
      const index=flow.indexOf(active);
      stepLabel.textContent='Paso '+(index+1)+' de '+flow.length;
      stepName.textContent=names[active];progressBar.max=flow.length;progressBar.value=index+1;
      back.hidden=quick||index===0;next.hidden=quick||active==='contact';submit.hidden=!quick&&active!=='contact';
      if(focus){
        const heading=panels[active].querySelector('.lead-step-title');
        heading?.focus({preventScroll:true});
        heading?.scrollIntoView({block:'center',behavior:'auto'});
      }
    }
    function check(key){
      const eligible=fields(key);
      // Match the server contact syntax while allowing international numbers.
      if(key==='contact')for(const field of eligible){
        const value=field.value.trim();
        if(field.name==='nombre')field.setCustomValidity(!value?'Introduce tu nombre y apellidos.':'');
        if(field.name==='telefono')field.setCustomValidity(value&&!/^\d{7,15}$/.test(value.replace(/[ +().-]/g,''))?'Introduce un teléfono válido (7–15 dígitos).':'');
      }
      const invalid=eligible.find(field=>!field.validity.valid);
      if(!invalid)return true;
      if(active!==key){active=key;render();}
      invalid.reportValidity();return false;
    }
    function advance(){
      if(submit.disabled||!check(active))return false;
      const flow=sequence(),index=flow.indexOf(active);
      if(index<flow.length-1){active=flow[index+1];render(true);}
      return false;
    }
    next.addEventListener('click',advance);
    back.addEventListener('click',()=>{
      if(submit.disabled)return;
      const flow=sequence(),index=flow.indexOf(active);
      if(index>0){active=flow[index-1];render(true);}
    });
    radioModes.forEach(input=>input.addEventListener('change',()=>{active='project';render();}));
    for(const field of fields('contact'))if(field.name==='nombre'||field.name==='telefono')field.addEventListener('input',()=>field.setCustomValidity(''));
    // Browser validation cannot focus controls in a hidden step. Validate each
    // relevant step explicitly, and bring invalid controls into view.
    form.noValidate=true;progress.hidden=false;render();
    return {
      allowSubmit(){
        if(mode()!=='contacto'&&active!=='contact')return advance();
        return sequence().every(check);
      },
      resync(){render();}
    };
  }};
})();
