#!/usr/bin/env python3
"""Local, read-only sanity checks for XTeca's static Spanish website. No network or dependencies."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import argparse
import xml.etree.ElementTree as ET

ORIGIN = 'https://www.xteca.es'
SITEMAP_NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
EXCLUDED = {'aviso-legal.html', 'cookies.html', 'privacidad.html', 'privacy.html', 'gracias.html', 'estudio/index.html'}
SERVICES = {'hipoteca-100-mas-gastos.html', 'hipoteca-100-sin-ahorros.html', 'hipoteca-joven.html', 'hipotecas-autonomos-pymes-sociedades.html', 'hipotecas-funcionarios.html', 'hipotecas-segunda-residencia-inversion.html', 'mejora-cambio-hipoteca.html', 'operaciones-hipotecarias-especiales.html'}

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.canonicals, self.titles, self.descriptions, self.robots, self.links, self.ids, self.og = [], [], [], [], [], set(), {}
        self.h1 = 0
        self.in_title = False
        self.title = ''
        self.related_depth = 0
        self.related_links = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'): self.ids.add(a['id'])
        if tag == 'a' and a.get('name'): self.ids.add(a['name'])
        if tag == 'title': self.in_title = True; self.title = ''
        elif tag == 'h1': self.h1 += 1
        elif tag == 'link' and 'canonical' in (a.get('rel') or '').lower().split(): self.canonicals.append(a.get('href') or '')
        elif tag == 'meta':
            name = (a.get('name') or '').lower()
            if name == 'description': self.descriptions.append(a.get('content') or '')
            if name in ('robots','googlebot'): self.robots.append(a.get('content') or '')
            if (a.get('property') or '').startswith('og:'): self.og.setdefault(a['property'], []).append(a.get('content') or '')
        elif tag == 'a' and a.get('href'):
            self.links.append(a['href'])
            if self.related_depth: self.related_links.append(a['href'])
        if tag == 'section':
            if self.related_depth or 'data-xteca-related-guides' in a: self.related_depth += 1
    def handle_endtag(self, tag):
        if tag == 'title' and self.in_title: self.titles.append(self.title.strip()); self.in_title = False
        if tag == 'section' and self.related_depth: self.related_depth -= 1
    def handle_data(self, data):
        if self.in_title: self.title += data
    def noindex(self):
        return any('noindex' in v.lower().replace(',',' ').split() or 'none' in v.lower().replace(',',' ').split() for v in self.robots)

def file_key(path):
    if path in ('', '/'): return 'index.html'
    path = unquote(path).lstrip('/')
    if path.endswith('/'): return path+'index.html'
    if not Path(path).suffix: return path+'/index.html'
    return path

def canonical_for(key):
    if key == 'index.html': return ORIGIN+'/'
    if key.endswith('/index.html'): return ORIGIN+'/'+key[:-len('index.html')]
    return ORIGIN+'/'+key

def audit(root, assets=None):
    errors, warnings = [], []
    pages = {}
    for path in sorted(root.glob('*.html'))+sorted(root.glob('*/index.html')):
        key = path.relative_to(root).as_posix(); page = Page(); page.feed(path.read_text(encoding='utf-8')); pages[key] = page
    xml = ET.parse(root/'sitemap.xml')
    locs = [x.text.strip() for x in xml.findall('s:url/s:loc',SITEMAP_NS) if x.text]
    for url,count in Counter(locs).items():
        if count>1: errors.append('Sitemap duplica '+url)
    robots = (root/'robots.txt').read_text(encoding='utf-8')
    if not any(line.strip().lower() == ('Sitemap: '+ORIGIN+'/sitemap.xml').lower() for line in robots.splitlines()): errors.append('robots.txt no anuncia sitemap canónico')
    keys=set()
    for url in locs:
        u=urlsplit(url); key=file_key(u.path)
        if u.scheme!='https' or u.netloc!='www.xteca.es' or u.query or u.fragment or url!=canonical_for(key): errors.append('URL no canónica en sitemap: '+url); continue
        keys.add(key); p=pages.get(key)
        if not p: errors.append('Sitemap apunta a HTML ausente: '+key); continue
        if p.noindex(): errors.append('Sitemap incluye página noindex: '+key)
        if p.canonicals!=[url]: errors.append('Canonical incorrecto/duplicado: '+key)
        if len(p.titles)!=1 or not p.titles[0]: errors.append('Título ausente/duplicado: '+key)
        if len(p.descriptions)!=1 or not p.descriptions[0].strip(): errors.append('Descripción ausente/duplicada: '+key)
        if p.h1!=1: errors.append('Número inesperado de H1: '+key)
    for key in sorted(set(pages)-keys-EXCLUDED):
        if not pages[key].noindex(): warnings.append('Revisar página pública fuera del sitemap: '+key)
    for key in sorted(SERVICES):
        p=pages.get(key)
        if not p: errors.append('Servicio ausente: '+key);continue
        required=('og:type','og:title','og:description','og:url','og:image')
        for name in required:
            if len(p.og.get(name,[]))!=1 or not p.og[name][0].strip(): errors.append(f'{key}: {name} ausente/duplicada')
        if p.og.get('og:url')!=[canonical_for(key)]: errors.append(f'{key}: og:url incorrecta')
        for image in p.og.get('og:image',[]):
            u=urlsplit(image); target=u.path.lstrip('/')
            if u.scheme!='https' or u.netloc!='www.xteca.es' or u.query or not ((root/target).is_file() or (assets is not None and target in assets)):
                errors.append(f'{key}: imagen social local ausente: {image}')
        if len(set(p.related_links))<2: errors.append(f'{key}: faltan enlaces a guías relacionadas')
        for href in p.related_links:
            u=urlsplit(urljoin(canonical_for(key),href)); dest=file_key(u.path)
            if u.netloc!='www.xteca.es' or dest not in keys or dest==key: errors.append(f'{key}: guía no canónica o fuera del sitemap: {href}')
    for key,p in pages.items():
        for href in set(p.links):
            if urlsplit(href).scheme.lower() in ('mailto','tel','javascript','data'): continue
            u=urlsplit(urljoin(canonical_for(key),href)); dest=file_key(u.path)
            if u.scheme not in ('http','https') or u.netloc not in ('www.xteca.es','xteca.es'): continue
            if u.path == '/index.html':
                errors.append(f'{key}: enlaza a la portada alternativa en vez de /: {href}')
            # Only HTML navigation, not images, external services or downloadable assets.
            if not (u.path.endswith(('.html','/')) or u.path==''): continue
            if dest not in pages: errors.append(f'{key}: enlace interno ausente: {href}'); continue
            if u.fragment and unquote(u.fragment) not in pages[dest].ids: warnings.append(f'{key}: revisar ancla {href}')
    # Confirm the existing confirmation page stays excluded and noindexed.
    if 'gracias.html' not in pages or not pages['gracias.html'].noindex() or 'gracias.html' in keys: errors.append('gracias.html debe permanecer noindex y fuera del sitemap')
    return len(pages),len(locs),errors,sorted(set(warnings))

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);parser.add_argument('--tracked-assets',type=Path,help='Optional newline list of verified tracked assets for partial checkout only');args=parser.parse_args()
    assets=set(args.tracked_assets.read_text().splitlines()) if args.tracked_assets else None
    pages,urls,errors,warnings=audit(args.root,assets)
    print(f'{pages} documentos HTML; {urls} URLs en sitemap; {len(errors)} errores; {len(warnings)} avisos.')
    for error in errors: print('ERROR:',error)
    for warning in warnings: print('REVISAR:',warning)
    return bool(errors)

if __name__ == '__main__': raise SystemExit(main())
