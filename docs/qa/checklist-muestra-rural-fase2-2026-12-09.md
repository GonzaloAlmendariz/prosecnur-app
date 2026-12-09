# Checklist: muestra rural por centros poblados (Fase 2)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-09
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido del 2026-12-09: redactar el ADR de la muestra rural por centros poblados, cargar la población por centro
poblado del CPV 2017 y dejar hecho lo que alcance. Concepto decidido por Gonzalo en tarjeta: selección probabilística
en dos etapas (ADR 0158). Sigue al ítem 10 de `checklist-distritos-rurales-fase1-2026-12-03.md`.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | ADR de la muestra rural | `docs/adrs/0158-muestra-rural-por-centros-poblados.md`, índice en `docs/adrs/README.md` | Hecho |
| 2 | Población y viviendas por centro poblado del CPV 2017 | `api/inst/hojas_ruta/fuentes/cpv2017_directorio_centros_poblados.csv.gz`, armado por `api/inst/hojas_ruta/build_cpv2017_directorio_poblacion.py` desde los 4 tomos PDF del directorio del INEI (Lib1541) | Hecho: 94,922 centros, casan todos con la capa por IDCCPP, población 29,381,884 (total oficial), cada distrito cuadra con su línea del directorio |
| 3 | La capa de centros poblados trae población, viviendas, región natural y altitud | `api/R/hojas_ruta_poblacion_centros.R` (`.hojas_ruta_centros_con_poblacion`), llamada en `hojas_ruta_centros_poblados()` | Hecho, con test (Chachapoyas 32,026 hab.) |
| 4 | Motor de selección en dos etapas | `api/R/hojas_ruta_muestra_rural.R` (`hojas_ruta_muestra_rural`, `hojas_ruta_marco_rural`), `test-hojas-ruta-muestra-rural.R` | Hecho: PPS por población con certezas, k encuestas por centro, toma proporcional de los ciertos (autoponderado), centros chicos juntados con el más cercano, reemplazo pareado del mismo distrito, semilla aislada. Probado con Olmos (140308): 80 encuestas, Olmos capital cierto con 25 |
| 5 | Población en el panel "Centros poblados" del mapa | `PanelCentrosPoblados.tsx` (cifra de habitantes y columna Población), `hojasRutaCentrosPoblados.ts` | Hecho |
| 6 | Pantalla de la muestra rural en Hojas de ruta | `MuestraRuralDistrito.tsx` en el panel "Centros poblados" de la vista de distrito (encuestas, encuestas por centro, semilla, ICC opcional); elegidos y reemplazos con anillo en el mapa (`dibujarCentrosPoblados`, leyenda); API `GET/POST/DELETE /api/hojas-ruta/muestra-rural` (`router_hojas_ruta_muestra_rural.R`, `hojas_ruta_muestra_rural_servicio.R`) | Hecho: se guarda en el proyecto por distrito (clave `hojas_ruta_muestra_rural`, cada distrito es su estrato) y pide la capacidad `hojas_ruta_muestra_rural/v1` |
| 7a | Material de campo lee la muestra rural | `collection_territorial_muestra_rural.R`: campo `muestra_rural` de la campaña territorial (UMP y cuotas) y hoja "Muestra rural" del Excel de asignación; `MuestraRuralDeCampana.tsx` en Origen | Hecho |
| 7b | Monitoreo: avance por centro poblado de la muestra rural | `api/R/monitoreo_territorial_muestra_rural.R` (motor y contexto), `dashboard.muestra_rural`, Avance › Faltante (`MuestraRuralPorCentro.tsx`), ADR 0158 §9 | Hecho. Decisión: Monitoreo lee la muestra guardada en el proyecto, igual que Material; no hay tercer tipo de envío (la muestra ya es una foto fija con semilla). Base: la del avance territorial (efectiva, sin anuladas, dentro del filtro de edad). Cruce por el código del Censo en la columna `_centro_poblado` del mapeo, que ahora aplica también con muestra rural. El reemplazo suma a su elegido. Tests: `test-monitoreo-territorial-muestra-rural.R`, `muestraRuralPorCentro.test.tsx` |
| 8 | Margen con efecto de diseño (ADR 0158 §7) | `hojas_ruta_muestra_rural_margen()`; cifra en el bloque de la muestra | Hecho: sin ICC sale rotulado "bajo muestreo simple"; con ICC, DEFF = 1 + (k̄ − 1) ICC con k̄ = Σk²/Σk |

Notas:

- 17,006 centros del directorio tienen población 0 (viviendas sin personas censadas): quedan fuera del marco con aviso
  `W_HOJAS_RUTA_RURAL_SIN_POBLACION`, sin medida inventada.
- El shapefile de centros poblados del CPV que se usó para la capa no trae población ni viviendas (campos IDCCPP_17,
  NOMCCPP_17, AREA_17, UBIGEO, CODCCPP, DEPARTAMEN, PROVINCIA, DISTRITO): el directorio es la única fuente de esas cifras.
- El INEI no publica el directorio en Excel ni CSV; la tabla sale de los PDF con `pdftotext`. En 6 filas los números
  venían pegados y el script elige la única separación que cumple las sumas.
