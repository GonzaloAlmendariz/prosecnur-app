# Checklist: proyectos demo de campo territorial y telefónico (2026-11-16)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-16
Autoridad: encargo de Gonzalo del 2026-11-16 (dictado), para la presentación del 2026-11-17 a un especialista
de consultoría

Encargo: generar uno o más proyectos `.pulso` sintéticos, que abran rápido, para mostrar el control del campo de
punta a punta: el diseño muestral, Hojas de ruta, Material de campo y Monitoreo, en territorial probabilístico
(nacional y Lima Metropolitana) y en telefónico. Lo no probabilístico (cuotas) existe y queda en segundo plano.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Generador reproducible de proyectos sintéticos que carguen rápido | `api/scripts/demo_campo_territorial.R` y `api/scripts/demo_campo_telefonico.R`; slugs `demo_lima`, `demo_nacional` y `demo_telefonico` registrados en `api/R/reference_projects.R` | en curso |
| 2 | Demo territorial probabilística nacional (varias ciudades, baja a distrito) | `demo_nacional`: 27 provincias, estrato provincia con Lima en cinco áreas, base 2025, unas 1.800 entrevistas, ciudades forzosas y sorteadas; campo en la jornada 5 de 14 | en curso |
| 3 | Demo territorial probabilística de Lima Metropolitana por distritos | `demo_lima`: ocho distritos (Comas, San Martín de Porres, San Juan de Lurigancho, Ate, Santiago de Surco, Villa El Salvador, Miraflores, Cercado), PPS por distrito, unas 800 entrevistas, reemplazo pareado; campo en la jornada 8 de 12 | en curso |
| 4 | Lo no probabilístico (cuotas) disponible como contraste | `api/inst/reference_projects/territorial_cuotas` (ya existe) | existe |
| 5 | Cálculo de muestra territorial: diseño muestral visible | Cálculo de muestra, modo `territorial-handoff` | pendiente |
| 6 | Hojas de ruta: selección de distritos intuitiva y recorrido | Hojas de ruta, lienzo de mapa (ADR 0114) | pendiente |
| 7 | Monitoreo territorial: tipos de seguimiento y control | Monitoreo, modo territorial | pendiente |
| 8 | Monitoreo telefónico: insistencia, barrido, revisión (foco principal) | `demo_telefonico`: base de unos 4.000 contactos, muestra y respaldo por región en Cálculo, 10 operadores con patrones a propósito (uno no barre, uno insiste poco, efectivas sin respuesta en la plataforma, conflicto de enlace); Monitoreo, modo telefónico | en curso |
| 9 | Material de campo territorial | Material de campo, campaña territorial (otra sesión lo pule) | pendiente |
| 10 | Material de campo telefónico: bases de barrido y de monitoreo | Material de campo, modo telefónico | pendiente |
| 11 | Subida de los elementos a Drive | Material de campo, publicación | pendiente |
| 12 | Pulido de las superficies de la demo, con la vara de Monitoreo territorial | Las superficies de los ítems 5 a 11 | pendiente |

## Aprendido en el camino

- Telefónico, lo que no existe hoy (exploración del 2026-11-16 sobre `api/R` y `frontend/src/features/recopiladores/telefonica/`):
  no hay historial por llamada ni hora del intento (el motor guarda una fila de barrido por caso); no hay puente de
  la muestra de Cálculo a la base de barrido (muestra y respaldo son contadores); `collection_drive_publicar` solo
  sube fichas de aulas, así que el telefónico no sube a Drive; la siembra en Sheets escribe encabezados y listas,
  no los casos; el reparto por operador es una hoja de fórmulas. El conflicto de enlace (`conflicto_enlace_codpulso`)
  se calcula en el backend y ninguna vista lo muestra.
- Territorial, a medias según `checklist-zonas-monitoreo-territorial-2026-11-15.md`: Z24 (manzana en uso y
  reemplazo) tiene motor y no UI; Monitoreo dibuja zonas solo en Lima y Callao.

- La variante nacional ya tiene motor: estrato provincia, Lima en cinco áreas, ciudades de inclusión forzosa y
  ciudades sorteadas por macrorregión con mínimo de 6 rutas (checklist `checklist-muestra-urbana-multiciudad-2026-11-04.md`,
  ítems 7 y 10, hechos).
