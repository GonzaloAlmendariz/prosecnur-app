# Lógica del embudo de cursos-horario (modo aulas)

Tipo: Estudio de lógica
Estado: Vigente
Fecha: 2026-11-15
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 1, 2026-11-15. Estudio de solo lectura previo a rediseñar la pestaña "Cursos-horario: criterios + radiografía" de Cálculo de muestra.

Rutas: `R/` = `api/R/`, `U/` = `frontend/src/features/calcMuestra/universidad/`, `CAT` = `frontend/src/lib/navegacion/catalogos/calcMuestra.ts`. Datos reales: `qa_final.pulso` (copia en el scratchpad de la sesión; frame `3c270e86…`, construido el 2026-11-15 08:52 UTC). Ese proyecto está anonimizado: las facultades llevan nombres de persona ("Andres", "Karina E Karina"). Se citan así.

## 1. Dos embudos, dos unidades

El marco de aulas se construye con dos filtros que trabajan sobre unidades distintas (`docs/calc-muestra-recorrido-spec.md`, ADR 0060):

| Embudo | Unidad | Qué decide | Resultado en qa_final |
|---|---|---|---|
| Criterios del estudiante | estudiante único | quién es población objetivo (N) y quién cuenta como elegible dentro de cada aula | 29,083 → 21,362 estudiantes |
| Criterios de curso-horario | curso-horario único | qué cursos-horario pueden ser seleccionados | 5,263 → 2,561 cursos-horario |

El puente entre ambos es `eligible_n`: cuántos estudiantes elegibles únicos tiene cada curso-horario (`R/calc_muestra_aulas.R:1392-1404`). Por eso los criterios de estudiante corren antes: el mínimo de elegibles mide a los que sobreviven a ellos (`R/calc_muestra_aulas_criterios_cascada.R:28-30`). En la cascada, un criterio de estudiante solo quita un curso-horario si lo deja con cero elegibles (grupo de columnas "Criterios de estudiante, quitan un curso-horario sólo si lo vacían", `U/marco/matrizCascadaModel.ts:128-132`).

Después del marco hay una tercera decisión que no cambia qué cursos-horario entran sino cuántos hacen falta: el estadístico de alumnos por curso-horario por facultad (pestaña "Alumnos por CH", sección 2.10).

## 2. Motor (R)

### 2.1 Criterios del estudiante

- Registro de variables y su alcance: `R/calc_muestra_aulas_criterios.R:52-90`. De estudiante: Formación, Condición de matrícula, Edad, Facultad (estratifica), Ciclo o nivel curricular.
- Cada criterio declara su capa: "marco" recorta N; "instrumento" y "procesamiento" no recortan, se reportan (`R/calc_muestra_aulas_criterios.R:1735`, rótulos de capa en `U/criterios/CapaCriterio.tsx:53-96`).
- Sin selección por categorías rige el camino anterior de patrones (`R/calc_muestra_aulas.R:1240-1290`); con selección activa la suite manda.
- "Facultades que participan" (`excluded_faculties`) filtra por la facultad del ESTUDIANTE, no del curso (`R/calc_muestra_aulas.R:1294`; ADR 0081 cláusula 4). Marcar una facultad la saca de la población; sus cursos-horario salen solo si se quedan sin elegibles (`exclude_reason = "faculty_excluida"`, `R/calc_muestra_aulas.R:1436-1440`).

### 2.2 Del alumno al curso-horario

Por cada `classroom_id` el constructor calcula (`R/calc_muestra_aulas.R:1386-1446`):

- `eligible_n`: estudiantes elegibles únicos; `enrolled_total`: matrícula administrativa.
- `faculty` del aula: la modal de los alumnos ELEGIBLES (`R/calc_muestra_aulas_facultades_excluidas.R:50-72`), para que una facultad excluida no rotule el aula.
- `size_group` G1 a G4 por `eligible_n` (cortes 20, 30, 40; `:1453-1461`).
- Gate base `included`: `eligible_n >= min_eligible_per_class` salvo que la suite traiga mínimo propio (`:1405-1411`).

Hay dos facultades por curso-horario, y no se colapsan (ADR 0081, `R/calc_muestra_aulas_criterios.R:1229-1236`):

| Nombre | De dónde sale | Para qué se usa |
|---|---|---|
| Facultad efectiva (del curso) | `faculty_curso` del catálogo; si no hay, la del aula | excepciones por facultad, mínimo por facultad, agrupación de la cascada y la matriz (`R/calc_muestra_aulas_criterios_cascada.R:391-406`) |
| Facultad del aula (de sus alumnos) | modal de elegibles | exención y ausencia de tramo en rangos de nivel (`R/calc_muestra_aulas_criterios.R:1508-1534`), alumnos por CH (`R/calc_muestra_alumnos_por_ch.R:51-83`), estrato de cuota |

### 2.3 Criterios de curso-horario

| id | Rótulo | Tipo | Sin dato | Por facultad |
|---|---|---|---|---|
| `minEligible` | Mínimo de alumnos elegibles | umbral sobre `eligible_n` | pasa | `byFaculty` sobre un general |
| `modality` | Modalidad | set | pasa | excepción `replace`, `add` o `exenta` |
| `condicion_curso` | Condición del curso | set con bucket "Sin condición" | es una categoría más | excepción |
| `course_level` | Nivel del curso | rango por facultad | pasa | `courseLevelRanges` |
| `session_type` | Tipo de sesión | set | pasa | excepción |
| `teacher_type` | Tipo de docente | jerárquico, basta un docente | en `include` NO pasa | excepción |
| `campus` | Sede | set | pasa | excepción |
| `enrolled_total` | Matriculados / población | umbral | pasa | no |
| `venue` | Aula asignada | presencia, bucket "Sin aula asignada" | es una categoría más | excepción |
| `c7` | Composición: prevalencia elegible | proporción `eligible_n / enrolled_total` | pasa | no |
| `c8_facultad` | Composición: facultad del curso | proporción | pasa | no |
| `c8` | Composición: nivel del curso | proporción | pasa | no |

Fuentes: registro `R/calc_muestra_aulas_criterios.R:52-90`; evaluadores `:1363-1450`; set efectivo por facultad (base + excepción; `exenta` devuelve set vacío y pasa) `:1363-1376`; docente sin señal `:1404-1412`; bucket vacío `:1377-1385`.

Reglas que gobiernan la lectura:

- **Ningún criterio es global** (ADR 0080 cláusula 3, ADR 0057 regla 1). El valor general es un defecto sobre el que cada facultad escribe.
- **Mínimo de elegibles**: el general es `minEligible.threshold`; si falta, el piso legado `min_eligible_per_class` (default 1, `R/calc_muestra_aulas.R:397-414`). Los mínimos por facultad sobreviven aunque no haya general (`R/calc_muestra_aulas_criterios.R:1555-1585`, regresión del 2026-08-25 que dejaba 333 aulas de Ingeniería bajo 20). Mide `eligible_n`, nunca la matrícula (`:103-118`).
- **Rangos de nivel**: una facultad sin tramo declarado no restringe; la exención se decide contra la facultad del aula; un curso catalogado en una facultad exenta no libra a un aula ajena (`R/calc_muestra_aulas_criterios.R:1491-1553`). El toggle "Aplica" al apagarse borra la clave.
- **Composición** (ADR 0081 y acuerdo de 2026-07-15): `faculty_match_share` es la proporción de elegibles únicos cuya facultad es la del curso; `level_match_share` la de elegibles en el nivel del curso, nunca el ciclo modal (`R/calc_muestra_aulas_criterios.R:740-866`). Facultad siempre antes que nivel. Defaults apagados con 0.80 (`:296-323`). En qa_final rige `require_faculty_prevalence = TRUE` con 0.70 (workspace `aulas_config`). Es la condición que vuelve legítimo atribuir el aula a la facultad de sus alumnos; ADR 0081 midió mediana 100 % y casi nada de masa entre 70 % y 80 %.
- **Facultad del curso entre las declaradas** (`faculty_curso`): el criterio de estudiante "Facultad" también recorta aulas cuya facultad efectiva no es estrato del estudio. Paso operativo, no criterio con tarjeta (`R/calc_muestra_aulas_criterios_facultad_curso.R:1-76`). Las excepciones por facultad no aplican aquí.
- **Exclusiones manuales** (`manualExcludedClassrooms`): apagan cursos-horario puntuales; "Apagar una lista" solo es la forma de pegar muchos (`R/calc_muestra_aulas_criterios.R:1716-1721`).
- **Particularidades** (`R/calc_muestra_aulas_particularidades.R:1-37`): el motor detecta multi-facultad, código Z de local externo, nombre de tesis y tipo de sesión sobreagrupado. No son reglas: el metodólogo decide "incluir", "excluir" o "revisado" con nota. Solo "excluir" cambia el marco (razón `particularidad_manual`, `:62-90`).
- **Orden de jerarquía docente** (`teacher_type_orden`): rotula el curso-horario con su docente de mayor rango; no incluye ni excluye a nadie (`R/calc_muestra_aulas_criterios.R:1016-1022`).

### 2.4 Cascada

- Orden metodológico único: `formation, condition, age, faculty, level, minEligible, modality, condicion_curso, course_level, session_type, teacher_type, campus, enrolled_total, c7, c8_facultad, c8` (`R/calc_muestra_aulas_criterios_cascada.R:31-37`). Comentario G30: "el orden del embudo es el de la superficie"; el mínimo abre porque es el que más recorta.
- Los pasos que el constructor corre sin tarjeta (por ejemplo `faculty_curso`) entran con `gate = FALSE` justo antes del primer criterio de aula (`:338-372`).
- El último paso siempre es "Exclusiones manuales (las que no descartó otro criterio)" (`:373-389`): cuenta solo lo que nadie más quitó, para que la matriz cierre en el total de elegibles (ADR 0058 patrón 2).
- Cada paso publica, por facultad efectiva, `before_ch`, `after_ch`, `excluded_ch` y, en criterios con categorías, el reparto por categoría de lo que llega (`:434-458`, G41).
- La cascada se reproduce desde los flags guardados y debe terminar exactamente en `included`; si no, se declara la divergencia en lugar de publicar (`:623-683`).
- Hay una cascada viva para el borrador (`calc_muestra_aulas_criterios_preview`, `:790`) que exige el contexto alumno por CH; al abrir un `.pulso` se rehidrata (`R/calc_muestra_aulas_criterios_rehidratar.R`).

### 2.5 Radiografía

`calc_muestra_aulas_criterios_radiografia` (`R/calc_muestra_aulas_criterio_radiografia.R:596`) publica, por criterio, facultad y categoría: cursos-horario, elegibles, cuantiles P10 a P90 y media de `eligible_n`, y el delta "si lo quitara" (`:339-389`, `:556-595`). Añade cuatro entradas de gate: "Mínimo de alumnos elegibles", "Composición: prevalencia elegible", "Composición: facultad del curso", "Composición: nivel del curso" (`:127-146`). Trabaja sobre el marco ejecutado, no sobre el borrador. En qa_final trae 16 criterios; "Aula asignada" está `invalido` (sin filas).

### 2.6 Salud de los criterios

`calc_muestra_aulas_salud_criterios` (`R/calc_muestra_aulas_salud_criterios.R:136-200`) se calcula al servir, no se guarda. Para cada criterio de aula declarado dice si su columna trae dato y si las categorías declaradas existen: `sin_senal`, `sin_coincidencia`, `sin_categorias`, `parcial`, `ok`, `desconocido`, con aviso redactado (`:93-130`) y desglose por facultad. Existe porque cuatro veces un criterio se declaró sobre una columna vacía y el marco salió igual (`:1-28`). Publica estados, no cuentas (por eso se descartó D21b).

### 2.7 Alumnos por CH y dimensionamiento

- Contrato `calc_muestra_alumnos_por_ch_v1` (`R/calc_muestra_alumnos_por_ch.R:85-127`): por facultad del aula, la distribución de `eligible_n` en los cursos-horario incluidos (P25, P50, media, suma de matrículas) y la misma sobre todos como contraste.
- Métodos: `media`, `mediana`, `p25`, `min_mediana_media` (`:17`). El default es P25 (decisión de 2026-08-21, `docs/qa/checklist-experiencia-usuario-nuevo-2026-08-21.md:30`). Cada facultad puede sobrescribir el global.
- La decisión se firma con el `frame_hash` y exige `confirmado_at`; sin confirmar falla con `sin_confirmacion`, con otro marco con `frame_stale` (`:392-450`). Re-sellar al reconstruir es legítimo porque la postura no depende del marco (`R/calc_muestra_alumnos_por_ch_resello.R`).
- Consecuencia: cursos-horario requeridos por facultad = `ceiling(cuota / (estadístico × τ))` (`R/calc_muestra_distribucion.R:51-62`; ADR 0079). El margen compara los que hay en el marco con los que se requieren (`R/calc_muestra_alumnos_por_ch.R:683-705`, `R/calc_muestra_aulas_margen_facultad.R`).

### 2.8 Qué es cada cifra

| Cifra | Unidad y base | Fuente |
|---|---|---|
| Población objetivo | estudiantes únicos que pasan los criterios de estudiante | `perfil$poblacion_n` |
| Matrículas elegibles | suma de `eligible_n` en cursos-horario incluidos; una persona cuenta una vez por cada curso | `alumnos_por_ch$filas[]$elegible$n_matriculas_elegibles` |
| Cursos-horario elegibles | `included = TRUE` tras todos los pasos | `aula_frame$included` |
| Llegan a este criterio | `before_ch` del paso, por facultad efectiva | cascada |
| Quedan fuera | `excluded_ch` del paso | cascada |
| Mediana por aula | P50 de `eligible_n` en incluidos | alumnos por CH |
| Valor elegido | estadístico de la decisión por facultad | decisión firmada |

## 3. Cifras reales de qa_final

### 3.1 Estudiantes (`perfil$embudo_alumno`)

| Paso | Quedan | Quita |
|---|---|---|
| Universo | 29,083 | |
| Facultad: 16 categorías | 25,880 | 3,203 |
| Condición de matrícula: Regular | 23,462 | 2,418 |
| Formación: Pregrado | 23,239 | 223 |
| Edad ≥ 18 años | 21,362 | 1,877 |
| Ciclo o nivel curricular: de 0 a 12 | 21,362 | 0 |

20,751 de esos 21,362 están en al menos un curso-horario incluido; las matrículas elegibles en incluidos suman 84,838 (4.1 por persona).

### 3.2 Cursos-horario, cascada guardada

| # | Paso | Llegan | Quita | Quedan | Estado |
|---|---|---|---|---|---|
| 1 a 5 | Criterios de estudiante | 5,263 | 0 | 5,263 | aplicados |
| 6 | Facultad del curso entre las 16 facultades declaradas | 5,263 | 835 | 4,428 | operativo |
| 7 | Selección manual de cursos-horario | 4,428 | 7 | 4,421 | operativo |
| 8 | Mínimo de alumnos elegibles (15, general) | 4,421 | 1,494 | 2,927 | aplicado |
| 9 a 13 | Modalidad, Condición del curso, Nivel del curso, Tipo de sesión, Tipo de docente | 2,927 | 0 | 2,927 | aplicados |
| 14, 15 | Matriculados / población; prevalencia elegible | 2,927 | 0 | 2,927 | inactivos |
| 16 | Composición: facultad del curso (70 %) | 2,927 | 366 | 2,561 | aplicado |
| 17, 18 | Nivel del curso (composición); Aula asignada | 2,561 | 0 | 2,561 | inactivos |
| 19 | Exclusiones manuales | 2,561 | 0 | 2,561 | operativo |

Razones de exclusión acumuladas en `aula_frame$exclude_reason` (un curso-horario puede tener varias): solo mínimo 1,353; mínimo y facultad del curso 734; solo composición 366; mínimo y composición 141; las tres 92; composición y facultad del curso 9; manual 7. La matriz no cuenta esto: cuenta lo que cada paso quita en su turno.

### 3.3 Matriz por facultad efectiva

| Facultad | Universo | Facultad del curso | Manual | Mínimo 15 | Misma facultad 70 % | Quedan | % |
|---|---|---|---|---|---|---|---|
| Nestor DE POSGRADO | 831 | −831 | | | | 0 | 0.0 |
| Karina E Karina | 798 | | −7 | −172 | −42 | 577 | 72.3 |
| Ricardo Ricardo Gabriela | 560 | | | −148 | −101 | 311 | 55.5 |
| Andres | 538 | | | −101 | −14 | 423 | 78.6 |
| Ricardo Ricardo Karina | 526 | | | −103 | −50 | 373 | 70.9 |
| Elena Diego | 453 | | | −407 | −2 | 44 | 9.7 |
| Milagros Y Milagros | 317 | | | −131 | −10 | 176 | 55.5 |
| Karina Y Elena DE LA Jimenez. | 199 | | | −44 | −7 | 148 | 74.4 |
| Karina Rosa | 194 | | | −40 | −10 | 144 | 74.2 |
| Ricardo Y Ricardo Ricardo | 167 | | | −40 | −12 | 115 | 68.9 |
| Nestor DE Ricardo Diana | 164 | | | −54 | −110 | 0 | 0.0 |
| Gabriela Y Karina Pablo | 140 | | | −125 | | 15 | 10.7 |
| Julia Y Julia | 123 | | | −27 | −3 | 93 | 75.6 |
| Nestor | 102 | | | −13 | −1 | 88 | 86.3 |
| Hugo | 65 | | | −43 | −1 | 21 | 32.3 |
| Karina, Karina Y Karina | 56 | | | −38 | −3 | 15 | 26.8 |
| Karina Manuel | 26 | | | −8 | | 18 | 69.2 |
| CONSORCIO DE UNIVERSIDADES | 4 | −4 | | | | 0 | 0.0 |
| Todas las facultades | 5,263 | −835 | −7 | −1,494 | −366 | 2,561 | 48.7 |

### 3.4 Alumnos por CH (facultad del aula, P25 confirmado para este marco)

| Facultad | CH elegibles | Matrículas elegibles | P25 | Mediana | Media | P25 de todos los CH |
|---|---|---|---|---|---|---|
| Karina E Karina | 577 | 18,028 | 23.0 | 30.0 | 31.2 | 14.0 |
| Andres | 423 | 15,784 | 33.5 | 41.0 | 37.3 | 20.0 |
| Ricardo Ricardo Karina | 373 | 14,645 | 27.0 | 36.0 | 39.3 | 18.0 |
| Ricardo Ricardo Gabriela | 311 | 13,551 | 34.0 | 47.0 | 43.6 | 13.0 |
| Milagros Y Milagros | 176 | 3,820 | 17.0 | 20.0 | 21.7 | 11.2 |
| Karina Y Elena DE LA Jimenez. | 148 | 3,279 | 20.0 | 23.0 | 22.2 | 15.0 |
| Karina Rosa | 144 | 4,219 | 20.8 | 28.5 | 29.3 | 14.8 |
| Ricardo Y Ricardo Ricardo | 115 | 3,651 | 24.5 | 33.0 | 31.7 | 18.5 |
| Julia Y Julia | 93 | 3,102 | 20.0 | 28.0 | 33.4 | 14.0 |
| Nestor | 88 | 2,340 | 23.8 | 25.0 | 26.6 | 21.0 |
| Elena Diego | 44 | 876 | 16.0 | 17.0 | 19.9 | 1.0 |
| Hugo | 21 | 487 | 17.0 | 23.0 | 23.2 | 5.0 |
| Karina Manuel | 18 | 501 | 22.2 | 29.5 | 27.8 | 15.5 |
| Gabriela Y Karina Pablo | 15 | 248 | 15.5 | 16.0 | 16.5 | 1.0 |
| Karina, Karina Y Karina | 15 | 307 | 17.5 | 19.0 | 20.5 | 5.0 |
| Total | 2,561 | 84,838 | 22.0 | 30.0 | 33.1 | 2.0 |

### 3.5 Lo que los datos enseñan

1. **El mínimo general decide por las facultades chicas.** Con 15 para todas, Elena Diego conserva 44 de 453 y Gabriela Y Karina Pablo 15 de 140; su P25 de todos los CH es 1.0. Es el caso que ADR 0080 prohíbe resolver con un global. En qa_final `minEligible` es nulo: no hay un solo mínimo propio declarado.
2. **Las dos facultades no agrupan igual.** La matriz agrupa por facultad efectiva (Nestor DE Ricardo Diana con 164 cursos-horario, CONSORCIO con 4); Alumnos por CH por facultad del aula (Nestor DE Ricardo Diana con 2, CONSORCIO no aparece). Al final del embudo coinciden en las 15 facultades con cursos-horario porque el paso "misma facultad del curso ≥ 70 %" alinea ambas atribuciones; en el universo no. Nestor DE Ricardo Diana es una unidad que dicta cursos a alumnos de otras facultades: el mínimo le quita 54 y la composición los 110 restantes.
3. **La composición casi no tiene zona gris.** Entre los cursos-horario con 15 o más elegibles, `faculty_match_share` cae así: 262 en 0 a 30 %, 113 entre 30 % y 70 %, 50 entre 70 % y 80 %, 2,517 sobre 80 %. Bajar de 80 % a 70 % recupera esos 50.
4. **Criterios declarados que no muerden.** Modalidad, Condición del curso, Tipo de docente y Tipo de sesión solo tienen excepción para la clave `ciencias_e_ingenieria`, que no existe entre las facultades de este proyecto anonimizado. Figuran "aplicados" y quitan 0. Es lo que Salud de los criterios debe delatar.
5. **La cascada guardada es anterior al arreglo `01c1e8a08`.** Lleva `manual_excluded` dos veces (pasos 7 y 19). El normalizador del frontend rechaza ids repetidos (`frontend/src/api/calcMuestraCriteriosI18b.ts:574, 636-643`) y la pantalla pierde barras y matriz hasta reconstruir. Reconstruir el marco con el motor actual lo resuelve.
6. **Hay una clave de sesión vieja.** `calc_muestra_aulas_config` de la sesión dice composición apagada al 80 %; el frame y el workspace dicen encendida al 70 %. Rige el workspace. Cualquier herramienta que lea esa clave lee mal.

## 4. Frontend

### 4.1 Pestañas del Marco (`CAT:121-128`)

1. Criterios del estudiante (`U/criterios/CriteriosMarcoTab.tsx`, montado con `scope="alumno"` en `U/UniversidadDesk.tsx:855-870`).
2. Alumnos por CH (`U/marco/AlumnosPorChMarcoTab.tsx`).
3. Cursos-horario: criterios + radiografía (`U/marco/CursosHorarioMarcoTab.tsx`).
4. Población. 5. Cursos-horario (`U/marco/MarcoAulasTab.tsx`). 6. Cobertura.

### 4.2 Pestaña 3, en orden de lectura

| # | Bloque | Cita | Cifra principal | Decisión |
|---|---|---|---|---|
| 1 | Aplicar los criterios (barra fija) | `CursosHorarioMarcoTab.tsx:965-1062` | estado del marco en una frase (`:919-960`) | confirmar o descartar todo, preset HST 2025, recuperar recuento de estudiantes, calcular población y cursos-horario elegibles |
| 2 | Facultades que participan | `:1082-1086` | "N facultades excluidas" | switch por facultad; guarda al instante |
| 3 | Salud de los criterios | `:1087` | estado por criterio | ninguna |
| 4 | Apagar una lista | `:1088-1092` | apagados, ya apagados, sin correspondencia | pegar códigos; queda pendiente de confirmar |
| 5 | Por facultad, información y decisión | `:1124-1305` | selector "Facultad", ordenado por matrículas elegibles | ver 4.3 |
| 6 | Resultado en todas las facultades: Panorama por facultad | `:1287-1295` | "elegibles de total" y mediana por facultad; marca quién hereda | abrir una facultad |
| 7 | De dónde salen los cursos-horario elegibles | `:1296-1302` | matriz de cascada | ninguna |

### 4.3 `FacultadDecisionBloque`, una facultad

Orden real (`U/marco/FacultadDecisionBloque.tsx`):

1. Cabecera: matrículas elegibles, "N de M CH elegibles, mediana X por aula", "Sin ajustes propios" o "N criterios propios" (`:785-801`).
2. Información de la facultad: insignias multi-facultad, local externo, % sin condición; barra de condición (`:830-843`, `FacultadRadiografiaCard modo="resumen"`).
3. Decisión para esta facultad (`:845-870`), donde cada criterio va precedido por la barra "N de M cursos-horario llegan a este criterio" (`:252-269`):
   - Mínimo de alumnos elegibles: deslizador "Mínimo propio de la facultad", "Quitar el mínimo propio", sugerencia por asistencia "Usar sugerido" (`:427-596`).
   - Modalidad, Condición del curso, Nivel del curso (switch "Limitar a un tramo" y rango, `:299-424`), Tipo de docente, otros, Tipo de sesión: switch por categoría con su boxplot, CH, llegan, elegibles, presentes y "Quitarla deja fuera N CH y M estudiantes" (`:96-235`, `U/criterios/CategoriaEvidencia.tsx:354-437`).
   - Composición del curso-horario y Orden de jerarquía (`slotCierre`, `:991`; `U/marco/CursosHorarioBaseGlobal.tsx`). Son reglas comunes a todas las facultades.
   - Cursos-horario del marco: lista con switch, buscador, "Reactivar N", tope de 40 (`U/marco/AulasFinalesCard.tsx`).
   - Cierre: "Con todos los criterios quedan N de M cursos-horario P%" (`:287-296`).

Cada tarjeta lleva su confirmador: "N cambios sin confirmar", "K criterios quedan en espera" (los posteriores en el orden del motor), "Confirmar", "Descartar" solo esa rama (`U/criterios/ConfirmadorCriterio.tsx:41-75`, `U/criterios/borradorCriterios.ts:13-86`).

### 4.4 Tres lecturas de la cascada

| Pieza | Fuente | Se mueve con el borrador |
|---|---|---|
| Barras "llegan", recorte de la composición, cierre, cifra del titular, lista final | cascada viva (preview si hay pendientes, si no la ejecutada; `CursosHorarioMarcoTab.tsx:534, 567-577`) | sí, con 220 ms de espera |
| Radiografía (boxplots, CH por categoría) | marco ejecutado (`criterios_radiografia` v2 con el mismo `frame_hash`, `:143-150`) | no; solo la tarjeta de una fila toma cifras vivas (`U/marco/CriterioFacultadRadiografia.tsx:125-140`) |
| Matriz de cascada | `i18b.cascade`, la ejecutada (`:1301`) | no; cambia al reconstruir |

Si el contexto alumno por CH no existe (proyecto recién abierto), el preview responde 409, la parte de curso-horario sigue viva y la de estudiantes no: de ahí "Recuperar el recuento de estudiantes" (`:583-614`).

### 4.5 Persistencia

Confirmar y luego recalcular: criterios por variable, mínimo, rangos, exclusiones manuales, composición. Al instante, sin confirmar: facultades que participan, orden de jerarquía, particularidades (`MarcoAulasTab.tsx:228-232`). La decisión de Alumnos por CH se confirma aparte y se firma con el marco.

### 4.6 Desajustes del frontend con el motor

1. **Orden.** La UI pone Tipo de docente antes que Tipo de sesión (`FacultadDecisionBloque.tsx:84-93`); el motor aplica Tipo de sesión antes (`R/calc_muestra_aulas_criterios_cascada.R:31-37`). La UI no muestra el paso "Facultad del curso entre las declaradas", que en la cascada va antes del mínimo. El respaldo `U/marco/ordenEmbudo.ts:15-25` tiene un tercer orden. G30 exige que el orden sea uno.
2. **Matriz atrasada.** Las barras dicen lo del borrador y la matriz lo del último marco, en el mismo bloque, sin aviso.
3. **"Matriculados / población"** corre en el motor y aparece en la matriz, pero no tiene tarjeta si su columna no está mapeada (`CursosHorarioMarcoTab.tsx:733-752`).
4. **Código montado a medias.** `MatrizEmbudoCriterios` (matriz de impacto marginal) se importa y no se pinta; `editarUmbral` y `editarTasa` no tienen control: el mínimo general y la tasa de asistencia no se editan en esta pestaña; `CriterioCard` recibe `radiografia` y no la pinta (`U/criterios/CriterioCard.tsx:176`).
5. **El mismo criterio con tres nombres**: "Mínimo de alumnos elegibles", "Elegibles por curso-horario" (`U/marco/criteriosRadiografiaModel.ts:85`) y el legado "criterio 7".

## 5. Cómo trabaja el usuario

| Paso | Decide | Mira para decidir | Consecuencia | Queda auditado |
|---|---|---|---|---|
| 1 | Quién es elegible: formación, condición, edad, facultades, ciclo, y en qué capa | "Cuánto recorta cada criterio" sobre filas de matrícula; recorte paso a paso | N (21,362) y `eligible_n` de cada aula | `perfil$embudo_alumno`, `criterios_alumno_report` |
| 2 | Qué facultades participan | lista de facultades | sale su población; sus aulas salen si quedan vacías | `excluded_faculties`, razón `faculty_excluida` |
| 3 | Mínimo de elegibles por facultad | boxplot de `eligible_n`, "quedan fuera", sugerencia por asistencia | el recorte más grande (1,494 de 4,421) | `minEligible.byFaculty`, paso de cascada |
| 4 | Categorías por facultad: modalidad, condición, nivel, tipo de sesión, tipo de docente, sede, aula | boxplot por categoría, "llegan", "Quitarla deja fuera N CH y M estudiantes" | recorte por facultad | `byVariable[].exceptions`, `courseLevelRanges`, radiografía |
| 5 | Composición: misma facultad ≥ X %, mismo nivel ≥ Y % | recorte del paso, coste del corte, cuántos pasan sin señal | 366 en qa_final; hace legítima la atribución | `filters`, `criterio8`, `opcionales` |
| 6 | Cursos-horario puntuales: lista pegada, switch por fila, particularidades | lista del marco, casos detectados | ajuste fino | `manualExcludedClassrooms`, `particularidades_decisiones` con nota |
| 7 | Confirmar y reconstruir el marco | estado del marco, matriz | nuevo `frame_hash`; invalida la decisión de Alumnos por CH | cascada, radiografía, salud |
| 8 | Estadístico por facultad (P25 por defecto) | tira P25, mediana, media por facultad | CH requeridos = cuota ÷ (estadístico × τ) | decisión firmada con `frame_hash` y `confirmado_at` |

## 6. Contraste con la maqueta (sección `marco-ch-radiografia`)

Lo que vale y se conserva:

- Los bloques en el mismo orden que la pestaña real: aplicar, tres paneles, por facultad, panorama, matriz.
- Selector de facultad ordenado por matrículas elegibles; lista final con switch y buscador; "Apagar una lista" que nombra los códigos sin correspondencia.
- La leyenda de la matriz (menos N, punto, guion largo y fila en edición) y la frase que ata el mínimo a su consecuencia ("con 12 quedan 196 cursos-horario").
- Boxplot por categoría con escala común.

Lo que omite, simplifica mal o desordena:

| # | Maqueta | Realidad | Por qué importa |
|---|---|---|---|
| 1 | Dos columnas: "Información de la facultad" con botones de restringir/quitar y "Decisión" aparte | cada criterio es una tarjeta donde la radiografía y el control son lo mismo (ADR 0057 regla 4); D20 ya la descartó | separa lo que se mira de lo que se decide |
| 2 | Controles apilados sin la barra "N de M llegan a este criterio" | cada criterio lleva antes lo que le llega en el orden del motor | sin eso no hay embudo: es un formulario |
| 3 | Sin cierre por facultad | "Con todos los criterios quedan N de M" | el resultado de la facultad no aparece |
| 4 | Composición y jerarquía dentro de "Decisión para esta facultad" | son reglas comunes; la jerarquía ni filtra | presenta como propio de la facultad algo que cambia todas |
| 5 | Composición "al menos 70 %", "mismo nivel 60 %" y "prevalencia ≥ 50 %" como tres casillas iguales | dos pasos en orden (facultad antes que nivel) y una regla aparte que mide otra cosa; cada paso con su recorte, su coste y los que pasan sin señal | pierde por qué existe (ADR 0081) |
| 6 | Matriz con columnas "Tamaño ≥ 10, Tipo de sesión, Nivel, Lista apagada" | columnas = pasos del motor en su orden: criterios de estudiante, facultad del curso, mínimo, criterios de aula, composición, exclusiones manuales; agrupadas por tipo; última fila suma | la maqueta inventa pasos y omite los que más recortan (835 y 366 en qa_final) |
| 7 | Salud con tres cifras (activos, sin efecto, quita más de 30 %) | estados por criterio con aviso y facultades sin dato; D21b descartó esas cifras | el motor no publica esas cuentas |
| 8 | Cifras inventadas: universo 2,960, elegibles 1,352, árbol 5,263 → 4,873 → … | 5,263 → 4,428 → 2,934 → 2,927 → 2,561 | las cifras no cuadran entre sí ni con el motor |
| 9 | Sin confirmador por criterio ni "en espera" | cada tarjeta confirma su rama y dice cuántos criterios esperan detrás | el usuario no sabe qué parte del embudo es creíble |
| 10 | Un estado único del marco | doce estados redactados (`CursosHorarioMarcoTab.tsx:919-960`): borrador vivo, sin contexto de estudiantes, radiografía de otro marco, al día | la diferencia entre "lo que decidí" y "lo que corrió" desaparece |
| 11 | Sin "Facultad del curso entre las declaradas" ni explicación de las dos facultades | paso operativo con el mayor recorte inicial | se pierde la causa del primer recorte |
| 12 | Categorías sin cursos, docente que cuenta en varios tipos, criterio sin dato, sugerencia por asistencia | todo eso está en las tarjetas | son las notas que evitan leer mal la cifra |
| 13 | Pie "Motor R, marco 7f3a9c, grano curso-horario, unidad matrícula" | ADR 0057 prohíbe hash, grano y unidad en pantalla | jerga del motor |
| 14 | Indicador de cuatro pasos con Alumnos por CH antes de Cursos-horario | el estadístico se calcula sobre el marco que dejan los criterios de curso-horario | ver pregunta 1 |

## 7. Propuesta de orden

El orden sigue el razonamiento: primero de qué universo se parte, luego cada recorte en el orden en que corre, al final el resultado y lo que queda por decidir. La cifra principal de cada paso es la que el usuario necesita para decidir ese paso.

1. **Estado del marco** (barra fija). Cifra: "2,561 de 5,263 cursos-horario elegibles" del último marco, y una frase: al día, borrador sin aplicar o marco desactualizado. Acciones: confirmar, descartar, calcular. Preset HST 2025 como acción secundaria.
2. **Punto de partida.** Cifra: universo de cursos-horario y población objetivo que viene de Criterios del estudiante (5,263; 21,362). Detalle: cuántos cursos-horario dejan vacíos los criterios de estudiante y el paso "Facultad del curso entre las 16 declaradas" (−835), con su causa. Facultades que participan va aquí, porque es una decisión sobre el universo.
3. **Revisión de criterios** (Salud). Antes de decidir por facultad: qué criterio no puede evaluarse y dónde. Se muestra solo si hay algo que decir; si todo es evaluable, una línea.
4. **Por facultad, en el orden del motor.** Un bloque por facultad seleccionada, cada criterio como tarjeta única con: lo que llega (cifra principal), el control, la evidencia por categoría y lo que quita. Orden: mínimo de elegibles, modalidad, condición del curso, nivel del curso, tipo de sesión, tipo de docente, sede, aula asignada. Cierra con "quedan N de M" y la lista de cursos-horario de la facultad.
5. **Reglas comunes a todas las facultades.** Composición (facultad, luego nivel; la prevalencia de elegibles aparte) con su recorte total y por facultad, y orden de jerarquía docente, rotulado como etiqueta que no filtra. Fuera del bloque por facultad, porque cambian a todas.
6. **Ajuste fino por curso-horario.** Apagar una lista, particularidades (multi-facultad, local externo, tesis) con decisión y nota, exclusiones manuales. Cifra: cuántos salen por decisión manual.
7. **Resultado en todas las facultades.** Panorama (elegibles de total, mediana, quién decide propio) y matriz de cascada con columnas en el orden del motor y última fila sumada. Si la matriz es del último marco y hay borrador, lo dice.
8. **Siguiente decisión.** Enlace a Alumnos por CH con el P25 por facultad del marco vigente y si la decisión está firmada para este marco.

Va como detalle plegable o secundario (pero visible al abrir, ADR 0057 patrón 55): cuantiles completos, comparación con 2025, reparto por categoría cuando no particiona, la tabla de niveles cuando no hay evidencia, la matriz de impacto marginal (`MatrizEmbudoCriterios`) si se decide montarla.

## 8. Lo que no puede desaparecer

1. Un solo orden del embudo, el del motor, en la tarjeta, en la barra "llegan", en el "en espera" y en la matriz.
2. "N de M cursos-horario llegan a este criterio" antes de cada criterio, por facultad.
3. Radiografía y control en la misma tarjeta, con boxplot de escala común por categoría y "Quitarla deja fuera N CH y M estudiantes".
4. Mínimo de elegibles por facultad con valor general como defecto, estado "Propio" o "Por defecto" y la sugerencia por asistencia que no se aplica sola.
5. Excepciones por facultad (`replace`, `add`, `exenta`) y "Quitar la restricción de esta facultad".
6. Rango de nivel por facultad con su switch y la regla de que sin tramo no restringe.
7. Composición en dos pasos ordenados, umbral visible, recorte, coste del corte y cuántos pasan sin señal; la prevalencia de elegibles como regla aparte.
8. El paso "Facultad del curso entre las facultades declaradas" y la distinción entre facultad del curso y facultad de los alumnos.
9. Exclusiones manuales como cierre operativo que solo cuenta lo que nadie más quitó; "Apagar una lista" con los códigos sin correspondencia.
10. Particularidades con incluir, excluir, revisado y nota; solo excluir cambia el marco.
11. Facultades que participan, diciendo que filtra por la facultad del alumno.
12. Orden de jerarquía docente, diciendo que no incluye ni excluye.
13. Salud de los criterios con sus estados y facultades sin dato.
14. Confirmación por criterio, descarte de una sola rama y conteo de criterios en espera.
15. La diferencia entre borrador vivo y marco ejecutado, y el aviso cuando falta el contexto de estudiantes.
16. Cierre por facultad y matriz que termina en el total de elegibles, con el punto (corrió y no quitó) distinto del guion largo (no aplica).
17. Panorama con quién decide propio y quién hereda.
18. Lista final de cursos-horario con switch, búsqueda y aviso de los que el borrador ya descarta.
19. Categorías sin cursos nombradas en una línea, y la nota de que un curso-horario con varios docentes cuenta en varios tipos.
20. El vínculo con Alumnos por CH: el estadístico se firma con el marco y reconstruir pide confirmarlo de nuevo.

## 9. Preguntas para Gonzalo

1. **Lugar de Alumnos por CH.** Hoy va antes de los criterios de curso-horario (`CAT:121-128`, `docs/qa/goal-loop-calc-muestra-v2-2026-08-01.md:247`), pero se calcula sobre el marco que esos criterios dejan. Opción A: dejarla donde está (se mira la distribución antes de recortar). Opción B: moverla después; el recorrido queda en el orden en que se calcula.
2. **Facultad de agrupación en la pestaña.** La matriz usa la facultad del curso y Alumnos por CH la de los alumnos; en el universo difieren (164 frente a 2 cursos-horario en una facultad de qa_final). Opción A: la pestaña declara cuál usa cada bloque. Opción B: todo el embudo se presenta por facultad del curso y la de los alumnos solo en Alumnos por CH.
3. **Persistencia.** Facultades que participan, jerarquía y particularidades se guardan al instante; el resto pide confirmar. Opción A: igualar todo a confirmar. Opción B: mantenerlo y rotularlo.

## Decisiones de Gonzalo (2026-11-15)

| Decisión | Elegido |
|---|---|
| Dónde va Alumnos por CH | Después de los criterios de curso-horario: el recorrido queda en el orden en que se calcula |
| Qué facultad usa cada bloque | La del curso en todo el embudo; la de los alumnos solo en Alumnos por CH |
| Persistencia de las decisiones del marco | Todo pide confirmar: facultades que participan, jerarquía docente y particularidades quedan en borrador hasta confirmar, como los criterios |
