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
| Z6 | Hojas de ruta | Recorrido a profundidad de las demás secciones (Población, Muestra, Manzanas, Selección, Entrega) con QA visual de línea base | por definir tras la línea base | Pendiente |
| Z7 | Hojas de ruta | Lo que dejó Z-a: (a) San Juan de Lurigancho encuadrado entero queda sin rótulos (ningún tramo recto mide lo que el nombre); rotular con menos exigencia las vías más largas; (b) el encuadre de una vía usa su caja entera e incluye tramos de vecinos; encuadrar solo la parte dentro del distrito; (c) la captura de Cayma tras quitar la atribución sin vías no se repitió; (d) sin probar 1440x1000 | `mapa/lienzo/calles.ts`, `trazoCalles.ts`, `territorio/ViasPrincipales.tsx` | Pendiente |
| M1 | Monitoreo territorial | Atribución de vías correcta ("INEI 2017" u "OpenStreetMap" según la fuente que sirvió `street-map`) | `profiles/territorial/avance/MapaDeCasos.tsx:163` | Pendiente |
| M2 | Monitoreo territorial | Recorrido a profundidad de Insumos, Modelo, Control y Avance con QA visual de línea base | por definir tras la línea base | Pendiente |

Consulta abierta para Gonzalo (no bloquea Z1 a Z5): empaquetar calles OSM para las 114 piezas de ciudades fuera de Lima (criterio del ADR 0119, sin red en tiempo de ejecución), o mantener el aviso de D2.
