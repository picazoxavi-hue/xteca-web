(() => {
  'use strict';
  const channels = new Set(['instagram', 'facebook', 'tiktok', 'linkedin', 'youtube', 'google', 'bing', 'inmobiliaria', 'web']);
  const siteHosts = new Set(['xteca.es', 'www.xteca.es']);
  function normalizeSource(value) {
    if (typeof value !== 'string' || value.length > 32) return null;
    const source = value.trim().toLowerCase();
    return channels.has(source) ? source : null;
  }
  function referrerSource(referrer) {
    try {
      const url = new URL(referrer);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
      const host = url.hostname.toLowerCase();
      const matches = domain => host === domain || host.endsWith('.' + domain);
      if (matches('instagram.com')) return 'instagram';
      if (matches('facebook.com') || matches('fb.com')) return 'facebook';
      if (matches('tiktok.com')) return 'tiktok';
      if (matches('linkedin.com') || matches('lnkd.in')) return 'linkedin';
      if (matches('youtube.com') || matches('youtu.be')) return 'youtube';
      if (['google.com', 'google.es', 'google.cat'].some(matches)) return 'google';
      if (matches('bing.com')) return 'bing';
    } catch { /* Missing or malformed referrer. */ }
    return null;
  }
  function sourceFrom(search, referrer) {
    const values = new URLSearchParams(search).getAll('utm_source');
    return (values.length === 1 ? normalizeSource(values[0]) : null) || referrerSource(referrer) || 'web';
  }
  // No cookies, localStorage, advertising identifiers or full referrer URLs.
  // Propagate only the canonical channel on first-party content links.
  function internalHref(href, base, source) {
    if (!href || href.startsWith('#') || !normalizeSource(source) || source === 'web') return null;
    try {
      const url = new URL(href, base);
      if (url.protocol !== 'https:' || !siteHosts.has(url.hostname) || url.port || url.username || url.password) return null;
      if (!(/\.html$/i.test(url.pathname) || url.pathname.endsWith('/'))) return null;
      if (/\/(?:gracias|privacidad|privacy|cookies|aviso-legal)\.html$/i.test(url.pathname)) return null;
      const existing = url.searchParams.getAll('utm_source');
      if (existing.length === 1 && normalizeSource(existing[0])) return null;
      url.searchParams.set('utm_source', source);
      return url.href;
    } catch { return null; }
  }
  function currentSource() { return sourceFrom(window.location.search, document.referrer); }
  const api = { normalizeSource, referrerSource, sourceFrom, internalHref, currentSource };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.XTecaAttribution = api;

  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.site-header .nav');
  if (nav && !nav.querySelector('.nav-partners')) {
    const link = document.createElement('a');
    link.className = 'nav-partners';
    link.href = '/colaboradores.html';
    link.textContent = "Colaboradores & API's";
    const cta = nav.querySelector('.nav-cta');
    if (cta) nav.insertBefore(link, cta); else nav.append(link);
  }
  if (menuButton && nav) {
    menuButton.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.textContent = open ? '×' : '☰';
    });
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      nav.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.textContent = '☰';
    }));
  }
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
  const source = currentSource();
  document.querySelectorAll('a[href]:not([download])').forEach(a => {
    const href = internalHref(a.getAttribute('href'), window.location.href, source);
    if (href) a.setAttribute('href', href);
  });
})();
