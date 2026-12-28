(() => {
  const town = document.getElementById('xt-town');
  const link = document.getElementById('xt-go');
  const pins = [...document.querySelectorAll('#mapa .xt-pin')];
  if (!town || !link || !pins.length) return;
  const money = new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0});
  const viewport = document.querySelector('#mapa .xt-window');
  const zoom = document.querySelector('#mapa .xt-zoom');
  function center(pin) {
    if (!viewport || !pin) return;
    viewport.scrollLeft = pin.offsetLeft - viewport.clientWidth / 2;
    viewport.scrollTop = pin.offsetTop - viewport.clientHeight / 2;
  }
  zoom?.addEventListener('click', () => {
    const expanded = viewport.classList.toggle('is-expanded');
    zoom.textContent = expanded ? '− Ver mapa completo' : '＋ Ampliar mapa';
    zoom.setAttribute('aria-pressed',String(expanded));
    if (expanded) center(pins.find(pin => pin.dataset.place === town.value));
    else viewport.scrollTo(0,0);
  });
  function display(key) {
    const pin = pins.find(item => item.dataset.place === key);
    if (!pin) return;
    town.value = key;
    if (viewport?.classList.contains('is-expanded')) center(pin);
    for (const item of pins) item.setAttribute('aria-pressed',String(item === pin));
    document.getElementById('xt-city').textContent = pin.dataset.city || pin.getAttribute('aria-label');
    const price = Number(pin.dataset.price);
    document.getElementById('xt-price').textContent = money.format(price);
    document.getElementById('xt-loan').textContent = money.format(price * .9);
    document.getElementById('xt-own').textContent = money.format(price * .1);
    const target = new URL(link.href);
    target.searchParams.set('municipio',key);
    link.href = target.href;
  }
  pins.forEach(pin => pin.addEventListener('click',() => display(pin.dataset.place)));
  town.addEventListener('change',() => display(town.value));
  display(town.value);
})();