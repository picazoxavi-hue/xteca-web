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
    target.searchParams.set('modo','llamada');
    const call = document.getElementById('xt-call');
    if (call) call.href = target.href;
  }
  pins.forEach(pin => pin.addEventListener('click',() => display(pin.dataset.place)));
  town.addEventListener('change',() => display(town.value));
  display(town.value);
})();
(() => {
  const tabs = [...document.querySelectorAll('#mapa [role="tab"]')];
  if (tabs.length !== 2) return;
  const byId = id => document.getElementById(id);
  function openTab(active) {
    for (const tab of tabs) {
      tab.setAttribute('aria-selected', String(tab === active));
      tab.tabIndex = tab === active ? 0 : -1;
      byId(tab.getAttribute('aria-controls')).hidden = tab !== active;
    }
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => openTab(tab));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(t => t !== tab);
      openTab(next);
      next.focus();
    });
  }
  const zone = byId('es-zone');
  const province = byId('es-province');
  const pins = [...document.querySelectorAll('#xt-online-view .es-pin')];
  function updateLinks() {
    const name = province.value;
    const target = new URL(byId('es-go').href);
    target.searchParams.set('online',name);
    byId('es-go').href = target.href;
    target.searchParams.set('modo','llamada');
    if (byId('es-call')) byId('es-call').href = target.href;
    byId('es-chat').href = 'https://wa.me/34644921579?text=' + encodeURIComponent('Hola, XTeca. Me gustaría hacer un estudio hipotecario online para comprar en ' + name + '.');
  }
  function selectZone(id) {
    const pin = pins.find(p => p.dataset.zone === id);
    if (!pin) return;
    zone.value = id;
    pins.forEach(p => p.setAttribute('aria-pressed',String(p === pin)));
    const choices = zone.selectedOptions[0].dataset.provinces.split('|');
    province.replaceChildren(...choices.map(name => new Option(name,name)));
    byId('es-provinces').hidden = choices.length === 1;
    byId('es-title').textContent = pin.getAttribute('aria-label');
    const guide = byId('es-guide');
    if (guide) {
      const match = new Map([["Murcia",["hipotecas-murcia","Hipoteca en Murcia para segunda residencia"]],["País Vasco",["hipotecas-pais-vasco","Bróker hipotecario en el País Vasco"]],["Navarra",["hipotecas-navarra","Hipotecas para autónomos en Navarra"]],["Toledo",["hipotecas-toledo","Hipoteca en Toledo para primera vivienda"]],["Guadalajara",["hipotecas-guadalajara","Hipoteca en Guadalajara para obra nueva"]],["Asturias",["hipotecas-asturias","Hipoteca en Asturias para comprar y reformar"]],["Madrid",["hipoteca-100-madrid","Hipoteca al 100 % en Madrid"]],["Valencia",["hipotecas-sin-ahorros-valencia","Hipotecas sin ahorros en Valencia"]],["Alicante",["broker-hipotecario-alicante","Bróker hipotecario en Alicante"]],["Andalucía",["hipotecas-jovenes-andalucia","Hipotecas para jóvenes en Andalucía"]]]).get(pin.getAttribute('aria-label'));
      guide.style.display = match ? 'block' : 'none';
      if (match) {
        const path = '/' + match[0] + '.html';
        const tracking = window.XTecaAttribution;
        guide.href = tracking?.internalHref(path,location.href,tracking.currentSource()) || path;
        guide.textContent = match[1] + ' →';
      }
    }
    updateLinks();
  }
  for (const pin of pins) pin.addEventListener('click',() => selectZone(pin.dataset.zone));
  province.addEventListener('change',updateLinks);
  zone.addEventListener('change',() => selectZone(zone.value));
  byId('es-office')?.addEventListener('click', () => {
    openTab(tabs[0]);
    const office = document.querySelector('#mapa .xt-pin[data-place="castelldefels"]');
    office?.click();
    tabs[0].focus();
  });
  selectZone(zone.value);
  if (location.hash === '#xt-online') openTab(tabs[1]);
})();