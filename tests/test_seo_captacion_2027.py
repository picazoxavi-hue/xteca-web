"""Local service page, canonical URL, source-compatible conversion and social identity."""
from pathlib import Path
import json,re,unittest,xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlparse,parse_qs

ROOT=Path(__file__).resolve().parents[1]
LOCAL='hipotecas-castelldefels.html'
ORIGIN='https://www.xteca.es'
def html(name):return (ROOT/name).read_text()
class Links(HTMLParser):
    def __init__(self,s):
        super().__init__();self.links=[];self.feed(s)
    def handle_starttag(self,tag,attrs):
        if tag=='a' and 'href' in dict(attrs):self.links.append(dict(attrs)['href'])
class CaptureSeoTests(unittest.TestCase):
    def test_local_page_canonical_and_inbound_links(self):
        s=html(LOCAL);url=ORIGIN+'/'+LOCAL
        locs=[x.text for x in ET.parse(ROOT/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
        self.assertEqual(locs.count(url),1)
        self.assertIn(f'<link rel="canonical" href="{url}">',s)
        self.assertIn(f'<meta property="og:url" content="{url}">',s)
        self.assertEqual(s.count('<h1>'),1)
        for f in ('index.html','hipotecas-barcelona.html','hipotecas-baix-llobregat-sitges.html'):
            self.assertTrue(any(urlparse(a).path.lstrip('/')==LOCAL for a in Links(html(f)).links),f)
        graph=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',s,re.S)[1])['@graph']
        self.assertEqual(graph[0]['about']['areaServed']['name'],'Castelldefels')
        self.assertEqual(graph[1]['itemListElement'][-1]['item'],url)
        self.assertNotIn('aggregateRating',s)
    def test_local_page_uses_existing_study_and_call(self):
        s=html(LOCAL);qs=[parse_qs(urlparse(a).query) for a in Links(s).links if urlparse(a).path=='/estudio/']
        self.assertTrue(qs)
        self.assertTrue(all(q.get('municipio')==['castelldefels'] for q in qs))
        self.assertTrue(any(q.get('modo')==['llamada'] for q in qs))
        self.assertNotIn('<form',s)
        self.assertIn('El 100 % no está garantizado',s)
        self.assertRegex(s,r'<script src="/script\.js(?:\?[^"]+)?">')
    def test_home_social_links_match_organization_identity(self):
        s=html('index.html');graph=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',s,re.S)[1])['@graph']
        links=Links(s).links
        self.assertEqual(len(graph[0]['sameAs']),3)
        for profile in graph[0]['sameAs']:self.assertIn(profile,links)
        self.assertIn('<h1>Tu próximo hogar.<br><em>Una estrategia</em><br>bien estudiada.</h1>',s)
        self.assertIn('<title>Bróker hipotecario en Castelldefels y España | XTeca</title>',s)
if __name__=='__main__':unittest.main()
