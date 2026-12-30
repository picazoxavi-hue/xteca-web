import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("prepare_sl", ROOT / "scripts/prepare-sl.py")
sl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sl)
PROFILE = json.loads((ROOT / "docs/identidad-sl.example.json").read_text())

class CompanyTransition(unittest.TestCase):
    def test_pending_preview_and_no_mutation(self):
        before = {p: (ROOT / p).read_bytes() for p in sl.FILES}
        files = sl.render(ROOT, PROFILE)
        self.assertEqual(set(files), set(sl.FILES))
        for path, content in files.items():
            self.assertIn(sl.NAME, content)
            self.assertIn("BORRADOR DE TRANSICIÓN A SL", content)
            self.assertIn("noindex,nofollow", content)
            self.assertNotIn("D472", content)
            self.assertNotIn("Xavier Picazo Vergara", content)
            self.assertEqual(before[path], (ROOT / path).read_bytes())
        self.assertIn("NIF pendiente", files["aviso-legal.html"])
        self.assertIn("NIF pendiente", files["privacidad.html"])

    def test_ready_rejects_pending(self):
        with self.assertRaisesRegex(ValueError, "Datos pendientes"):
            sl.render(ROOT, PROFILE, ready=True)

    def test_ready_requires_explicit_review_and_registry(self):
        fixture = {**PROFILE, **{k: "DATO SINTÉTICO" for k in sl.FIELDS},
                   "tax_id": "B00000000", "effective_date": "2027-01-15"}
        with self.assertRaisesRegex(ValueError, "validación"):
            sl.render(ROOT, fixture, ready=True)
        fixture.update(legal_and_privacy_reviewed=True, registration_and_insurance_verified=True)
        fixture["ici_number"] = "D472"
        with self.assertRaisesRegex(ValueError, "No reutilizar"):
            sl.render(ROOT, fixture, ready=True)

    def test_ready_render_synthetic_and_escaped(self):
        fixture = {**PROFILE, **{k: "PRUEBA & <texto>" for k in sl.FIELDS},
                   "tax_id": "B00000000", "effective_date": "2027-01-15",
                   "legal_and_privacy_reviewed": True, "registration_and_insurance_verified": True}
        files = sl.render(ROOT, fixture, ready=True)
        self.assertNotIn("BORRADOR DE TRANSICIÓN", files["index.html"])
        self.assertIn("PRUEBA &amp; &lt;texto&gt;", files["aviso-legal.html"])
        self.assertIn('"legalName":"XTECA SOLUCIONES HIPOTECARIAS SL"', files["index.html"])
        self.assertIn("2027-01-15", files["privacidad.html"])
        self.assertIn("name=\"consentimiento\"", files["estudio/index.html"])
        self.assertIn("challenges.cloudflare.com", files["estudio/index.html"])
        self.assertIn("/privacidad.html", files["estudio/index.html"])

    def test_missing_expected_target_fails(self):
        with self.assertRaises(ValueError):
            sl.replace_one("no hay coincidencia", "original", "nuevo")

    def test_cli_will_not_overwrite_repo_or_existing_directory(self):
        import sys
        for output in (ROOT, ROOT / "live", Path(tempfile.gettempdir())):
            with patch.object(sys, "argv", ["prepare-sl", "--profile", str(ROOT / "docs/identidad-sl.example.json"), "--output", str(output)]):
                with self.assertRaises(SystemExit):
                    sl.main()

if __name__ == "__main__":
    unittest.main()
