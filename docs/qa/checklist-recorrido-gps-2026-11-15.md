# Checklist: Recorrido por GPS (Monitoreo territorial, Avance)

Tipo: Checklist de pedido con varias indicaciones
Fecha: 2026-11-15
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 2, 2026-11-15
Estado: En curso
Avance: diseño aprobado por Gonzalo el 2026-11-16 (versión 14, con D1 A y D2 A); implementado y commiteado (4e2028087, d76e80816, 0cad5a307, a682655f6, ecf6ca098). Solo Gonzalo lo da por terminado.
Diseño: https://claude.ai/artifact/FjUkK9LMoTMGWxfRtkwWfd (privado; no se versiona porque lleva el GPS de la UMP 67, aunque movido unos metros).

Pedido de Gonzalo: Avance › UMP (tabla, exploración "UMP N, formulario por formulario", capas Recorrido, Estado y Cuota, panel del caso, cuota por variable e "Historia de la UMP") y Avance › Mapa (UMP numeradas sobre las manzanas del distrito) muestran casi lo mismo. Deben ser una sola vista, "Recorrido por GPS", que conserve todo lo que hoy muestran las dos. Proyecto de verificación: `ACNURCG.pulso` (perfil territorial, UMP 67 de Los Olivos con calles INEI).

## Cómo está hoy (descubrimiento del 2026-11-15, solo lectura)

- Avance › Mapa: `frontend/src/features/monitoreo/profiles/territorial/avance/MapaTab.tsx` (SVG propio con `useZoomDelMapa`, tres alturas: campo, distrito, UMP; ficha `FichaDeUmp` al costado; con envío por cuotas monta `MapaDeCasos.tsx`).
- Avance › UMP: `UmpsTab.tsx` (tabla) y, con `panel=ump&foco=<UMP>`, `ExploracionUmp.tsx` (SVG con `VISTA_FIJA`: "El mapa no tiene zoom", `ExploracionUmp.tsx:57`) + `HistoriaUmp.tsx`.
- Calles de los dos: `profiles/territorial/mapa/` (`useCapaDeCalles`, `FondoDeCalles`, `RotulosDeCalles`), en SVG.
- Hojas de ruta usa otro motor: `features/hojasRuta/mapa/lienzo/LienzoMapa.tsx` (Canvas 2D, cámara con vuelo, rueda, arrastre y límite de cámara en `limites.ts`, calles por jerarquía con `trazoCalles.ts`, rótulos con rescate en `rotulosRescate.ts`).
- Nombres: Control › `recorrido` ya se rotula "GPS de la jornada" (commit 8bd8ff7c2, ADR 0149 §8): GPS de cada encuestador en su jornada, agrupado por la UMP reportada. Avance › `mapa` ("Mapa") y Avance › `umps` ("UMP") en `lib/navegacion/catalogos/monitoreo.ts:65-66`.

## Ítems

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Unir UMP y Mapa en una sola vista "Recorrido por GPS", sin perder nada de lo que muestran; revisar el choque de nombre con "GPS de la jornada" (Control) | catálogo de navegación (`catalogos/monitoreo.ts`), `direccionTerritorial.ts` (alias `avance/mapa` y `avance/umps`), `MapaTab.tsx`, `UmpsTab.tsx`, `ExploracionUmp.tsx` | Implementado (0cad5a307, ecf6ca098): pestaña única "Recorrido por GPS"; D1 A. Visto en ACNURCG a 1440, 1366, 1280, 1024 y 1710 |
| 2 | Mapa al nivel del de Hojas de ruta, en lo posible con el mismo lienzo | `hojasRuta/mapa/lienzo/LienzoMapa.tsx` reusado desde Monitoreo | Implementado (0cad5a307): lienzo de Hojas de ruta importado sin editarlo, calles con nombre. Visto en Los Olivos |
| 3 | En el distrito, el círculo lleva el número de la UMP y es legible de lejos; el clic sobre el círculo siempre responde | marcador de UMP en el lienzo, zona de clic en pantalla | Implementado (0cad5a307): marcador de 24 px fijo en pantalla y clic en radio de 18 px antes que la manzana. Visto |
| 4 | Dentro de una UMP el mapa se mueve y hace zoom, con encuadre inicial razonable y límite de encuadre | cámara del lienzo (`camara.ts`, `limites.ts`) | Implementado (0cad5a307, ecf6ca098): arrastre, rueda, encuadre en la manzana en uso (50 m en la UMP 67), límite del distrito, re-encuadre al volver por la dirección. Visto |
| 5 | "Historia de la UMP" se rediseña para que diga qué mide, o se reemplaza. Gonzalo (2026-11-16): la curva escalonada "no se entiende" | `HistoriaUmp.tsx`, `historiaUmpModel.ts` | Implementado (0cad5a307): casillas rellenas con meta y subsanación, frase con la cuenta, jornadas con horario en carriles. Visto en la UMP 67 |
| 6 | Animación sencilla del recorrido que siga los casos en orden de hora. Gonzalo (2026-11-16): "más juguetona", con pop up elegante | capa Recorrido de la vista nueva | Implementado (0cad5a307 y rondas 4 a 8): rebote, onda, tarjeta por formulario, cámara que acompaña, cuota que se llena, perilla que se desliza. Lógica medida en la app; la fluidez con el panel visible sigue sin ver |
| 7 | La mejora de los mapas vale también para Control › GPS de la jornada (mismo lienzo, mismas calles, mismo encuadre libre) | `TerritorialValidationGeoWorkbench.tsx` (vista `calidad/geolocalizacion`, `direccionTerritorial.ts:110`) | Implementado (a682655f6): mismo lienzo, encuestador con nombre, horario, reproducción. Visto con P316 23/06 |
| 8 | El marcador se ve mal: en GPS de la jornada el caso fuera de rango sale como círculo verde dentro de un cuadrado naranja, y cada punto lleva una línea punteada al centro de la manzana | marcador compartido de las dos vistas | Implementado (0cad5a307, a682655f6): un solo marcador por caso, forma por sexo; sin líneas al centro. Visto |
| 9 | El mapa "Distancia a su manzana" de Control › Bandeja se ve mal: punto y cuadrado sin calles, rótulo de la distancia encima del cuadrado y cifra distinta a la del texto (360 m contra 9 km en el caso 55d44a44) | panel del caso en la Bandeja | Implementado (a682655f6, d76e80816): lienzo, cápsula de borde, plano de ubicación. Visto con 55d44a44; la columna Distancia necesita el paquete R reinstalado para verse con la cifra nueva |
| 10 | Faltaba información de las vistas actuales: la Historia de la UMP, la cuota por variable que se completa y ver cómo se llenan solo las efectivas; GPS de la jornada debe mostrar el nombre del encuestador y aprovechar para verse mejor | Historia con ejes y capítulos sincronizada con la reproducción, cuota que se llena al reproducir, "Solo los que cuentan", horario por jornada, tabla de UMP, ficha completa; GPS de la jornada con nombre, horario y UMP agrupadas | Implementado (0cad5a307): Historia, cuota que se llena, "Solo los que cuentan", nombre del encuestador |

## Decisiones pendientes (en el diseño)

- D1. Nombres: (A, recomendada) Avance › "Recorrido por GPS" por UMP y Control › "GPS de la jornada" por encuestador y día, con el mismo lienzo y salto entre ambas con el caso elegido; (B) una sola vista y GPS de la jornada sale de Control.
- D2. Distancia de cada formulario: (A, recomendada) medir contra la manzana de su UMP (titular o reemplazo en uso) y dejar la manzana más cercana como dato aparte; (B) dejar la regla actual (manzana de la muestra más cercana).
- La Historia de la UMP ya no es decisión: Gonzalo pidió conservarla (2026-11-15); la v3 la mantiene con ejes, meta rotulada y capítulos.

## Decisiones tomadas en el loop (revisables por Gonzalo)

- 2026-11-16, D2 extendida a la observación (opción C del revisor metodológico): `geo_estado` usa la distancia a la manzana de la UMP del formulario. En ACNURCG las efectivas no cambian (1 283), ninguna UMP pasa de completa a pendiente, y la observación y la Bandeja suben de 255 a 342 (94 formularios pasan de "cuenta" a "en observación", 7 al revés). Las UMP 148, 33 y 48 concentran el aumento: sus formularios están junto a la manzana de otra UMP (ADR 0149 §8). La conciliación espacial sigue puntuando con la manzana más cercana. Commit 4e2028087.
- 2026-11-16, Gonzalo: una UMP completa (también con subsanación) no ofrece "Sustituir por el reemplazo" (commit 035d7d1be).
- 2026-11-16, Gonzalo: la perilla de la reproducción se desliza en lugar de saltar y el ritmo sube de 0.8 a 1.1 formularios por segundo (commit 2373913c9).
- 2026-11-16, Gonzalo: con la rueda sola la página se desplaza; el mapa se acerca con pellizco, Ctrl o Cmd, o Mayús más la rueda, y la barra de reproducción queda dentro de la ventana (commit 2915949fa).
- 2026-11-16, Gonzalo: cuando coordinación corrige en Conciliación la UMP que el encuestador escribió mal, los mapas usan la UMP corregida (el motor ya lo hacía) y ahora lo dicen: "UMP corregida en Conciliación: el encuestador escribió 64." (commit b18d5f345). ACNURCG no tiene correcciones por formulario: comprobado con tests de R y de pantalla, no en la app.
- 2026-11-16, motor: review_cases publica advance_block_ump y casos-ump compara la UMP declarada sin mayúsculas (commit cdf911573).
- 2026-11-16, la banda "Fuera de distrito" de la hoja GPS interna se decide por distrito (ubigeo), no por más de 900 m.

## Hallazgos al revisar los datos (2026-11-15, UMP 67 de ACNURCG)

- La hora pierde la tarde: `GET /api/monitoreo/territorial/casos-ump?ump=67` entrega `"hora": "04:58pm"` (momento 21:58Z, 16:58 en Lima) y la tarjeta del caso corta `hora.slice(0, 5)` (`ExploracionUmp.tsx`, TarjetaDeCaso): muestra "14/06, 04:58" para las 16:58.
- Comprobado: la distancia del motor es a la manzana de la muestra más cercana, no a la de su UMP. El formulario 8 de la UMP 67 tiene `nearest_block_id` 150117028000440 (UMP 68) y `distance_m` 136.5; de su manzana 15011702600018 está a unos 885 m (cálculo de la maqueta). Lo mismo en P316 el 23/06: formulario de las 10:14 a 2,412 m según el motor y a unos 8 km de la manzana de su UMP. Va a D2.
- El id de manzana de la API (`150117026000180`) tiene un dígito más que el `IDMANZANA` del INEI (`15011702600018`).
- Datos de la maqueta v3: `/api/monitoreo/state` de ACNURCG (block_progress, route_quota_progress, response_audit, operational_adjustments activos). Subsanaciones activas en Los Olivos: 04/07, UMP 64 a UMP 63 y UMP 67 a UMP 68 (mujer, 45 a 59).
