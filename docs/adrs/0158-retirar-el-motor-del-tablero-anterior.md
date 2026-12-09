# ADR 0158: Retirar el motor del tablero anterior

Estado: Aceptado

Fecha: 2026-12-09

Modifica: ADR 0151 (enmienda del 2026-12-09, que retiró el tablero anterior de la app y dejó el motor). Deja sin
uso la publicación en Hugging Face del ADR 0122 §9 para el Dashboard.

## Contexto

El Dashboard es el tablero por bloques del ADR 0151. El tablero anterior (pestañas Resumen, Relaciones, Base de
datos y Dimensiones) salió de la app el 2026-12-09 por decisión de Gonzalo ("Retirarlo"), pero su motor siguió en el
backend porque lo llamaban cinco lugares:

- la precarga (`project_warmup.R`): un paso que re-importaba la fuente del tablero anterior al abrir el proyecto;
- el guardado y la apertura del `.pulso` (`project_pulso.R`): normalizaba sus cachés y, en modo público, los
  reconstruía al abrir;
- la portada (`project_overview.R`): la tarjeta del Home pedía secciones, curación y último deploy, que ya no
  mostraba;
- la auditoría (`audit_reference.R`, `audit_projects.R`): sembraba la configuración del tablero anterior en los
  proyectos sintéticos;
- el modo público (`plumber_app.R`, `forbid_mutations.R`, `launcher/launch_server.R`): montaba sus rutas de lectura.

La publicación en un Space de Hugging Face (`dashboard_publish*.R`) solo servía al tablero anterior: la de Monitoreo
ya respondía 410 desde que Monitoreo publica en Google Sheets.

Decisión de Gonzalo del 2026-12-09, 15:13 UTC: "Retirarlo hoy con ADR".

## Decisión

1. Se borran `router_dashboard.R` y los archivos `dashboard_*.R` que no son del tablero: fuente, curación,
   secciones, resumen, relaciones, base de datos, dimensiones, panel y la precarga de la fuente. Con ellos, la
   publicación en Hugging Face del Dashboard (`dashboard_publish.R`, `_space`, `_permitido`, `_fuente`) y el script
   `api/scripts/publicacion_preparar.R`.
2. Lo que el modo público de Monitoreo sigue leyendo se queda en `publicacion_artefacto_publico.R`: el descriptor
   del artefacto (`/api/public/artifact`) y la marca de un `.pulso` preparado, que exige `launch_server.R`.
3. Un `.pulso` guardado con el tablero anterior sigue abriendo. `dashboard_config`, `dashboard_source` y
   `dashboard_curacion` viajan tal cual y no se leen, salvo el título y el logo, que el tablero hereda una vez
   (`dashboard_tablero_heredar_anterior.R`). Los dos archivos de la fuente siguen referenciados, así que no se podan
   al guardar. Los cachés (`dashboard_rp_*`) y el contexto con closures (`dashboard_dim_ctx`) no se guardan.
4. La precarga mantiene el paso `dashboard`, que termina enseguida: el tablero calcula al abrirse. El paso se ofrece
   si el proyecto tiene tablero o los campos del anterior.
5. La tarjeta del Home recibe solo el resumen del tablero (`facts$dashboard$tablero`).
6. Los proyectos sintéticos de auditoría siembran el tablero con la plantilla Panorama
   (`audit_dashboard_tablero.R`).
7. En modo público, un artefacto que no es de Monitoreo no monta rutas: el tablero de hoy se publica como paquete
   sin backend (ADR 0151) y la app pública ya muestra que hay que republicarlo.

## Consecuencias

- Unas 5,000 líneas de R menos, con 8 archivos de tests que solo cubrían ese motor. Los códigos de error que solo
  usaba (Hugging Face, git, fuente del tablero) salen del registro.
- Un Space de Hugging Face publicado con el tablero anterior deja de servir sus datos al actualizarse la imagen;
  el que se republique sale como paquete del tablero.
- Contrato del `.pulso` viejo: `test-dashboard-anterior-pulso-viejo.R` (abre, conserva campos y archivos, precarga,
  Home y herencia del título).
