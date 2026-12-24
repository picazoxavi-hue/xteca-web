(() => {
  'use strict';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(value)) ? Number(value) : min));

  const optionalAmount = (value, max) => {
    if (value === null || value === undefined || (typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
  };
  function calculateMortgage({ price, savings, years, rate, income = null, debts = null, expenses = null }) {
    price = clamp(price, 40000, 1500000);
    savings = clamp(savings, 0, 1000000);
    years = Math.round(clamp(years, 5, 40));
    rate = clamp(rate, 0, 15);
    income = optionalAmount(income, 100000);
    debts = optionalAmount(debts, 50000);
    expenses = optionalAmount(expenses, 1500000);
    const deposit = Math.min(price, savings);
    const principal = price - deposit;
    const months = years * 12;
    const r = rate / 1200;
    const payment = principal === 0 ? 0 : r === 0 ? principal / months :
      principal * r / -Math.expm1(-months * Math.log1p(r));
    const total = payment * months;
    return {
      price, deposit, years, rate, principal, payment, total,
      interest: Math.max(0, total - principal),
      ltv: principal / price * 100,
      mortgageRatio: income > 0 ? payment / income * 100 : null,
      combinedRatio: income > 0 && debts !== null ? (payment + debts) / income * 100 : null,
      initialCash: expenses !== null ? deposit + expenses : null,
      income, debts,
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { calculateMortgage };
  if (typeof document === 'undefined') return;

  const money = n => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
  const percent = n => n.toLocaleString('es-ES', { maximumFractionDigits: 1 }) + '%';
  const el = id => document.getElementById(id);
  const value = id => el(id).value;
  function sync(a, b) {
    const number = el(a), slider = el(b);
    number.addEventListener('input', () => { slider.value = number.value; render(); });
    slider.addEventListener('input', () => { number.value = slider.value; render(); });
    number.addEventListener('change', () => {
      if (number.value !== '') {
        const normalized = clamp(number.value, Number(number.min), Number(number.max));
        number.value = String(a === 'years' ? Math.round(normalized) : normalized);
        slider.value = number.value;
      }
      render();
    });
  }
  function text(id, value) { el(id).textContent = value; }
  function render() {
    const required = ['price', 'savings', 'years', 'rate'];
    const valid = required.every(id => {
      const field = el(id), num = Number(field.value);
      return field.value !== '' && Number.isFinite(num) && num >= Number(field.min) &&
        num <= Number(field.max) && (id !== 'years' || Number.isInteger(num));
    });
    if (!valid) {
      ['monthly', 'loan', 'ltv', 'interest', 'total', 'deposit', 'initialCash'].forEach(id => text(id, '—'));
      text('loanLabel', 'Revisa el precio, la aportación, el plazo y el interés.');
      text('cashNote', 'Completa los datos de la simulación para calcular el desembolso.');
      text('affordability', 'Completa los datos para estimar el esfuerzo mensual.');
      el('meter').style.width = '0%';
      return;
    }
    const res = calculateMortgage({
      price: value('price'), savings: value('savings'), years: value('years'), rate: value('rate'),
      income: value('income'), debts: value('debts'), expenses: value('expenses'),
    });
    text('monthly', money(res.payment));
    text('loanLabel', 'Importe de hipoteca: ' + money(res.principal) + ' · ' + res.years + ' años · TIN ' + res.rate.toLocaleString('es-ES', { maximumFractionDigits: 2 }) + '%');
    text('loan', money(res.principal));
    text('ltv', percent(res.ltv));
    text('interest', money(res.interest));
    text('total', money(res.total));
    text('deposit', money(res.deposit));
    text('initialCash', res.initialCash === null ? '—' : money(res.initialCash));
    text('cashNote', res.initialCash === null
      ? (value('expenses').trim() ? 'Revisa el importe de gastos: debe estar entre 0 y 1.500.000 €.' : 'Introduce una estimación de impuestos y gastos para conocer el desembolso inicial.')
      : 'Suma de la aportación al precio y los gastos que has introducido. No verifica que cubra todos los costes reales.');
    el('meter').style.width = Math.min(100, res.combinedRatio ?? res.mortgageRatio ?? 0) + '%';
    let msg = 'Añade tus ingresos para estimar el peso de la hipoteca y otras cuotas en tu economía.';
    if (res.mortgageRatio !== null) {
      msg = 'La cuota hipotecaria equivale al ' + percent(res.mortgageRatio) + ' de los ingresos netos mensuales.';
      if (res.combinedRatio === null) msg += ' Indica las demás cuotas (0 si no existen) para estimar el esfuerzo conjunto.';
      else if (res.debts > 0) msg += ' Incluyendo las demás cuotas, el esfuerzo conjunto es del ' + percent(res.combinedRatio) + '.';
      if (res.combinedRatio === null) msg += ' El estudio debe considerar todas tus obligaciones.';
      else if (res.combinedRatio > 35) msg += ' Es un nivel de esfuerzo elevado como referencia orientativa.';
      else if (res.combinedRatio > 30) msg += ' Conviene revisar el resto de gastos y deudas.';
      else msg += ' Recuerda que la entidad analizará tu solvencia completa.';
    }
    text('affordability', msg);
  }
  sync('price', 'priceRange');
  sync('savings', 'savingsRange');
  sync('years', 'yearsRange');
  sync('rate', 'rateRange');
  ['income', 'debts', 'expenses'].forEach(id => el(id).addEventListener('input', render));
  render();
})();
