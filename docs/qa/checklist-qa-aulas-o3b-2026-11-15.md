# Correcciones del QA visual de aulas (oleada 3b)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-15
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 2026-11-15. Sale del QA visual de las diez pestañas de aulas a 1440x1000 y 1024x600, con el proyecto
hsvg2026 calculado (marco construido, alumnos por CH confirmados, cálculo de 2,500 encuestas y 197 titulares).
Parte del plan `docs/qa/plan-implementacion-maquetas-calc-muestra-2026-11-13.md`, ítems 5.5 a 5.15.

| # | Hallazgo | Severidad | Dónde vive | Línea | Estado |
|---|---|---|---|---|---|
| 1 | Criterios del estudiante y Salud de los criterios muestran `teacher_type` y `session_type`, comillas angulares, "NINGUNA", cifras sin separador, "1 categorías" y raya en avisos | Alta | `universidad/criterios/**`, salud de criterios; parte del texto sale del motor (`api/R/calc_muestra_*`) | B | Hecho (52cdb49ec, verificador aprobado) |
| 2 | Población: los filtros no restan (todo 29,083), falta la caja de la población objetivo (D19 declara 5), "Cuotas sexo" dice "M", faltan cifras de hombres en tres facultades, eje de ciclo con decimales | Alta (C5) | `universidad/marco/` (Población) | B | Hecho (cd24dd183, revisor metodológico y verificador aprobados); embudo HSVG 29,083 → 25,880 → 23,462 → 23,239 → 21,362 → 21,362 |
| 3 | Cobertura, "Alumnos por facultad": 100 % en todas (elegibles contra elegibles), leyenda "No elegibles" sin datos | Media-alta (C5) | `motor/pestanas/TabCobertura.tsx` | B | Hecho (cd24dd183): 73.5 % = 21,362 / 29,083 |
| 4 | Cursos-horario: punto medio como separador, código interno C8, "SÓLO 16 FACULTAD(ES)" con 15 en el estudio, denominador 4,343 contra 5,263 | Media (C5) | `universidad/marco/` (Cursos-horario) | B | Hecho (04251876a) |
| 5 | Variables: tarjetas estiradas con bandas vacías, Edad, Matriculados y Formación "sin valores" mientras Explorador los ve, aviso de columna ausente junto a tarjeta Confirmada, 5 columnas en vez de 4, Filtros de corte sin panel | Media (C2, C5) | `universidad/definicion/` (Variables) | A | Hecho (af5d06e24) |
| 6 | Scroll atrapado: inventario de Consistencia, tres scrolls anidados en Explorador a 1024 que cortan "Distintos", rótulos recortados sin puntos suspensivos | Media (C4) | `universidad/definicion/` y `marco/MarcoConsistenciaTab.tsx` | A | Hecho (fe1c59af4) |
| 7 | Fuentes: "Referencia histórica de asistencia: PENDIENTE" con dos estudios cargados, opciones del escenario centradas, aviso "modo dos bases" que nombra "el archivo 2025", MATRICULADO y CURSO Y HORARIO | Media (C5) | `universidad/definicion/` (Fuentes) | A | Hecho (79ab16a87) |
| 8 | Estudio: "Recorrido del estudio" marca Marco "Listo" mientras Selección pide reconstruir; mapa sin flechas entre cajas | Media (C5) | `universidad/definicion/` (Estudio) | A | Hecho (1d2d5f527) |
| 9 | Altura útil a 1024x600: el indicador de pasos y la cabecera de pestaña quedan fijos y el scroll queda en 174 px; en la maqueta el indicador se desplaza con el contenido. La cabecera de pestaña va en versalitas ("Marco, pestaña 1 de 6") | Media (C4) | `universidad/UniversidadDesk.tsx`, `general/PasosDeSeccion.tsx`, `universidad/ui/UniversityTabHeader.tsx` | B | Hecho (4269a76e2; versalitas del antetítulo resueltas en el kit, aa6d5cf84) |
| 10 | Consistencia: texto del motor sin separador de miles, "1 cursos-horario … no tienen", "99.9%" frente a "52.0 %" | Baja | `marco/MarcoConsistenciaTab.tsx`, textos del motor | A | Hecho (fe1c59af4) |
| 11 | Histórico: el motivo largo se trunca en la columna Meta y se repite, la tabla no tiene fila de total, el código del curso-horario aparece dos veces en el ranking, "—" como celda sin dato en el ranking | Baja | `universidad/historico/`, `definicion/RankingDesempenoCard.tsx` | A | Hecho (80b05831f) |
| 12 | Explorador: puntos suspensivos en controles ("Filtrar por…", "Elegir columna…") | Baja | `universidad/definicion/` (Explorador) | A | Hecho (fe1c59af4) |
| 13 | Selección no ofrece "Seleccionar titulares": dice que los criterios cambiaron después de construir el marco y tres reconstrucciones no lo levantan | Alta (bloquea el flujo) | `universidad/shared/efectividadFuente.ts`. Causa: no eran los criterios sino la fuente de la tasa de efectividad; sin declaración el motor sella "historico" al construir y el front leía la ausencia como "calibración embebida", así que cada reconstrucción volvía a quedar desactualizada (comprobado con el `state.rds` del proyecto: antes `true`, después `false`) | Lead | Hecho (814688677 y ea79bf691) |
| 15 | Las excepciones de `teacher_type` y `session_type` traen categorías con slugs pegados ("docente_contratado_contratado", "teorico_teorico_practico_teorico_laboratorio"), que no existen en la base; Salud de los criterios lo acusa | Media | Criterios (`universidad/criterios/**`, motor) | B | Hecho en el anonimizador (e93e01c11). hsvg2026 no se re-anonimiza (Gonzalo, 2026-11-15) |
| 14 | Comparar métodos muestra "Equilibrar el sorteo por faculty / sex_top_1 / size_group" (fuera del alcance de 3b) | Media | Selección | Después | Pendiente |

Conforme en el mismo QA: indicador de pasos (reparto y presencia), y en el Histórico la meta por facultad que suma la
meta del estudio (3,522 = 2,858 + 664), la lectura en su panel, Equivalencias con las no elegibles desactivadas, "sin
dato" en Resp. M/H y el asistente que se desplaza a la vista.
