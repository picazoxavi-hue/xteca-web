"""Regression checks for the new cash-at-purchase guide and truthful metadata."""
from pathlib import Path
from html.parser import HTMLParser
import re
import json
import unittest
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
ORIGIN='https://www.xteca.es'
GUIDE='cuanto-dinero-necesito-para-comprar-vivienda.html'

def html(name): return (ROOT/name).read_text(encoding='utf-8')
def objects(name):
    return [json.loads(v) for v in re.findall(r'<script type="application/ld\+json">(.*?)</script>',html(name),re.S)]
def canonical(name):
    return re.search(r'<link rel="canonical" href="([^"]+)">',html(name)).group(1)

class ContentTests(unittest.TestCase):
    def test_guide_visible_example_and_calculations(self):
        s=html(GUIDE)
        for percent in (80,90,100):
            loan=250000*percent//100
            down=250000-loan
            format_eur=lambda n: f'{n:,}'.replace(',','.')+' €'
            fragment=re.search(r'<tr[^>]*><th scope="row"[^>]*>'+str(percent)+r' %</th>.*?</tr>',s).group(0)
            for amount in (loan,down,down+25000):
                self.assertIn(format_eur(amount),fragment)
        self.assertIn('cifra inventada',s)
        self.assertIn('no es una estimación fiscal',s)
        self.assertIn('entidad prestamista',s)
        self.assertIn('clientebancario.bde.es',s)

    def test_guide_navigation_and_indexability(self):
        for f in ('index.html','blog.html','hipoteca-100-mas-gastos.html','hipoteca-100-sin-ahorros.html','como-conseguir-hipoteca-100-sin-ahorros.html','simulador-hipoteca.html'):
            self.assertIn(f'href="{GUIDE}"',html(f),f)
        locs=[x.text for x in ET.parse(ROOT/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
        self.assertEqual(locs.count(ORIGIN+'/'+GUIDE),1)
        self.assertEqual(canonical(GUIDE),ORIGIN+'/'+GUIDE)
        self.assertIn('href="/estudio/"',html(GUIDE))
        self.assertIn('href="simulador-hipoteca.html"',html(GUIDE))
        self.assertRegex(html(GUIDE),r'<script src="/script\.js(?:\?[^"]+)?">')
        self.assertNotIn('<form',html(GUIDE).lower())

    def test_article_metadata_and_breadcrumbs(self):
        files=(GUIDE,'como-conseguir-hipoteca-100-sin-ahorros.html','preparar-perfil-antes-de-pedir-hipoteca.html','comparar-ofertas-hipotecarias.html','reunificacion-de-deudas.html','blog.html')
        for f in files:
            obj=objects(f)
            crumb=next(o for o in obj if o['@type']=='BreadcrumbList')
            entries=crumb['itemListElement']
            self.assertEqual([x['position'] for x in entries],list(range(1,len(entries)+1)))
            self.assertEqual(entries[0]['item'],ORIGIN+'/')
            self.assertEqual(entries[-1]['item'],canonical(f))
            for entry in entries:
                self.assertIn(entry['name'],html(f))
            if f!= 'blog.html':
                art=next(o for o in obj if o['@type']=='Article')
                self.assertEqual(art['mainEntityOfPage'],canonical(f))

    def test_homepage_organization_matches_visible_contact(self):
        graph=next(o['@graph'] for o in objects('index.html') if '@graph' in o)
        org=next(o for o in graph if o['@type']=='Organization')
        site=next(o for o in graph if o['@type']=='WebSite')
        self.assertEqual(org['url'],ORIGIN+'/')
        self.assertEqual(site['publisher']['@id'],org['@id'])
        self.assertIn(org['email'],html('index.html'))
        self.assertIn(org['telephone'].lstrip('+'),html('index.html'))
        self.assertNotIn('aggregateRating',org)
        self.assertNotIn('address',org)

if __name__=='__main__': unittest.main()
