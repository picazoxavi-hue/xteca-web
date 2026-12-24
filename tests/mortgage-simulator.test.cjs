const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateMortgage } = require('../assets/mortgage-simulator.js');

const scenario = { price: 250000, savings: 50000, years: 30, rate: 3 };
test('cuota francesa e intereses positivos', () => {
  const x = calculateMortgage(scenario);
  assert.equal(x.principal, 200000);
  assert.equal(x.ltv, 80);
  assert.ok(Math.abs(x.payment - 843.208067) < 0.01);
  assert.ok(Math.abs(x.total - 303554.9) < 1);
  assert.ok(Math.abs(x.interest - (x.total - x.principal)) < 0.01);
});
test('TIN cero y plazo mínimo', () => {
  const x = calculateMortgage({ ...scenario, years: 5, rate: 0 });
  assert.equal(x.payment, 200000 / 60);
  assert.equal(x.interest, 0);
});
test('aportación superior al precio no da deuda o desembolso ficticio', () => {
  const x = calculateMortgage({ ...scenario, savings: 400000, expenses: 20000 });
  assert.equal(x.deposit, 250000);
  assert.equal(x.principal, 0);
  assert.equal(x.payment, 0);
  assert.equal(x.initialCash, 270000);
});
test('gastos desconocidos no se confunden con cero', () => {
  assert.equal(calculateMortgage({ ...scenario, expenses: '' }).initialCash, null);
  assert.equal(calculateMortgage({ ...scenario, expenses: 0 }).initialCash, 50000);
  assert.equal(calculateMortgage({ ...scenario, expenses: 25000 }).initialCash, 75000);
});
test('ratios hipotecario y global diferentes', () => {
  const x = calculateMortgage({ ...scenario, income: 3000, debts: 300 });
  assert.ok(Math.abs(x.combinedRatio - x.mortgageRatio - 10) < 1e-10);
  assert.equal(calculateMortgage({ ...scenario, income: 0 }).combinedRatio, null);
});
test('límites coinciden con controles; resultado finito', () => {
  const x = calculateMortgage({ price: 2000000, savings: -1, years: 90, rate: 30 });
  assert.equal(x.price, 1500000);
  assert.equal(x.years, 40);
  assert.equal(x.rate, 15);
  assert.equal(x.deposit, 0);
  assert.ok(Number.isFinite(x.payment));
});

test('integración con controles: gastos, deuda, TIN preciso y entrada vacía', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const defaults = {
    price: [250000, 40000, 1500000], savings: [50000, 0, 1000000],
    years: [30, 5, 40], rate: [2.95, 0, 15],
    income: [3000, 0, 100000], debts: [300, 0, 50000], expenses: [25000, 0, 1500000],
  };
  const elements = new Map();
  for (const [id, [v, min, max]] of Object.entries(defaults)) {
    elements.set(id, { value: String(v), min: String(min), max: String(max), style: {},
      handlers: {}, addEventListener(event, fn) { this.handlers[event] = fn; } });
  }
  for (const id of ['priceRange', 'savingsRange', 'yearsRange', 'rateRange',
    'monthly', 'loanLabel', 'loan', 'ltv', 'interest', 'total', 'deposit', 'initialCash',
    'cashNote', 'meter', 'affordability']) {
    elements.set(id, { style: {}, handlers: {}, textContent: '', addEventListener(event, fn) { this.handlers[event] = fn; } });
  }
  const doc = { getElementById: id => elements.get(id) };
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/mortgage-simulator.js'), 'utf8'), { document: doc, Intl });
  assert.match(elements.get('loanLabel').textContent, /2,95%/);
  assert.match(elements.get('affordability').textContent, /esfuerzo conjunto/);
  assert.notEqual(elements.get('initialCash').textContent, '—');
  const price = elements.get('price');
  price.value = '';
  price.handlers.input();
  assert.equal(elements.get('monthly').textContent, '—');
  price.value = '250000';
  price.handlers.input();
  assert.notEqual(elements.get('monthly').textContent, '—');
});

test('no convierte importes opcionales desconocidos o fuera de rango en cero', () => {
  for (const expenses of [null, '', ' ', -1, 1500001, 'error']) assert.equal(calculateMortgage({...scenario, expenses}).initialCash, null);
  const x = calculateMortgage({...scenario, income:3000, debts:''});
  assert.ok(x.mortgageRatio > 0);
  assert.equal(x.combinedRatio, null);
  assert.equal(calculateMortgage({...scenario, income:3000, debts:0}).combinedRatio,x.mortgageRatio);
  assert.equal(calculateMortgage({...scenario, income:-1, debts:25}).mortgageRatio,null);
  assert.equal(calculateMortgage({...scenario, income:3000, debts:50001}).combinedRatio,null);
});
