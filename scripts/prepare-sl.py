"""Generate review-only copies of corporate identity pages; never modifies the site."""
import argparse
from datetime import date
import html
import json
from pathlib import Path
import re

NAME = "XTECA SOLUCIONES HIPOTECARIAS SL"
FIELDS = (
    "tax_id", "registered_address", "commercial_registry", "ici_authority",
    "ici_number", "ici_category", "insurance_company", "insurance_policy",
    "complaints_handler", "effective_date",
)
FILES = ("aviso-legal.html", "privacidad.html", "index.html", "estudio/index.html", "cookies.html")
PENDING = {
    "tax_id": "NIF pendiente", "registered_address": "domicilio pendiente",
    "commercial_registry": "inscripción mercantil pendiente", "ici_authority": "autoridad pendiente",
    "ici_number": "inscripción ICI pendiente", "ici_category": "categoría y vinculación pendientes",
    "insurance_company": "aseguradora pendiente", "insurance_policy": "póliza pendiente",
    "complaints_handler": "responsable de reclamaciones pendiente", "effective_date": "fecha pendiente",
}

def replace_one(source, pattern, replacement, regex=False):
    if regex:
        source, count = re.subn(pattern, lambda _: replacement, source)
        if count != 1:
            raise ValueError(f"Se esperaba una coincidencia: {pattern}")
        return source
    if source.count(pattern) != 1:
        raise ValueError(f"Se esperaba una coincidencia: {pattern}")
    return source.replace(pattern, replacement, 1)

def validate(profile, ready=False):
    if profile.get("legal_name") != NAME or profile.get("trade_name") != "XTeca":
        raise ValueError("Identidad prevista incorrecta")
    if ready:
        missing = [k for k in FIELDS if not isinstance(profile.get(k), str) or not profile[k].strip()]
        if missing:
            raise ValueError("Datos pendientes: " + ", ".join(missing))
        if not re.fullmatch(r"B\d{8}", profile["tax_id"].strip().upper()):
            raise ValueError("NIF de SL incorrecto; comprobar identificación oficial")
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", profile["effective_date"]):
            raise ValueError("Fecha efectiva inválida")
        date.fromisoformat(profile["effective_date"])
        if profile["ici_number"].strip().upper() == "D472":
            raise ValueError("No reutilizar el registro personal sin verificar la inscripción de la SL")
        if profile.get("legal_and_privacy_reviewed") is not True or profile.get("registration_and_insurance_verified") is not True:
            raise ValueError("Falta validación jurídica, privacidad y registro/seguro de la SL")

def render(root, profile, ready=False):
    validate(profile, ready)
    values = {k: (profile.get(k) or PENDING[k]) for k in FIELDS}
    if not all(isinstance(value, str) for value in values.values()):
        raise ValueError("Los datos deben ser texto")
    v = {k: html.escape(val.strip(), quote=True) for k, val in values.items()}
    files = {f: (root / f).read_text(encoding="utf-8") for f in FILES}
    legal, privacy = files["aviso-legal.html"], files["privacidad.html"]
    old_nif_match = re.search(r'<strong>NIF:</strong>\s*([^.<]+)\.', legal)
    if not old_nif_match:
        raise ValueError("No se pudo identificar el NIF anterior")
    old_nif = old_nif_match[1].strip()
    # Preserve the accepted commercial and privacy text outside identity changes.
    legal = replace_one(legal, r'<strong>Titular y prestador:</strong>[^\n]*<br>', f'<strong>Titular y prestador:</strong> {NAME}, sociedad limitada que opera bajo la marca XTeca.<br>', True)
    privacy = replace_one(privacy, r'<strong>Responsable del tratamiento:</strong>[^\n]*<br>', f'<strong>Responsable del tratamiento:</strong> {NAME}, sociedad limitada que opera bajo la marca XTeca.<br>', True)
    for key in ("legal", "privacy"):
        source = legal if key == "legal" else privacy
        source = replace_one(source, r'<strong>NIF:</strong>[^\n]*<br>', f'<strong>NIF:</strong> {v["tax_id"]}.<br>', True)
        source = replace_one(source, r'<strong>Domicilio profesional:</strong>[^\n]*<br>', f'<strong>Domicilio social:</strong> {v["registered_address"]}.<br>', True)
        if key == "legal": legal = source
        else: privacy = source
    legal = replace_one(legal, r'<strong>Registro profesional:</strong>[^\n]*', f'<strong>Registro Mercantil:</strong> {v["commercial_registry"]}.<br>\n<strong>Registro ICI:</strong> {v["ici_authority"]}, {v["ici_number"]}.<br>\n<strong>Modalidad registral:</strong> {v["ici_category"]}.<br>\n<strong>Seguro de responsabilidad civil:</strong> {v["insurance_company"]}, póliza {v["insurance_policy"]}.', True)
    legal = replace_one(legal, r'<p>El titular manifiesta estar inscrito[^\n]*</p>', f'<p>La inscripción y modalidad de la sociedad se identifican en el apartado anterior. Su registro, ámbito de actuación y estado deben corresponder a la ficha oficial vigente. La mención a trabajar con entidades bancarias españolas no supone que todos los prestamistas del mercado estén incluidos en cada estudio ni que exista garantía de aprobación.</p>', True)
    legal = replace_one(legal, r'<p><strong>Recepción y tramitación:</strong>[^\n]*</p>', f'<p><strong>Recepción y tramitación:</strong> las reclamaciones se registrarán con su fecha de entrada y se enviará acuse de recibo por correo electrónico. La persona o unidad designada por la sociedad ({v["complaints_handler"]}) gestionará las reclamaciones conforme al procedimiento aplicable, dejando constancia escrita de las actuaciones y la respuesta.</p>', True)
    privacy = replace_one(privacy, r'<p><strong>Última actualización:</strong>[^\n]*</p>', f'<p><strong>Última actualización:</strong> {v["effective_date"]}.</p>', True)
    files["aviso-legal.html"], files["privacidad.html"] = legal, privacy
    home = replace_one(files["index.html"], r'<span class="xteca-register-number">Registro de intermediarios: <strong>[^<]+</strong></span>', f'<span class="xteca-register-number">{NAME} · Registro de intermediarios: <strong>{v["ici_number"]}</strong></span>', True)
    home = replace_one(home, '"@id":"https://www.xteca.es/#organizacion","name":"XTeca"', '"@id":"https://www.xteca.es/#organizacion","name":"XTeca","legalName":' + json.dumps(NAME), False)
    files["index.html"] = home
    files["estudio/index.html"] = replace_one(files["estudio/index.html"], r'XTeca · Registro de intermediarios [^.]+\.', f'{NAME} · Registro de intermediarios {v["ici_number"]}.', True)
    files["cookies.html"] = replace_one(files["cookies.html"], '<h1>Política de cookies</h1>', f'<h1>Política de cookies</h1>\n<p>Responsable: {NAME}. Consulta su <a href="/privacidad.html">política de privacidad</a>.</p>')
    # No publication and no newly claimed legal status in a pending preview.
    if not ready:
        for path, source in files.items():
            source = replace_one(source, '</head>', '<meta name="robots" content="noindex,nofollow">\n</head>')
            source = replace_one(source, r'<body[^>]*>', re.search(r'<body[^>]*>', source)[0] + '<p role="status" style="padding:12px;background:#ffe7a8;color:#222">BORRADOR DE TRANSICIÓN A SL · NO PUBLICAR</p>', True)
            files[path] = source
    for path, source in files.items():
        if old_nif in source or re.search(r'Xavier\s+Picazo\s+Vergara|D472', source, re.I):
            raise ValueError("Queda una referencia a la identidad anterior en " + path)
    return files

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--profile", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--ready", action="store_true", help="Exige datos y revisiones confirmados; sigue sin publicar")
    args = parser.parse_args()
    root, output = args.root.resolve(), args.output.resolve()
    if output == root or root in output.parents or output.exists():
        parser.error("Usar un directorio nuevo fuera del repositorio")
    try:
        files = render(root, json.loads(args.profile.read_text(encoding="utf-8")), args.ready)
        for path, source in files.items():
            target = output / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(source, encoding="utf-8")
    except (ValueError, OSError, TypeError) as error:
        parser.error(str(error))
    print("Copia generada para revisión, sin cambios en el sitio: " + str(output))

if __name__ == "__main__":
    main()
