(() => {
  'use strict';
  function cents(input) {
    const raw = input.trim().replace(/\s*€$/, '');
    const str = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(raw) ? raw.replace(/\./g, '') : raw;
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(str)) return null;
    const value = Math.round(Number(str.replace(',','.')) * 100);
    return value <= 99999999 ? value : null;
  }
  function capacity(income, debts) {
    const limit = Math.floor(income * 35 / 100);
    const payment = Math.max(0,limit - debts);
    const r = 0.03 / 12;
    const loan = Math.floor(payment / 100 * -Math.expm1(-360 * Math.log1p(r)) / r);
    return {limit,payment,loan};
  }
  if (typeof module !== 'undefined') module.exports = {cents,capacity};
  if (typeof document === 'undefined') return;
  const byId = id => document.getElementById(id);
  const picker = document.querySelector('.sim-switch');
  const buttons = [...picker.querySelectorAll('button')];
  const pay = byId('cap-pay'), debt = byId('cap-debt');
  const detail = byId('cap-detail'), status = byId('cap-status');
  const intro = detail.textContent, help = status.textContent;
  const money = n => n.toLocaleString('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2});
  function render(){
    const a = cents(pay.value), b = cents(debt.value);
    const badIncome = Boolean(pay.value.trim()) && !a;
    const badDebt = Boolean(debt.value.trim()) && b === null;
    pay.setAttribute('aria-invalid',String(badIncome));
    debt.setAttribute('aria-invalid',String(badDebt));
    status.textContent = badIncome ? 'Introduce ingresos superiores a 0 y menores de un millón de euros.' :
      badDebt ? 'Indica cuotas de 0 a 999.999,99 €.' : help;
    const result = a && b !== null ? capacity(a,b) : null;
    byId('cap-loan').textContent = result ? money(result.loan) : '—';
    byId('cap-monthly').textContent = result ? money(result.payment/100) + ' / mes' : '—';
    detail.textContent = !result ? intro : !result.payment ?
      'Tus cuotas actuales alcanzan o superan el 35 % de los ingresos. Con este criterio no queda margen para otra cuota.' :
      'El 35 % de tus ingresos son ' + money(result.limit/100) + '. Al restar ' + money(b/100) + ' de otros préstamos, quedan ' + money(result.payment/100) + ' al mes para la hipoteca.';
  }
  function select(button) {
    for (const item of buttons) {
      item.setAttribute('aria-pressed',String(item === button));
      byId(item.getAttribute('aria-controls')).hidden = item !== button;
    }
  }
  for(const button of buttons) button.addEventListener('click',()=>select(button));
  for(const input of [pay,debt]) input.addEventListener('input',render);
  window.addEventListener('pageshow',render);
  render();
  function route(){
    const target = buttons.find(btn=>btn.getAttribute('aria-controls')===location.hash.slice(1));
    select(target || buttons[0]);
  }
  window.addEventListener('hashchange',route);
  route();
  picker.hidden = false;
})();