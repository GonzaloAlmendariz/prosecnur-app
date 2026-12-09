# Dashboard: evaluación funcional (2026-12-09)

Autoridad: Pedido de Gonzalo (2026-12-09); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-09

Pedido de Gonzalo (09-12, 11:11 UTC): con la parte estética aprobada, revisar cada función del módulo, decir si está
en su versión final o si se puede mejorar o dejar mejor establecida, aplicar las mejoras claras y traer como decisión
las que cambian el concepto.

Cómo se evaluó: las cuatro plantillas se armaron y se empaquetaron sobre tres estudios de referencia
(`acnur_acg`, `acnur_pdm`, `acrconta`), con un script que abre el `.pulso`, guarda cada plantilla y arma el zip. Las
cuatro terminaron sin error en los tres estudios, con 1.5 a 2.3 MB y de 1 a 13 combinaciones de filtros por paquete. Los
recorridos y la Vista previa se probaron en las tandas 1 a 10 del checklist de profundización (ejercicios de la Sesión 5
hechos como participante). `hsvg2026` no tiene base analítica y la app lo dice al pedir la plantilla.

## Estado por función

| Sección | Función | Estado | Nota |
|---|---|---|---|
| Datos | Preguntas: en el tablero, rótulo propio, escala | Final | |
| Datos | Agrupaciones de opciones | Final | |
| Datos | Filtros del lector, uno o dos cruzados | Final | Cortes declarados por diseño (ADR 0151 §7) |
| Datos | Cifras y bases: mínimo de 5 y 30, supresión | Final | A1 decidido y hecho (abajo) |
| Datos | Territorio y zonas | Final | |
| Diseño | Plantillas | Mejorada (E1 a E4) | |
| Diseño | Biblioteca, galería de tipos, lienzo, inspector | Final | Tandas 1 a 10 |
| Diseño | Vista previa: dispositivos, buscar, vistas, imagen, datos del bloque | Final | |
| Recorridos | Escenas, patrón, presentar, revisión contra la base | Final | |
| Publicación | Paquete zip y HTML único | Final | |
| Publicación | Enlace público (Cloudflare) | Bloqueado | Falta la prueba real con la cuenta y el token de Gonzalo; probado con respuestas simuladas |
| Publicación | Publicados | Mejorada (E5) | |
| Módulo | Tablero anterior (`DashboardPage`, `tabs/`) | Retirado en la app y en el motor (D1, ADR 0158) | Un `.pulso` viejo abre y hereda título y logo |

## Mejoras aplicadas

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| E1 | Plantillas: una pregunta recodificada salía dos veces, la original y la `_recod`, con el mismo enunciado (`D1_information` en `acnur_acg`) | `api/R/dashboard_tablero_plantillas_seleccion.R` | Hecho: entra la recodificada, con la misma convención que Analítica. Test en `test-dashboard-tablero-plantillas-e4.R` |
| E2 | Preguntas: el consentimiento y otras preguntas con una sola respuesta en toda la base daban una barra de 100 % (`consent` en `acnur_acg`, `p1` en `acrconta`) | `dashboard_tablero_plantillas_seleccion.R`, `dashboard_tablero_plantillas.R` | Hecho: no entran y la plantilla lo avisa (`preguntas_una_respuesta`) |
| E3 | Panorama ponía las preguntas de una batería como barras sueltas (`A1_leg`, `A2_leg_inv`, `A3_int` en `acnur_acg`; `p11_1`, `p11_2` en `acrconta`) | `dashboard_tablero_plantillas.R` | Hecho: las barras saltan las baterías y la primera batería va junta en un bloque Escala debajo |
| E4 | Preguntas no traía filtros: el lector no podía filtrar ninguna de sus páginas | `dashboard_tablero_plantillas.R` | Hecho: los mismos filtros de partida que Panorama |
| E5 | Publicados no leía los paquetes guardados junto al proyecto: al volver a abrir quedaba vacía aunque el motor ya los listaba (`apiTableroPublicados` no tenía quien la llamara) | `publicacion/publicadosDelProyecto.ts`, `usePublicacionStore.ts`, `PestanaPublicados.tsx` | Hecho: la tabla une lo de la sesión con lo de Entregables/Dashboard, se titula "Paquetes del proyecto" y lleva "Ya no está en la carpeta" cuando falta el archivo. Visto en la app con la práctica resuelta |
| E6 | Un zip o un HTML único no decía si el tablero cambió después de armarse (los enlaces sí) | `api/R/dashboard_tablero_publicados_revision.R`, `dashboard_tablero_publicar.R` | Hecho: cada publicado trae `revision` y `desactualizado`; la fila dice "El tablero cambió después de armarse". Tests en `test-dashboard-tablero-publicar-carpeta.R` |
| L1 | Recorrido del lector en un teléfono (390 px): la fila de cifras iba en tres columnas apretadas y el rótulo quedaba en "¿Conoce la..." | `bloques/columnasDeLaFila.ts`, `bloques/FilaCifras.tsx`, `vista/PaginaRender.tsx` | Hecho: una debajo de otra con el rótulo entero; en una columna la página le da ese alto (`altoDeCifrasEnUnaColumna`). Visto en el paquete de la práctica resuelta |
| L2 | En un teléfono el botón Filtros y su panel quedaban 16 px adentro del borde de las tarjetas | `vista/panelFiltros.css` | Hecho: salen del borde de las tarjetas y el panel toma su ancho |
| L3 | Ficha técnica con un filtro activo: "Estudio completo, sin el filtro otra pregunta" (la pregunta del filtro no tenía rótulo propio en el paquete) | `bloques/FichaTecnica.tsx` | Hecho: usa el nombre de la barra ("sin el filtro de Sexo"); sin nombre, "sin el filtro activo". Test en `bloquesE4.test.tsx` |
| L4 | Recorrido del lector en escritorio: filtros, comparar por Sexo, buscador, mapa, Resumen ejecutivo | Paquete de la práctica resuelta | Sin hallazgos nuevos. Las cajas encimadas que aparecen en una captura de página entera son del redimensionado de la captura, no de la página (medidas en el DOM tras 4 s) |
| L5 | Publicados: un paquete leído de la carpeta se listaba solo con su nombre de archivo, y contaba 24 combinaciones donde Paquete dice 23 (el motor cuenta también la vista sin filtro) | `api/R/dashboard_tablero_publicados_revision.R`, `publicacion/publicadosDelProyecto.ts` | Hecho: el motor lee el título del `tablero.json` y la tabla cuenta combinaciones de filtros como Paquete. Tests en `test-dashboard-tablero-publicar-carpeta.R` y `publicadosDelProyecto.test.ts` |
| L6 | "Ver en Frecuencias" del inspector era un enlace propio | `editor/inspector/VerEnFrecuencias.tsx` | Hecho: usa `AbrirEnModulo` del kit ("Abrir Frecuencias en Procesamiento") |

## Decisiones para Gonzalo

| # | Pregunta | Opciones | Estado |
|---|---|---|---|
| D1 | Retirar el tablero anterior | Decidido por Gonzalo el 2026-12-09: "Retirarlo" | Hecho en la app: 50 archivos de `features/dashboard/` fuera, cliente `api/dashboard.ts` de 1,436 a 482 líneas (queda Codificación), modo público sin rama del Dashboard, enmienda en ADR 0151. Motor bloqueado: `router_dashboard.R` y los `dashboard_*.R` sin `tablero` los siguen llamando la precarga (`project_warmup.R`), el guardado del `.pulso` (`dashboard_rp_*` en `project_pulso.R`), la portada (`project_overview.R`), la auditoría (`audit_reference`) y el modo público (`router_sistema.R`); además `dashboard_publish.R` también publica artefactos de Monitoreo. El motor se retiró el mismo día por decisión de Gonzalo (15:13 UTC, "Retirarlo hoy con ADR"): ADR 0158; precarga, `.pulso`, portada, auditoría y modo público migrados; contrato del `.pulso` viejo en `test-dashboard-anterior-pulso-viejo.R` |
| A1 | Aviso de bases distintas con un grupo de menos de 5 casos | La base de ese grupo se suma en el aviso y se puede despejar restando; o se suprime en el aviso como en el cruce | Bloqueado: viene del checklist de la reforma, sin decidir |

## Estado al cierre (2026-12-09, pedido de cierre de Gonzalo)

| Ítem | Estado |
|---|---|
| E1-E6 | Hechos |
| L1-L6 | Hechos |
| D1 | Hecho en la app y en el motor (ADR 0158) |
| A1 | Hecho (decisión de Gonzalo del 09-12) |
| Cloudflare | Bloqueado: la prueba real de un enlace público necesita la cuenta y el token de Gonzalo |
