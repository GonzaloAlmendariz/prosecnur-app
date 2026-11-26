---
titulo: Checklist del tablero armado a mano sobre un estudio real
fecha: 2026-11-26
estado: en curso
---

# Checklist del tablero armado a mano sobre un estudio real

Fallas y pedidos que Gonzalo encontró al armar a mano el tablero de un estudio de 400 casos. Se prueba sobre copias del
proyecto, nunca sobre el archivo abierto.

| # | Indicación | Dónde vive | Estado | Evidencia o cómo se comprobó |
|---|---|---|---|---|
| 1 | No puede elegir un filtro por sexo | `editor/inspector`, `datos/` | No reproducida | Se eligió "Sexo" en Datos > Filtros, filtro de página, filtro de bloque y barra del lector, en la copia; Gonzalo no recuerda dónde falló |
| 2 | No se puede armar el mapa por departamento | `api/R/dashboard_tablero_geo_sugerencias.R`, `datos/PestanaTerritorio.tsx` | Hecho (773caa65f) | Copia: de 0 a 24 de 27 opciones con área; quedan Lima Metropolitana, Lima provincias y En el extranjero |
| 3 | La biblioteca se deforma (recortada a la izquierda) | `editor/biblioteca/biblioteca.css` | Hecho (8def7fee3) | scrollWidth 278 = clientWidth 278 tras un gesto lateral |
| 4 | Un bloque de 6x7 crece en Vista previa y estira a su vecino | `bloques/bloques.css`, `vista/PaginaRender.tsx`, ADR 0151 | Hecho (0e55c4271) | Distrito 324 px en Diseño y en Vista previa (antes 1,125 px) |
| 5 | Todo el editor se siente lento | `estado/`, `editor/`, `api/R/dashboard_tablero_*` | Hecho (0e55c4271, e435737d0, e4b9a9e26) | Medido por conteo: seleccionar 4,008 a 848 renders; mover o retitular ya no recalcula; resolver tras mover 0.6 s a 0.04 s |
| 6 | Rótulos académicos cortos para las preguntas del estudio | Proyecto (`rotulos` del tablero) | Hecho en el proyecto | 80 rótulos alineados con la presentación; respaldo de la versión anterior junto al proyecto |
| 7 | Cambiar de tipo de gráfico dura 0.52 s; en Diseño debe ser rápido | `editor/galeria/continuidadDeTipo.ts`, `editor/lienzo.css`, auditoría E20 y P5 | Hecho, sin commit | Decisión de Gonzalo: 0.2 s solo en Diseño; Presentar, la Vista previa y el lector siguen en 0.52 s. Medido en la copia, de Ranking a Barras: la capa duraba de 95 a 621 ms con el contenido en opacidad 0 hasta los 403 ms; ahora de 132 a 329 ms y la opacidad mínima es 0.2 |
| 8 | Al arrastrar y soltar, el bloque se va arriba a la fuerza | `modelo/rejilla.ts` (`apartar`), `modelo/operaciones.ts`, `modelo/lugarDeBloque.ts`, `estado/useTableroStore.ts` | Hecho, sin commit | Causa: `rejilla.acomodar` ponía cada bloque en la fila 0 y lo bajaba hasta caber, en cada movimiento, cambio de tamaño, alta y borrado, y otra vez al abrir (`compactarPaginas`). R no reacomoda: solo rechaza solapes. Copia, mouse: soltado tres filas más abajo volvía a la fila 16; ahora queda donde se suelta tras guardar y recargar, con el hueco también en Vista previa. Teclado y tirador comprobados. Pendiente aparte: con el teclado, si el lienzo se desplaza durante el arrastre, una flecha puede avanzar dos filas |
| 9 | La biblioteca no ayuda a saber de qué sección es cada pregunta ni cuáles son territoriales; debe guiar al analista a escoger variables | `editor/biblioteca/`, `api/R/dashboard_tablero_fuente_territorial.R` | Hecho, espera el visto bueno de Gonzalo | Copia: el motor reconoce 10 preguntas territoriales (3 por departamento, 3 por provincia, 4 por distrito), todas correctas. Filtro por clase en un menú junto al buscador (pedido de Gonzalo: los filtros en píldoras se veían desordenados), índice de secciones, grupo "Variables construidas", marca de recodificada y gráfico con que nace cada pregunta. Sin desborde a 1366 ni a 1440. No probado en la app: el salto de "Armar mapa" a Datos > Territorio |
