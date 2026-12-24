# XTeca — enlazado y control SEO de páginas de servicio

## Cambios
- Ocho páginas de servicio incorporan tres enlaces contextuales (24 en total) al contenido original ya existente en XTeca: guías, simulador o blog, según la operación. Se conserva el texto del CTA y se dirige al formulario /estudio/. Se mantienen condiciones comerciales, formularios, consentimiento, CSP, URLs y contenido editorial existente.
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

## Integración de simulador y captación
- Versión única del script de atribución que ya está publicado (cache-busting) en 14 páginas de contenido, guías, blog y simulador; los enlaces de estudio apuntan al formulario directo. Solo se conserva el canal reconocido, nunca ingresos, precio, deudas ni identificadores.
- Simulador con cuadro de gastos estimados introducidos por el visitante; cálculo de aportación al precio y desembolso, ratios hipotecario y global separados. No inventa gastos o deudas si faltan ni aplica porcentajes fiscales por defecto. Los valores son orientativos, no una preaprobación.
- Los límites del simulador son controles de interfaz, no límites hipotecarios de entidades. Se conserva el flujo de consentimiento y la API; no se envían los valores de la simulación automáticamente.
- Las pruebas de navegación deben cubrir los siete canales, enlace de formulario, no propagación de campos económicos, y la validación del simulador.

## Normalización de la portada
- Se sustituyen los enlaces HTML internos a index.html por la raíz canónica /, preservando las anclas; no se elimina index.html, porque GitHub Pages lo sirve como documento para /. Se conservan las URLs canónicas HTTPS ya declaradas en las páginas legales, sin modificar sus textos.
- El auditor rechaza nuevos enlaces internos a la variante /index.html. El cambio no obliga a Google a indexar una página ni elimina las copias del índice inmediatamente.
