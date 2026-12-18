# Checklist: buenas prácticas de tableros en el Dashboard (2026-12-17)

Tipo: Checklist QA fechado
Estado: En curso
Fecha: 2026-12-17
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido de Gonzalo (17-12): un frente que aplique buenas prácticas profesionales de tableros de datos al Dashboard
(jerarquía, densidad, elección de gráficos, legibilidad, accesibilidad y contraste, filtros y bases), sin tocar
Recorridos. Se comparan las prácticas con el Dashboard actual y se aplican las mejoras claras en reglas, valores
por defecto, avisos y plantillas.

Fuentes de las prácticas: guía de tableros de ArcGIS Dashboards ("Author effective dashboards"), WCAG 2.2 (1.4.3
contraste de texto y 1.4.11 contraste de objetos gráficos), ONS Service Manual ("Ordering in charts"), guía de
visualización de UKHSA, y la regla de orden de Gráficos y Analítica de Prosecnur (PR 154).

Medición de partida: práctica resuelta de la Sesión 5 (612 casos, 4 páginas, 19 bloques), vista previa a 1440 x
1000, axe-core 4 (wcag2a, wcag2aa) y tamaño de letra calculado de cada texto de los bloques.

## Lo que ya cumple (medido, no se toca)

| Práctica | Dónde vive | Cómo se comprobó |
|---|---|---|
| Cada cifra declara su base | pie "Base: N casos" de cada bloque | 19 de 19 bloques con base en la vista previa |
| Base pequeña y supresión | `datos/basePequena.ts`, `proteccion` | aviso "7 de 11 áreas con menos de 30 casos" en el mapa |
| Tope de opciones por forma (dona 5, radar 3 a 8, líneas 6 series) | `modelo/capacidadDeTipos.ts` | lectura del código |
| Paleta de escala divergente, residuales en gris | `modelo/paletas.ts` | lectura del código y captura de Gestión |
| Página uniforme señalada | `editor/composicion/` | lectura del código |
| Bloques sin terminar antes de publicar | `modelo/bloquesSinTerminar.ts` | lectura del código |

## Ítems

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Orden de partida igual al de Gráficos y Analítica: nominal de mayor a menor; escalas, listas ordinales y Sí/No en el orden del formulario (antes solo las nominales de más de 8 opciones) | `modelo/formatoBloque.ts` (`ordenDePartida`) | hecho: `formatoBloque.test.ts`, `ordenDePartida.test.ts` |
| 2 | Opciones residuales ("Otros", "No sabe", NS/NR) al final también en Tabla y Dona al ordenar, como ya hacen las barras | `bloques/Tabla.tsx`, `bloques/Dona.tsx`, `bloques/opcionesResiduales.ts` | hecho: las residuales van en el orden del formulario también en barras y ranking; `ordenDonaTabla.test.tsx` |
| 3 | Letra mínima de 11 px en los textos de datos del lector: base de cada grupo del mapa de calor (9.6 px) y cifra del rótulo del mapa (10 px) | `bloques/bloques.css` | hecho: medición después sin textos de datos bajo 11 px (quedan el norte y la escala del mapa, decorativos y ocultos al lector de pantalla) |
| 4 | Cifra que cuenta: `aria-label` en un `span` sin rol (axe `aria-prohibited-attr`, 4 nodos en Resumen) | `bloques/animacion/CifraQueCuenta.tsx` | hecho: `role="img"`; axe sin hallazgos en Resumen |
| 5 | Revisión de buenas prácticas del tablero (modelo puro, con test): página vacía, más de 9 gráficos en una página, primera página sin cifras clave arriba, barras sin valores escritos, decimales mezclados en una página, títulos repetidos en una página, sin ficha técnica, más de 5 filtros del lector | `modelo/buenasPracticasTablero.ts` | hecho: `buenasPracticasTablero.test.ts` (13 casos, con el que pone roja cada regla) |
| 6 | La revisión antes de publicar muestra las sugerencias (no impiden publicar) | `publicacion/DialogoPublicar.tsx`, `publicacion/PestanaPaquete.tsx`, `publicacion/SugerenciasDePracticas.tsx` | hecho: fila en la revisión y sección "Buenas prácticas" en Paquete con "Ver el bloque en Diseño"; la lista vacía dice qué se comprobó |
| 7 | En el lienzo, "N sugerencias" junto a "N sin terminar" lleva al bloque de cada una | `editor/practicas/` | hecho: sin bloque al que llevar, el clic abre Publicación, Paquete; `siguientePractica.test.ts` |
| 8 | `avisosDeApariencia(tablero, rotulos)` para el selector de formatos y paletas del hilo "Integrar el Dashboard en una mejor interfaz": colores libres con contraste menor a 3 a 1 sobre el fondo | `modelo/buenasPracticasTablero.ts` | hecho |
| 9 | Contraste del texto blanco en celdas medias del mapa de calor (axe: 2.45 a 3.57 a 1) | `bloques/MapaCalor.tsx` | no se cambia: la tinta se elige por APCA (decisión de Gonzalo del 27-11); axe mide con WCAG 2 |
| 10 | Capturas antes y después | `/mnt/project-files/dashboard-buenas-practicas-2026-12-17/` | hecho: 8 capturas y la medición antes y después |
