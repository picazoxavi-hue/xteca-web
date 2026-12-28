(() => {
  'use strict';
  function compare({rent,home,down,stay,fees,owner,term,tin,exit}) {
    const n=term*12, months=stay*12, r=tin/1200, principal=home-down;
    const payment=r ? principal*r/-Math.expm1(-n*Math.log1p(r)) : principal/n;
    const paid=Math.min(months,n);
    const balance=paid===n ? 0 : r ? payment*-Math.expm1(-(n-paid)*Math.log1p(r))/r : principal*(n-paid)/n;
    const capital=principal-balance;
    const interest=Math.max(0,payment*paid-capital);
    const buyCost=fees+owner*months+interest+exit, rentCost=rent*months;
    return {payment,balance,capital,interest,buyCost,rentCost};
  }
  if(typeof module!=='undefined') module.exports={compare};
  if(typeof document==='undefined') return;
  const el=id=>document.getElementById(id);
  const euro=n=>n.toLocaleString('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:2});
  const fields=[...el('rent-buy').querySelectorAll('input')];
  let comparison='';
  function render(){
    const f=Object.fromEntries(fields.map(input=>[input.id.slice(3),input.valueAsNumber]));
    const invalid=fields.find(input=>!input.validity.valid);
    const error=invalid ? 'Revisa el campo «'+invalid.labels[0].textContent.trim()+'».' :
      f.down>f.home ? 'La entrada no puede superar el precio de compra.' : '';
    el('rv-error').textContent=error;
    el('rv-error').hidden=!error;
    el('rv-output').hidden=!!error;
    if(error){
      if(invalid?.closest('details')) el('rv-settings').open=true;
      el('rv-hints').textContent='';
      el('rv-title').textContent='Revisa tus datos';
      comparison='';return;
    }
    const a=compare(f), diff=Math.round((a.rentCost-a.buyCost)*100)/100;
    const costs=[a.rentCost,a.buyCost];
    const years=f.stay===1?'1 año':f.stay+' años';
    const hints=f.term+' años · '+f.tin+' % TIN fijo · Compra: '+euro(f.fees)+' de gastos · Propietario: '+euro(f.owner)+'/mes · Venta: '+euro(f.exit);
    el('rv-hints').textContent=hints;
    el('rv-title').textContent='Coste en '+years;
    el('rv-best').textContent=diff===0?'Ambas opciones cuestan lo mismo':(diff>0?'Comprar':'Alquilar')+' costaría menos en este ejemplo';
    el('rv-diff').textContent=euro(Math.abs(diff));
    const flow='Alquiler: '+euro(f.rent)+'/mes. Compra: '+euro(a.payment+f.owner)+'/mes'+(f.stay>f.term?' durante los primeros '+f.term+' años. Después, '+euro(f.owner)+'/mes.':'.');
    el('rv-flow').textContent=flow;
    costs.forEach((v,i)=>{
      el('rv-total'+i).textContent=euro(v);
      el('rv-bar'+i).style.width=v/Math.max(...costs)*100+'%';
    });
    [f.down+f.fees,a.payment,f.owner,a.interest,a.capital,a.balance].forEach((v,i)=>el('rv-v'+i).textContent=euro(v));
    comparison=['Alquiler o compra · '+years,'Precio: '+euro(f.home)+' · Entrada: '+euro(f.down),hints,flow,'Hipoteca: '+euro(f.home-f.down)+' · Cuota: '+euro(a.payment),'Costes: alquiler '+euro(a.rentCost)+' · compra '+euro(a.buyCost),'Pendiente: '+euro(a.balance)+' · Intereses: '+euro(a.interest),el('rv-best').textContent+' · Diferencia: '+euro(Math.abs(diff))].join('\n');
  }
  fields.forEach(input=>input.addEventListener('input',render));
  window.addEventListener('pageshow',render);
  render();
  const dialog=el('sim-contact'),form=el('sim-request'),share=el('rv-share');
  function summary(id){
    if(id==='rent-buy')return comparison;
    if(id==='capacity')return el('cap-loan').textContent==='—'?'':[
      'Hipoteca máxima orientativa · 35 % · 30 años · 3 % TIN',
      'Ingresos netos/mes: '+el('cap-pay').value.trim()+' · Préstamos/mes: '+el('cap-debt').value.trim()+' (euros)',
      'Hipoteca: '+el('cap-loan').textContent+' · Cuota: '+el('cap-monthly').textContent].join('\n');
    if(el('monthly').textContent==='—')return '';
    const optional=['income','debts','expenses'].map((key,i)=>{
      const field=el(key);
      if(!field.value || field.valueAsNumber<0 || field.valueAsNumber>Number(field.max))return '';
      return ['Ingresos/mes','Préstamos/mes','Gastos de compra'][i]+': '+euro(field.valueAsNumber);
    }).filter(Boolean);
    return ['Compra · Precio: '+euro(el('price').valueAsNumber)+' · Entrada: '+el('deposit').textContent,
      el('loanLabel').textContent,'Cuota: '+el('monthly').textContent,...optional].join('\n');
  }
  for(const id of ['capacity','by-price','rent-buy']){
    const link=el(id).querySelector('.sim-cta a');
    if(!link||!dialog.showModal)continue;
    link.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      const text=summary(id);
      el('rv-summary').textContent=text;
      el('rv-preview').hidden=el('rv-opt').hidden=!text;
      share.disabled=!text;
      share.checked=false;
      dialog.showModal();
      dialog.scrollTop=0;
    });
  }
  dialog.querySelector('.rv-close').addEventListener('click',()=>dialog.close());
  form.addEventListener('formdata',event=>{
    const text=el('rv-summary').textContent;
    const include=share.checked&&!share.disabled&&text;
    event.formData.set('mensaje','Solicitud de llamada desde el simulador XTeca.'+(include?'\nResumen orientativo adjuntado por el cliente:\n'+text:''));
  });
  const phone=form.elements.namedItem('telefono');
  const validate=()=>phone.setCustomValidity(/^\d{7,15}$/.test(phone.value.replace(/[ +().-]/g,''))?'':'Revisa el teléfono de contacto.');
  phone.addEventListener('input',validate);
})();