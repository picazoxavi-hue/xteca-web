(() => {
  const box = document.getElementById('purchase-gap');
  if (!box) return;
  const fields = [...box.querySelectorAll('input')];
  const result = box.querySelector('output');
  const eur = new Intl.NumberFormat('es-ES', {style:'currency',currency:'EUR',maximumFractionDigits:2});
  function calculate() {
    if (fields.some(el => !el.validity.valid || !Number.isFinite(el.valueAsNumber))) {
      result.textContent = 'Completa los tres importes en euros sin separador de miles. El precio debe ser mayor que cero.';
      return;
    }
    const [price,costs,savings] = fields.map(el => Math.round(el.valueAsNumber*100));
    const need = Math.max(0,price+costs-savings);
    const gap = Math.max(0,need-price);
    const money = n => eur.format(n/100);
    result.textContent = 'Importe que te faltaría para comprar: '+money(need)+'. '+
      (gap ? 'Incluso si el banco financiara todo el precio, aún faltarían '+money(gap)+' para gastos.' :
       'Tu aportación cubriría los gastos previstos.');
  }
  box.addEventListener('input',calculate);
  calculate();
})();