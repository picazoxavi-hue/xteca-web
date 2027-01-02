# XTeca — transición a sociedad limitada (30/12/2026)

Denominación prevista aprobada por Xavier: **XTECA SOLUCIONES HIPOTECARIAS SL**. La sociedad está en proceso de constitución. La marca, dominio, formularios, consentimiento, enlaces y seguridad no cambian. No publicar la nueva identidad hasta que sea efectiva y esté documentada. Este PR no modifica ningún HTML servido, ni el blog, RRSS ni automatizaciones.

## Preparación
- `docs/identidad-sl.example.json`: datos pendientes explícitos, sin NIF inventado.
- `scripts/prepare-sl.py`: genera copias separadas del aviso legal, privacidad, portada (pie e identidad de Organization), página /estudio/ y cookies. La página privacy.html redirige a la privacidad canonical. Los consentimientos existentes apuntan a dicha política; no se cambia el valor que llega al CRM.
- Se ha comprobado el árbol HTML actual: las referencias explícitas al anterior titular/NIF y registro ICI están en el aviso y privacidad, portada y /estudio/. Las páginas de servicios y blog conservan marca y enlaces sin duplicarlas.
- La vista previa se genera solo fuera del repositorio, marcada noindex y BORRADOR. No es una autorización registral.

```bash
python scripts/prepare-sl.py --profile docs/identidad-sl.example.json --output /tmp/xteca-sl-preview
python -m unittest discover -s tests -p test_prepare_sl.py
```

Una vez documentados los datos, preparar un fichero de configuración validado fuera del repo. El modo `--ready` exige datos y confirmaciones jurídicas/registro; también genera archivos separados, **no los despliega**. Su validación es de formato, no acredita inscripción ni verifica registros externos. Revisar entonces diff contra main actualizado, texto visible y enlaces; la revisión jurídica y de privacidad efectivas son imprescindibles.

## Antes de activar
1. Confirmar denominación registrada, NIF de la sociedad, domicilio social, Registro Mercantil, fecha efectiva; registro ICI, ámbito/modalidad, garantía o RC, y procedimiento de reclamaciones. No se reutiliza el número del titular anterior por defecto.
2. Identidad de responsable de datos en política/consentimientos y gestión de datos anteriores. Determinar base jurídica, deber de información y encargado(s); no trasladar automáticamente expedientes. Revisar contacto y los datos de ubicación en Organization si cambian.
3. Revisar condición de devengo **existente**: aviso público indica formalización; plantilla X1 vigente en código menciona emisión de FEIN. No se ha modificado ninguna condición de honorarios: resolver el posible desfase con asesoría antes de aprobar el nuevo X1 y el aviso.
4. Coordinar con CRM, no activar antes de que el emisor y firma corporativos estén verificados. No alterar SEO o publicidad. Volver a ejecutar las pruebas de web y comprobación real en navegador sin enviar formularios.

Fuentes oficiales: LSSI art. 10 (https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758); Ley 5/2019 arts. 27-29, 35-36 (https://www.boe.es/buscar/act.php?id=BOE-A-2019-3814); registro BdE (https://sedeelectronica.bde.es/sede/es/tramites/registro-intermediarios-credito-inmobiliario-p218.html).
