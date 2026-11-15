# Checklist: Cálculo de zonas (Hojas de ruta) y Monitoreo territorial

Versión 1, 2026-11-15
Estado: En curso

Pedido de Gonzalo: "Una vez que hayan terminado con procesamiento por completo toca seguir con Cálculo de zonas y Monitoreo territorial a profundidad. Por ejemplo en cálculo de zonas aún no tengo una forma intuitiva de ir a un distrito y ver sus calles principales de forma limpia y ordenada una vez que carga la vista de distrito (aún no disponible)". Modo: sin consultas; lo que exige decisión se decide con criterio conservador y se anota aquí.

## Cómo está hoy (descubrimiento del 2026-11-15, solo lectura)

- La vista de distrito existe solo dentro del atlas de Territorio (`mapa/HojasRutaMapaPage.tsx`) y vive en el store efímero `useLienzoHojasRuta` (`distritoEnfocado`, `manzanasDistrito`, `mapa/store.ts:44-60`): no está en la URL, se pierde al recargar y el QA no la puede abrir por dirección.
- Con `foco=lima` (ciudad abierta) el clic en un distrito solo abre la ficha, sin zoom.
- Motor: Canvas 2D propio (`mapa/lienzo/`, ADR 0114), sin teselas ni red.
- Calles: INEI 2017 embebido para los 50 distritos de Lima y Callao (220.511 ejes, 100 % con nombre, `api/inst/cartografia/calles_inei2017_lima_callao/`), respaldo OSM + Overture. Fuera de Lima y Callao no hay calles (`W_STREET_MAP_NOT_PACKAGED_LOCAL`).
- `GET /api/hojas-ruta/geometria` entrega solo dos rangos de vía (troncal y avenida, `api/R/hojas_ruta_geometria.R:116-119`) y el lienzo las traza sin rótulo: `PiezaVia.nombre` llega a `lienzo/piezas.ts` y nadie lo dibuja.
- Al entrar a las manzanas, su relleno tapa las calles; no hay lista de vías en la tarjeta del distrito.
- Posible defecto: la geometría compacta lee `props$name_es` (`hojas_ruta_geometria.R:157-158`); con el respaldo OSM el nombre está en `name` y las vías quedarían sin nombre.
- Monitoreo territorial dibuja sus mapas en SVG propio (`profiles/territorial/avance/MapaDeCasos.tsx`, `modelo/MapaDeLaMuestra.tsx`, `control/MapaDeMovimientos.tsx`, `TerritorialValidationGeoWorkbench.tsx`) y no comparte el lienzo. `MapaDeCasos.tsx:163` atribuye "Vías: OpenStreetMap" aunque `street-map` sirve INEI primero.

## Decisiones tomadas sin consulta (revisables por Gonzalo)

- D1. La vista de distrito se pide con un parámetro de alcance `distrito=<ubigeo>`, igual que el `ciudad=` que ya existe. No es un nivel nuevo ni usa `foco`, que el ADR 0114 reserva para la UMP. Se documenta como enmienda del ADR 0114. No cambia los parámetros existentes; el enlace de Cálculo de muestra (`general/TerritorialHandoff.tsx`) no se ve afectado.
- D2. Fuera de Lima y Callao no se empaquetan calles en esta fase: la vista de distrito dice que ese distrito no tiene calles empaquetadas. Empaquetar OSM de otras provincias agranda el instalador y queda como consulta para Gonzalo.
- D3. La lista de vías va dentro de la tarjeta del distrito (inspector), sin pestaña ni panel nuevo.

## Ítems

| # | Módulo | Indicación | Dónde vive | Estado |
|---|---|---|---|---|
| Z1 | Hojas de ruta | Ir a un distrito y ver sus calles principales limpias y ordenadas: vista de distrito direccionable (`distrito=`), que sobrevive a la recarga, también desde la ciudad abierta | `mapa/HojasRutaMapaPage.tsx`, `mapa/store.ts`, `lib/navegacion/direccion.ts` (alcance), ADR 0114 (enmienda) | Hecho (1063ee92a): `distrito=` como alcance, la URL manda, sobrevive a la recarga, también con `foco=lima` (el clic ahora acerca el mapa). Visto con acnur_acg: Los Olivos, Miraflores y San Juan de Lurigancho a 1366 y 1024. Enmienda ADR 0114 §9 |
| Z2 | Hojas de ruta | Geometría v2 con tres rangos de vía (troncal o vía expresa, avenida, jirón), nombre visible, longitud e id estable; nombre con `name_es` o `name` | `api/R/hojas_ruta_geometria.R`, test nuevo, ADR 0114 §7 | Hecho (1063ee92a): v2 con rango 3/2/1, `id`, `longitud_m`, nombre con respaldo OSM `name`. Miraflores 9/859/752 ejes, San Juan de Lurigancho 18/2615/4442 (incluyen vecinos de la caja ampliada). La vía expresa de Miraflores, que v1 descartaba, ahora sale |
| Z3 | Hojas de ruta | Capa "Calles": base limpia (manzanas tenues sin borde, distrito con borde firme, vecinos atenuados), trazos en tres grosores y rótulos a lo largo de la vía sin choques | `mapa/lienzo/LienzoMapa.tsx`, `SelectorCapaDistritos` | Hecho (1063ee92a): capa Calles por defecto al entrar, base limpia, tres grosores con borde, rótulos sobre rectángulos girados sin choques, jirones desde escala 0.3 y sus rótulos desde 0.55, atribución según la fuente |
| Z4 | Hojas de ruta | Vías principales en la tarjeta del distrito, agrupadas por rango y ordenadas por longitud; al pasar el puntero se resalta y al hacer clic se encuadra | `territorio/DistritoAtlasTarjeta.tsx` | Hecho (1063ee92a): lista por rango en la tarjeta del atlas y en la ficha de la ciudad abierta, tramos sumados dentro del contorno, 6 por grupo con "Ver las N avenidas" (sin scroll anidado, C4), hover resalta, clic encuadra |
| Z5 | Hojas de ruta | Distrito sin calles empaquetadas: lo dice en la tarjeta y en el mapa, con la causa | lienzo y tarjeta | Hecho (1063ee92a): "Sin mapa de calles. La app trae el mapa de calles solo de Lima y Callao." en mapa y tarjeta (visto en Cayma a 1024); otra causa si un distrito de Lima no trae vías |
| Z6 | Hojas de ruta | Recorrido a profundidad de las demás secciones (Población, Muestra, Manzanas, Selección, Entrega) con QA visual de línea base | por definir tras la línea base | Línea base hecha (mismo informe): de ahí salen Z8 a Z14 |
| Z7 | Hojas de ruta | Lo que dejó Z-a: (a) San Juan de Lurigancho encuadrado entero queda sin rótulos (ningún tramo recto mide lo que el nombre); rotular con menos exigencia las vías más largas; (b) el encuadre de una vía usa su caja entera e incluye tramos de vecinos; encuadrar solo la parte dentro del distrito; (c) la captura de Cayma tras quitar la atribución sin vías no se repitió; (d) sin probar 1440x1000 | `mapa/lienzo/calles.ts`, `trazoCalles.ts`, `territorio/ViasPrincipales.tsx` | Hecho (7eccc9153): San Juan de Lurigancho entero a 1366 pasa de 0 a 7 avenidas rotuladas (16 a 1440, 3 a 1024), Miraflores de 6 a 23; encuadre solo dentro del distrito (test); Cayma sin atribución de vías; capturas a 1440, 1366 y 1024 leídas |
| Z15 | Hojas de ruta | Lo que dejó Z7: (a) Miraflores pierde Av. 28 de Julio y Paseo de la República a 1366 (la Vía Expresa ocupa su corredor); permitir correr un nombre a lo largo de su tramo contradice los tests de Z3; (b) se rotulan avenidas de distritos vecinos (Túpac Amaru y Revolución quedan en Comas): priorizar las del distrito; (c) Cayma a 1366: el contorno queda cortado arriba y abajo y "Sin mapa de calles" aparece dos veces; (d) la tarjeta del distrito tiene rótulos en mayúsculas ("POBLACIÓN", "VIVIENDAS", "MANZANAS") | `mapa/lienzo/calles.ts`, `territorio/` | Pendiente |
| Z8 | Hojas de ruta | Selección > Tablas: NSE sale "S/D" en todas las filas mientras "¿Se parece al marco?" reparte las mismas titulares por NSE (la tabla lee `block.nse_nivel`, la comparación cruza por `id_manzana`); la manzana se corta con elipsis y hay columnas fuera del cajón a 1366 y 1024 | tablas de Selección en `features/hojasRuta/mapa/` | Pendiente, alta |
| Z9 | Hojas de ruta | El cajón de tablas tapa la escala, el zoom y rótulos ("Ate" sobre "10 km"); el runner dio solapes=0 | lienzo y cajón de `features/hojasRuta/mapa/` | Pendiente, media |
| Z10 | Hojas de ruta | C1: laterales, inspector y avisos del lienzo sin contrato de geometría declarado (solo `chrome/secciones`) | `features/hojasRuta/mapa/` (`data-qa-geometry-group`) | Pendiente, media |
| Z11 | Hojas de ruta | El margen sale "±2.8 pp" en Ajustes y "±2.8 %" en Muestra; Ajustes asume DEFF 1 con rutas de 8 sin decirlo | paneles Ajustes y Muestra | Pendiente, media |
| Z12 | Hojas de ruta | Redacción del lienzo (detalle en el informe de línea base) | `features/hojasRuta/mapa/` | Pendiente, baja |
| Z13 | Hojas de ruta | Sin proyecto de referencia territorial por cuotas: el modo cuotas ("Entrega") no se puede verificar | `api/inst/reference_projects/` | Pendiente, baja |
| Z14 | Hojas de ruta | Hojas dice "La muestra todavía no se envió" mientras Monitoreo trabaja 150 UMP "Viene de Hojas de ruta" con campo activo: decidir con `dominio-prosecnur` si es propio del fixture o dos lecturas del estado de envío | estado de envío (ADR 0118) | Pendiente, investigar |
| M1 | Monitoreo territorial | Atribución de vías correcta ("INEI 2017" u "OpenStreetMap" según la fuente que sirvió `street-map`) y sin suponer la plataforma ("GPS de Kobo") | `MapaDeCasos.tsx:163`, `MapaTab.tsx:523`, `ExploracionUmp.tsx:232`, `RecorridoTab.tsx:308` | Pendiente |
| M2 | Monitoreo territorial | Recorrido a profundidad de Insumos, Modelo, Control y Avance con QA visual de línea base | por definir tras la línea base | Línea base hecha (tmp/zonas-monitoreo/QA_LINEA_BASE.md, 72 capturas sobre acnur_acg): de ahí salen M3 a M12 |
| M3 | Monitoreo territorial | Control > Reportes UMP: las 150 baldosas salen blancas a 1366, 1024 y 1440 (`.mon-page .pulso-panel button:not(...)` en `monitoreo.css:17029` gana a `.mon-rep-baldosa.is-*` de `control/ocurrencias.css:364-387`); la leyenda sí se pinta | `features/monitoreo/monitoreo.css`, `profiles/territorial/control/ocurrencias.css` | Pendiente, alta |
| M4 | Monitoreo territorial | Una cifra, una base: "En bandeja 265" incluye 10 UMP y Avance dice "En observación 255"; "Anulados 0" frente a 342 casos anulados; Conciliación "Conciliados 14" en la cifra y 15 en la lista | perfiles territoriales de Control y Avance | Pendiente, alta |
| M5 | Monitoreo territorial | La hoja del cliente pone Total 100 % con filas de 103 a 111 % y cabecera 107 %: techo del total | salidas de Avance | Pendiente, alta |
| M6 | Monitoreo territorial | Control > Recorrido, vista acercada de Avance > Mapa, Modelo > Metas (dice "manzanas INEI 2017" y no las dibuja) y Subsanaciones: calles con jerarquía y rótulos como en Hojas de ruta (reusar `/api/hojas-ruta/geometria` v2 y la lógica de `lienzo/calles.ts`) | mapas SVG de `profiles/territorial/` | Pendiente, alta |
| M7 | Monitoreo territorial | Ocurrencias: el eje dice "Partes por día" y las barras son intentos; fechas del eje recortadas | `profiles/territorial/control/` | Pendiente, media |
| M8 | Monitoreo territorial | Modelo > Cuotas: a 1366 la tabla muestra 4 de 6 distritos y no tiene Total; a 1024 esconde columnas | `profiles/territorial/modelo/` | Pendiente, media |
| M9 | Monitoreo territorial | Recortes de datos operativos en Recorrido y en Avance > Mapa a 1024 | `profiles/territorial/` | Pendiente, media |
| M10 | Monitoreo territorial | C1 en Conexiones (4 `geometry-undeclared` en `pulso-cifras-tarjeta`) y acciones duplicadas como pestaña | `profiles/territorial/insumos/` | Pendiente, media |
| M11 | Monitoreo territorial | Conciliación a ancho completo y la tabla de Faltante visible | Control y Avance | Pendiente, baja |
| M12 | Monitoreo territorial | Redacción de Monitoreo territorial (detalle en el informe de línea base) | `profiles/territorial/` | Pendiente, baja |

Consulta abierta para Gonzalo (no bloquea Z1 a Z5): empaquetar calles OSM para las 114 piezas de ciudades fuera de Lima (criterio del ADR 0119, sin red en tiempo de ejecución), o mantener el aviso de D2.
