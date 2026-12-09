# Checklist: cierre del Dashboard para la capacitación (2026-12-08)

Autoridad: Pedido de Gonzalo (2026-12-08); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-08

Continúa [checklist-dashboard-reforma-2026-11-20.md](checklist-dashboard-reforma-2026-11-20.md). Rama
`claude/project-thread-beiplk`. Estudio de prueba: el instrumento de la Sesión 3 con 612 casos sintéticos, más turno y
región de procedencia (códigos de departamento), y un tablero de 4 páginas con un recorrido de 8 escenas.

Sigue en [checklist-dashboard-profundizacion-2026-12-09.md](checklist-dashboard-profundizacion-2026-12-09.md).

## Recorrido visual de la app (H)

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| H1 | Rótulo automático pobre de una pregunta (punto final, una sola palabra) | `modelo/rotulos.ts` (`rotuloCorto`) | Hecho (`10ee7ace`), con test |
| H2 | "Es una escala" repetido en cada una de las 16 preguntas de la misma lista | `datos/ListasDeEscala.tsx` | Hecho (`10ee7ace`): se declara una vez por lista |
| H3 | La múltiple no dibuja su barra en Preguntas | `datos/TiraDeRespuestas.tsx` | Hecho (`10ee7ace`): distribución en miniatura |
| H4 | "Apurimac", "Junin" sin tilde en Agrupaciones | `datos/PestanaAgrupaciones.tsx` | No es un defecto. El DOM dice "Apurímac" y "Junín" (leído con Playwright); en la captura a 11 px la tilde no se distingue |
| H5 | Territorio parte en Distrito aunque las opciones son departamentos | `modelo/geo.ts`, `datos/PestanaTerritorio.tsx` | Hecho (`6dbb29ff`): detecta el nivel y toma el código de la opción cuando ya es ubigeo |
| H6 | "Sin área: falta su código" y marcador "000000" | `datos/PestanaTerritorio.tsx` | Hecho: ninguno de los dos textos queda en el código (grep) |
| H7 | Pestañas de Datos con medio panel vacío | `datos/MarcoDePestanas.tsx`, `datos/marco.css` | Hecho (`10ee7ace`): riel lateral como los demás módulos; Filtros con la barra del lector de muestra; Agrupaciones y Territorio a ancho completo (captura revisada a 1440) |
| H8 | Plantillas dan E_INTERNAL en un estudio sin secciones | `api/R/dashboard_tablero_plantillas.R` | Hecho (`6dbb29ff`), con test |
| H9 | Fila de cifras con un ítem en error queda en esqueleto | `estado/useResultados.ts`, `bloques/FilaCifras.tsx` | Hecho (`37698940`): dice la causa y cuenta como bloque sin terminar |
| H10 | Dona chica monta la leyenda sobre la base | `bloques/bloques.css` | Hecho (`37698940`) |
| H11, H21 | Histograma: rótulos fuera del bloque y sin eje de tramos | `bloques/` | Hecho (`37698940`) |
| H12 | Abrir el tablero lo marca "sin guardar" | `estado/useTableroStore.ts` | Hecho (`10ee7ace`): la primera página ya no se guarda al abrir |
| H13 | Base "default" a la vista | `estado/useBases.ts` | Hecho (`10ee7ace`): "Base del estudio" |
| H14 | Escalas con "SIN INF" (99) como opción | práctica | No es del código: la práctica declara el 99 como código especial en Analítica (ejercicio de la Sesión 5) |
| H15 | Escala con más filas que su alto se desvanece | `bloques/Escala.tsx` | Hecho (`37698940`): "y N más" |
| H16, H25 | Radar, líneas y mapa de calor nacen "Sin cifra elegida" | `bloques/cifraDePartida.ts` | Hecho (`37698940`): parten con Top Two Box o la primera opción |
| H18, H26 | Clases del mapa con tres decimales o de un solo valor; dibujo cortado | `bloques/mapaClases.ts`, `bloques/Mapa.tsx` | Hecho (`37698940`): clases como rangos y dibujo dentro del bloque |
| H20 | Ranking con letra mayor que sus vecinos | `bloques/` | Hecho (`37698940`) |
| H22 | Ficha técnica: "Tipo de estudio: En aulas" sin que el estudio lo declare | práctica | No es del código: el tipo viene del estudio clonado de la Sesión 3 (ADR 0151 §6 publica el tipo deducido). La práctica lo declara en la Ficha del estudio |
| H23 | Tabla con la fila Base cortada al pie | `bloques/Tabla.tsx` | Hecho (`37698940`) |
| H27 | "Otros" para la opción "Otro" | `modelo/otrasRespuestas.ts` | Hecho (`48f43dfc`): la agrupación se rotula "Otras respuestas" |
| H28 | Recorrido listo con escena titulada con el nombre de la columna y repetida | `recorridos/laminasDePartida.ts` | Hecho (`6dbb29ff`). Los titulares ya guardados en un documento viejo no se reescriben |
| H33 | La fila de cifras con error no contaba como sin terminar | `bloques/bloquesSinTerminar.ts` | Hecho (`37698940`) |

## Segunda pasada visual (P)

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| P1 | Escena de una sola cifra de la fila decía "De 2 a 6 cifras" | `modelo/capacidadDeTipos.ts` | Hecho (`62f0b121`), visto en Presentar |
| P2 | Escena de tres cifras: la primera cortada por la izquierda, números fuera de su columna | `vista/laminas.css`, `vista/Lamina.tsx` | Hecho (`62f0b121`), visto en Presentar a 1440 |
| P3 | Filas de una escala repiten el comienzo que ya dice el título | `bloques/Escala.tsx` | Hecho (`62f0b121`), con test y captura de Formación |
| P4 | El aviso del promedio con un 99 nombraba la columna | `api/R/dashboard_tablero_promedio.R` | Hecho (`62f0b121`), con test |
| P5 | Visor publicado con el mapa de calor "Mapa sin cifra" | build del visor | Hecho: el visor estaba sin reconstruir; con el build actual el HTML único muestra la cifra (cuatro páginas revisadas) |
| P6 | Rótulos de barras de una línea e iguales en escenas | `escenas/ajuste.ts` | Hecho (`911ce77b`), con test |
| P7 | Cifra y base cambian en cuadros distintos al filtrar | `bloques/animacion/useCifraQueCuenta.ts` | Hecho (`911ce77b`), registrado cuadro a cuadro |
| P8 | Tabla en un bloque de 227 px corta sus columnas | `bloques/bloques.css` | Hecho (`911ce77b`) |
| P9 | Un filtro oculto para proteger otra categoría decía "menos de 5 casos" | `bloques/causas.ts` | Hecho (`61972546`), con test |

## Decisiones de Gonzalo (2026-12-08)

| Ítem | Decisión | Estado |
|---|---|---|
| G1 | Temas con nombre, guardar paleta y candados por opción: para después, sin ADR | Bloqueado por decisión: fuera de esta entrega |
| G2 | Borrar el código sin uso | Hecho (`4961aa7e`): siete archivos del editor de láminas viejo y `pestanaDashboard.ts`. `DashboardPage` y `tabs/` quedan porque el modo público los carga para artefactos ya publicados (`PublicArtifactApp.tsx:8`, `api/R/dashboard_publish.R`); retirarlos exige decidir el destino del modo público |
| G3 | La leyenda se corre mientras la lista de la esfera está abierta | Hecho (`48f43dfc`). Cuando la leyenda ocupa todo el ancho y el panel casi todo el alto, no hay lugar libre y queda donde está (medido en las escenas 4 y 6) |
| G4 | El periodo de campo sale siempre en el tablero publicado | Hecho (`a9b98bce`, `4961aa7e`): viaja en el índice y el visor lo muestra en la cabecera |
| G5 | Dona con más de 5 opciones pasa sola a barras y lo dice | Hecho (`48f43dfc`) |
| G6 | Solo "Comparar por" viaja en el enlace | Hecho: es el comportamiento actual, sin cambios |
| G7 | Ocultar también una base vecina | Hecho (`be6937b9`), en todo el tablero en protección estricta |
| G8 | "No sabe" sigue en la base | Hecho: sin cambios |
| G9 | Paridad con el PPT: recodificada, "Otras respuestas", "< 0.1 %" | Hecho (`48f43dfc`) |
| G10 | workers.dev, la app relee la carpeta de entregables, la prueba real la hace Gonzalo | Hecho en la app (`a9b98bce`). La prueba con Cloudflare queda en Gonzalo: necesita su cuenta y su token |
| G11 | Práctica: el estudio de la Sesión 3 ampliado a unos 600 casos con región | Hecho: 612 casos con turno y región |

## Pendientes del checklist anterior

| Ítem | Estado al 2026-12-08 |
|---|---|
| A1 | Hecho con G7 (`be6937b9`) |
| D10 | Hecho en parte con G2; el resto bloqueado por el modo público (ver G2) |
| D9, P5 | Bloqueado: la cuenta y el token de Cloudflare son de Gonzalo |
| R2 | Hecho (`911ce77b`): áreas con base chica al final y fuera de la cifra de escena |
| R15 | Hecho: el buscador de "Comparar por" rotula como el de Datos (`48f43dfc`) |
| R20 | Hecho (`911ce77b`) |
| R21 | Hecho. Decisión de Gonzalo (2026-12-08): el territorio repartido en dos preguntas se une en una variable de Procesamiento. Segmentos de cruce con preguntas adicionales por base (gana el primer valor con destino) y disponibles también en un estudio de una base, donde solo crean la calculada (enmiendas al ADR 0107). Comprobado en la práctica a 1440x1000 y 1024x600: el editor con dos preguntas y `cruce_<clave>` elegible en el inspector del tablero |
| R23 | Hecho (`c9722b85`): mediana con la función de Analítica. Decisión de Gonzalo (2026-12-08): sin ponderar, la mediana par es el promedio de los dos centrales en Analítica, Dashboard y Gráficos (1, 2, 3, 4 da 2.5; `reporte_mediana_resumen.R`); con base ponderada sigue el cuantil ponderado |
| Q13 | Hecho en tres de cuatro (`911ce77b`); el fantasma del arrastre sobre la barra no se reproduce a 1440 ni a 1024 |
| S20 | Hecho (`911ce77b`) |
| Distritos | Hecho (`a9b98bce`): 1,873 límites del IGN conectados |
| Miniaturas | Hecho (`48f43dfc`): no se quedan en esqueleto |
| R14, S14, D4 | No reproducidos en esta pasada (Presentar, Recorridos y el HTML recorridos de punta a punta sin el defecto) |
| M11 | Hecho (`37698940`): las clases del mapa son rangos; pide revisión metodológica independiente |

## Bloques en su tamaño mínimo (revisión de la guía, 2026-12-08)

Gonzalo vio desbordes en la página 29 de la guía; el hilo de capacitación barrió cada bloque con el arnés (`arnes/barrido.html`).
Comprobado con capturas antes y después en el arnés a 1340 px.

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| B1 | Miniaturas de Barras, Múltiple y Ranking cortadas en la Biblioteca | `editor/biblioteca/biblioteca.css` | Hecho: el dibujo medía 58 px en una caja de 44 |
| B2 | Mínimos que cortaban contenido con el desvanecido | `modelo/capacidadDeTipos.ts`, `bloques/BarrasEnLaCelda.ts` | Hecho. Mínimos nuevos: cifra 3 filas, hallazgo 4, ranking 4, escala 4 (5 en 4 columnas), radar 7, líneas 6; por forma: columnas 4, agrupadas 5. Áreas y ficha técnica recortan con "y N más". Dona y torta 12x4 y mapas 4x6 no son defecto: su mínimo ya era mayor |
| B3 | Donas comparadas: rótulos sobre las donas y total vacío | `comparado/DonasPorGrupo.tsx`, arnés | Hecho: el arnés medía con el alto del bloque de partida; la dona del total lleva el grosor de las demás. En 4x6 y 12x6 la app dibuja otra forma |
| B4 | Radares comparados 4x7 con ejes pisados | regla de formas | No se dibuja en la app: en esa celda la regla elige mapa de calor o avisa que no caben los grupos |
| B5 | Cifras comparadas 3x3 cortadas | regla de formas | No se dibuja en la app: en esa celda la regla elige lista |
| B6 | Nota de los cuadrantes sobre el eje X | cuerpo de la dispersión | Hecho: los separadores ya no se reparten el alto |
| B7 | Apiladas, pegadas y cruces sin "y N más" | `bloques/Cruce.tsx`, `comparado/CruceComparado.tsx` | Hecho |
| B8 | Mapas 4x6 cortados | `modelo/capacidadDeTipos.ts` | No es defecto: su mínimo declarado es 5x9 y 5x10 |

