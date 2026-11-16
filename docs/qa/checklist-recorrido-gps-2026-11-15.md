# Checklist: Recorrido por GPS (Monitoreo territorial, Avance)

Versión 2, 2026-11-15
Estado: diseño aprobado por Gonzalo el 2026-11-16 (versión 14, con D1 A y D2 A); implementación en curso en loop de 30 min sin consultas.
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
| 1 | Unir UMP y Mapa en una sola vista "Recorrido por GPS", sin perder nada de lo que muestran; revisar el choque de nombre con "GPS de la jornada" (Control) | catálogo de navegación (`catalogos/monitoreo.ts`), `direccionTerritorial.ts` (alias `avance/mapa` y `avance/umps`), `MapaTab.tsx`, `UmpsTab.tsx`, `ExploracionUmp.tsx` | Diseño publicado, por aprobar |
| 2 | Mapa al nivel del de Hojas de ruta, en lo posible con el mismo lienzo | `hojasRuta/mapa/lienzo/LienzoMapa.tsx` reusado desde Monitoreo | Diseño publicado, por aprobar |
| 3 | En el distrito, el círculo lleva el número de la UMP y es legible de lejos; el clic sobre el círculo siempre responde | marcador de UMP en el lienzo, zona de clic en pantalla | Diseño publicado, por aprobar |
| 4 | Dentro de una UMP el mapa se mueve y hace zoom, con encuadre inicial razonable y límite de encuadre | cámara del lienzo (`camara.ts`, `limites.ts`) | Diseño publicado, por aprobar |
| 5 | "Historia de la UMP" se rediseña para que diga qué mide, o se reemplaza. Gonzalo (2026-11-16): la curva escalonada "no se entiende" | `HistoriaUmp.tsx`, `historiaUmpModel.ts` | Diseño v5: casillas (una por formulario que cuenta, color de su jornada, raya de la meta, subsanación aparte) y una frase con la cuenta; por aprobar |
| 6 | Animación sencilla del recorrido que siga los casos en orden de hora. Gonzalo (2026-11-16): "más juguetona", con pop up elegante | capa Recorrido de la vista nueva | Diseño v12: tramo que se dibuja, marcador con rebote y onda, una sola tarjeta a la vez (formulario, hora, sexo, edad, resultado y distancia) que no deja rastro, cámara que acompaña cada cambio de UMP y vuelve a la jornada al terminar, marcas del horario de gris a color; marcadores con forma por sexo (cuadro hombre, círculo mujer) y color por grupo de edad en la capa Cuota, que abre por defecto; sin movimiento con `prefers-reduced-motion`; por aprobar |
| 7 | La mejora de los mapas vale también para Control › GPS de la jornada (mismo lienzo, mismas calles, mismo encuadre libre) | `TerritorialValidationGeoWorkbench.tsx` (vista `calidad/geolocalizacion`, `direccionTerritorial.ts:110`) | Diseño publicado, por aprobar |
| 8 | El marcador se ve mal: en GPS de la jornada el caso fuera de rango sale como círculo verde dentro de un cuadrado naranja, y cada punto lleva una línea punteada al centro de la manzana | marcador compartido de las dos vistas | Diseño publicado, por aprobar |
| 9 | El mapa "Distancia a su manzana" de Control › Bandeja se ve mal: punto y cuadrado sin calles, rótulo de la distancia encima del cuadrado y cifra distinta a la del texto (360 m contra 9 km en el caso 55d44a44) | panel del caso en la Bandeja | Diseño publicado, por aprobar |
| 10 | Faltaba información de las vistas actuales: la Historia de la UMP, la cuota por variable que se completa y ver cómo se llenan solo las efectivas; GPS de la jornada debe mostrar el nombre del encuestador y aprovechar para verse mejor | Historia con ejes y capítulos sincronizada con la reproducción, cuota que se llena al reproducir, "Solo los que cuentan", horario por jornada, tabla de UMP, ficha completa; GPS de la jornada con nombre, horario y UMP agrupadas | Diseño v3 publicado, por aprobar |

## Decisiones pendientes (en el diseño)

- D1. Nombres: (A, recomendada) Avance › "Recorrido por GPS" por UMP y Control › "GPS de la jornada" por encuestador y día, con el mismo lienzo y salto entre ambas con el caso elegido; (B) una sola vista y GPS de la jornada sale de Control.
- D2. Distancia de cada formulario: (A, recomendada) medir contra la manzana de su UMP (titular o reemplazo en uso) y dejar la manzana más cercana como dato aparte; (B) dejar la regla actual (manzana de la muestra más cercana).
- La Historia de la UMP ya no es decisión: Gonzalo pidió conservarla (2026-11-15); la v3 la mantiene con ejes, meta rotulada y capítulos.

## Decisiones tomadas en el loop (revisables por Gonzalo)

- 2026-11-16, D2 extendida a la observación (opción C del revisor metodológico): `geo_estado` usa la distancia a la manzana de la UMP del formulario. En ACNURCG las efectivas no cambian (1 283), ninguna UMP pasa de completa a pendiente, y la observación y la Bandeja suben de 255 a 342 (94 formularios pasan de "cuenta" a "en observación", 7 al revés). Las UMP 148, 33 y 48 concentran el aumento: sus formularios están junto a la manzana de otra UMP (ADR 0149 §8). La conciliación espacial sigue puntuando con la manzana más cercana. Commit 4e2028087.
- 2026-11-16, la banda "Fuera de distrito" de la hoja GPS interna se decide por distrito (ubigeo), no por más de 900 m.

## Hallazgos al revisar los datos (2026-11-15, UMP 67 de ACNURCG)

- La hora pierde la tarde: `GET /api/monitoreo/territorial/casos-ump?ump=67` entrega `"hora": "04:58pm"` (momento 21:58Z, 16:58 en Lima) y la tarjeta del caso corta `hora.slice(0, 5)` (`ExploracionUmp.tsx`, TarjetaDeCaso): muestra "14/06, 04:58" para las 16:58.
- Comprobado: la distancia del motor es a la manzana de la muestra más cercana, no a la de su UMP. El formulario 8 de la UMP 67 tiene `nearest_block_id` 150117028000440 (UMP 68) y `distance_m` 136.5; de su manzana 15011702600018 está a unos 885 m (cálculo de la maqueta). Lo mismo en P316 el 23/06: formulario de las 10:14 a 2,412 m según el motor y a unos 8 km de la manzana de su UMP. Va a D2.
- El id de manzana de la API (`150117026000180`) tiene un dígito más que el `IDMANZANA` del INEI (`15011702600018`).
- Datos de la maqueta v3: `/api/monitoreo/state` de ACNURCG (block_progress, route_quota_progress, response_audit, operational_adjustments activos). Subsanaciones activas en Los Olivos: 04/07, UMP 64 a UMP 63 y UMP 67 a UMP 68 (mujer, 45 a 59).
