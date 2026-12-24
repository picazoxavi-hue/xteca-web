# XTeca — enlazado y control SEO de páginas de servicio

## Cambios
- Ocho páginas de servicio incorporan tres enlaces contextuales (24 en total) al contenido original ya existente en XTeca: guías, simulador o blog, según la operación. Se conserva el CTA actual y no se cambian condiciones comerciales, formularios, consentimiento, CSP, URLs ni contenido editorial existente.
- Añadimos metadatos Open Graph por servicio, reutilizando título, descripción, URL canónica e imagen de vivienda ya versionada en el repositorio. La presentación de la imagen WebP depende del proveedor social; comprobar tras publicación. No constituye una promesa de posicionamiento.
- `scripts/check-seo.py` comprueba el sitemap, robots, títulos, descripciones, canonical, H1, página de confirmación, guías enlazadas, referencias de imágenes sociales e hipervínculos internos (avisos para anclas). Es local, no transmite datos ni requiere servicios externos.
- No se cambia el sitemap existente: sus 16 páginas son canónicas y tienen metadatos básicos. Se omiten legal, cookies, privacidad, alias, confirmación y formulario de estudio (no es contenido editorial independiente); revisar esa decisión si se crea una landing con contenido propio. No se modifican las automatizaciones de blog, ni se alteran los PR de simulador o atribución.

## Validación
En una copia completa del repositorio:

```sh
python3 scripts/check-seo.py
python3 -m unittest discover -s tests -p test_seo_checks.py -v
```

En la copia de trabajo parcial se validaron las 22 páginas HTML y 16 URLs usando además la lista de archivos versionados verificada de GitHub para la imagen social (`--tracked-assets`). Las seis pruebas sintéticas cubren el sitio válido, errores de canonical/robots, duplicados, noindex, enlaces rotos y ausencia de recursos/imagen. La validación no certifica el estado HTTP, indexación ni rendimiento real de producción.

Referencia oficial de Google sobre enlaces rastreables y texto descriptivo: https://developers.google.com/search/docs/crawling-indexing/links-crawlable

Tras integrar y desplegar: revisar URL/canonical/HTTP en Search Console y vista móvil/social, confirmar enlaces, revisar indexación y conversiones de páginas, sin instalar nuevos trackers, contratar servicios o publicar artículos duplicados. El seguimiento del coste por canal queda pendiente de datos reales autorizados y de distinguir leads, solicitudes cualificadas, operaciones cerradas y cobros.
