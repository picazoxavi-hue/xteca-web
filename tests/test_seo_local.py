"""Regression tests for the two targeted XTeca guides and their safe conversion path."""
from pathlib import Path
import re,json,unittest,xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
ORIGIN='https://www.xteca.es'
BCN='hipotecas-barcelona.html'
AUTO='hipoteca-autonomos-documentacion.html'
def page(f):return (ROOT/f).read_text(encoding='utf-8')
def metadata(f):return [json.loads(v) for v in re.findall(r'<script type="application/ld\+json">(.*?)</script>',page(f),re.S)]
class LocalSeoTests(unittest.TestCase):
    def test_articles_unique_and_indexable(self):
        locs=[x.text for x in ET.parse(ROOT/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
        self.assertEqual(len(locs),len(set(locs)))
        for f in (BCN,AUTO):
            s=page(f);canonical=ORIGIN+'/'+f
            self.assertEqual(locs.count(canonical),1)
            self.assertIn(f'<link rel="canonical" href="{canonical}">',s)
            self.assertIn(f'<meta property="og:url" content="{canonical}">',s)
            objects=metadata(f)
            art=next(o for o in objects if o['@type']=='Article')
            trail=next(o for o in objects if o['@type']=='BreadcrumbList')['itemListElement']
            self.assertEqual(art['mainEntityOfPage'],canonical)
            self.assertEqual(trail[-1]['item'],canonical)
            self.assertIn(f'<h1>{art["headline"]}</h1>',s)
            self.assertIn(trail[-1]['name'],s)
            self.assertIn('<meta name="robots" content="index,follow">',s)
            self.assertNotIn('<form',s.lower())
            self.assertRegex(s,r'href="/estudio/(?:\?[^"]+)?"')
            self.assertRegex(s,r'href="/?simulador-hipoteca\.html"')
            self.assertRegex(s,r'<script src="/script\.js(?:\?[^"]+)?">')
            self.assertNotIn('aggregateRating',s)
            self.assertIn('No constituye una oferta',s)
    def test_link_paths_are_specific(self):
        expected={BCN:('index.html','blog.html','hipoteca-100-sin-ahorros.html','hipoteca-100-mas-gastos.html','hipoteca-joven.html','como-conseguir-hipoteca-100-sin-ahorros.html','cuanto-dinero-necesito-para-comprar-vivienda.html'),
                  AUTO:('index.html','blog.html','hipotecas-autonomos-pymes-sociedades.html','preparar-perfil-antes-de-pedir-hipoteca.html')}
        for guide,pages in expected.items():
            for f in pages:self.assertIn(f'href="{guide}"',page(f),f)
    def test_local_material_limitations_and_sources_visible(self):
        s=page(BCN)
        for t in ('25.000 €','250.000 €','tarifa general del 10 %','valor de referencia','cédula de habitabilidad','50.000 €','0 %','no una subvención a fondo perdido','de forma permanente','aprobación por el banco','impuestos de compraventa','atc.gencat.cat','icf.cat','habitatge.gencat.cat'):
            self.assertIn(t,s)
    def test_self_employed_documents_neither_mandatory_nor_personal_upload(self):
        s=page(AUTO)
        for t in ('No todas las entidades','modelos 130 o 131','si proceden','cuando exista obligación','No envíes DNI','canal seguro','no existe aprobación automática','sede.agenciatributaria.gob.es','clientebancario.bde.es'):
            self.assertIn(t,s)
if __name__=='__main__':unittest.main()
