"""Synthetic local regression tests for the SEO auditor."""
import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('seo_audit',Path(__file__).resolve().parents[1]/'scripts/check-seo.py')
seo=importlib.util.module_from_spec(spec);spec.loader.exec_module(seo)

class SeoTests(unittest.TestCase):
    def setUp(self):
        self.temp=TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.root=Path(self.temp.name)
        self.service='servicio.html';self.base=seo.ORIGIN
        p=patch.object(seo,'SERVICES',{self.service});p.start();self.addCleanup(p.stop)
        p=patch.object(seo,'EXCLUDED',{'gracias.html'});p.start();self.addCleanup(p.stop)
        self.write('robots.txt',f'User-agent: *\nAllow: /\nSitemap: {self.base}/sitemap.xml\n')
        self.write('sitemap.xml',self.sitemap(['/','/servicio.html','/guia.html']))
        self.write('index.html',self.page('/', '<a href="https://www.xteca.es">Inicio</a>'))
        self.write('guia.html',self.page('/guia.html','<a href="/">Inicio</a>'))
        self.write('servicio.html',self.page('/servicio.html','<section data-xteca-related-guides><a href="/">Inicio</a><a href="guia.html">Guía</a></section>',service=True))
        self.write('gracias.html','<meta name="robots" content="noindex,follow"><h1>Gracias</h1>')
        (self.root/'foto.webp').write_bytes(b'synthetic test asset')
    def write(self,path,contents): (self.root/path).write_text(contents,encoding='utf-8')
    def sitemap(self,paths): return '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{self.base}{x}</loc></url>' for x in paths)+'</urlset>'
    def page(self,route,body,service=False):
        url=self.base+route
        og=''.join(f'<meta property="og:{k}" content="{v}">' for k,v in {'type':'website','title':'Servicio','description':'Descripción','url':url,'image':self.base+'/foto.webp'}.items()) if service else ''
        return f'<html><head><title>Ejemplo</title><link rel="canonical" href="{url}"><meta name="description" content="Descripción">{og}</head><body><h1>Ejemplo</h1>{body}</body></html>'
    def errors(self):return seo.audit(self.root)[2]
    def test_valid_site_and_host_without_slash(self):self.assertEqual(self.errors(),[])
    def test_duplicate_and_noncanonical_sitemap(self):
        self.write('sitemap.xml',self.sitemap(['/','/servicio.html','/guia.html','/guia.html','/guia.html?utm_source=google']))
        errors=self.errors();self.assertTrue(any('duplica' in x for x in errors));self.assertTrue(any('no canónica' in x for x in errors))
    def test_sitemap_cannot_include_noindex(self):
        self.write('sitemap.xml',self.sitemap(['/','/servicio.html','/guia.html','/gracias.html']))
        self.assertTrue(any('noindex' in x for x in self.errors()))
    def test_broken_internal_link(self):
        self.write('guia.html',self.page('/guia.html','<a href="ausente.html">Enlace</a>'))
        self.assertTrue(any('enlace interno ausente' in x for x in self.errors()))
    def test_related_and_image_checks(self):
        self.write('servicio.html',self.page('/servicio.html','<p>Sin guías</p>',service=True));(self.root/'foto.webp').unlink()
        errors=self.errors();self.assertTrue(any('faltan enlaces' in x for x in errors));self.assertTrue(any('imagen social local ausente' in x for x in errors))
    def test_homepage_alias_is_not_linked(self):
        self.write('guia.html',self.page('/guia.html','<a href="/index.html#inicio">Inicio alternativo</a>'))
        self.assertTrue(any('portada alternativa' in x for x in self.errors()))
    def test_robots_and_canonical(self):
        self.write('robots.txt','User-agent: *\nAllow: /\n');self.write('guia.html',self.page('/wrong.html',''))
        errors=self.errors();self.assertTrue(any('robots.txt' in x for x in errors));self.assertTrue(any('Canonical incorrecto' in x for x in errors))
if __name__=='__main__':unittest.main()
