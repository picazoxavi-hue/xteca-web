"""Static regression: the shared detail template must keep the approved mobile grid policy.
The browser suite independently checks actual track layout and CTA navigation."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
PAGES = (
    "hipoteca-100-mas-gastos.html", "hipoteca-100-sin-ahorros.html",
    "hipotecas-castelldefels.html", "hipotecas-baix-llobregat-sitges.html",
    "hipotecas-autonomos-pymes-sociedades.html", "hipoteca-joven.html",
    "hipotecas-segunda-residencia-inversion.html", "operaciones-hipotecarias-especiales.html",
    "mejora-cambio-hipoteca.html",
)

class DetailResponsiveTests(unittest.TestCase):
    def test_detail_grids_use_responsive_policy(self):
        for name in PAGES:
            with self.subTest(page=name):
                html = (ROOT / name).read_text(encoding="utf-8")
                css = "".join(re.findall(r"<style>(.*?)</style>", html, re.S))
                css = re.sub(r"\s+", "", css)
                self.assertIn(".detail-steps{display:grid;grid-template-columns:repeat(4,1fr);", css)
                self.assertIn("@media(max-width:900px){.detail-intro,.detail-columns{grid-template-columns:minmax(0,1fr);gap:1.5rem}.detail-steps{grid-template-columns:repeat(2,minmax(0,1fr))}}", css)
                self.assertIn("@media(max-width:600px){.detail-steps{grid-template-columns:minmax(0,1fr)}}", css)
                self.assertIn('class="detail-steps"', html)

if __name__ == "__main__":
    unittest.main()
