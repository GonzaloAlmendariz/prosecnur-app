# QA visual final de aulas: segunda tanda de correcciones

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-15
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 2026-11-15. Sale del QA visual hecho después de commitear las correcciones de
`docs/qa/checklist-qa-aulas-o3b-2026-11-15.md`, con una copia de hsvg2026 reconstruida con el motor nuevo, calculada y
con titulares seleccionados (197 titulares, semilla 20260619). Capturas en el scratchpad de la sesión
(`capturas/qa-final/`).

Conforme en ese QA: Población en cifras (29,083, 25,880, 23,462, 23,239, 21,362, 21,362, 21,362), Cobertura (73.5 %,
21,362 / 29,083), Salud de los criterios en redacción, cabecera de pestaña e indicador de pasos dentro del panel (304 px
útiles a 1024x600, antes 174), Diseño vigente, Consistencia, Explorador a 1024, Estudio, Histórico (Total 3,522 / 3,136)
y la tarjeta "De dónde sale la tasa" en la fuente. Selección ya deja generar la selección.

| # | Hallazgo | Severidad | Dónde vive | Línea | Estado |
|---|---|---|---|---|---|
| 1 | Criterios del estudiante: recién reconstruido el marco dice "No se pudo leer el recorte paso a paso de este marco", mientras Población lee el mismo recorte; además "dejó fuera a 11,281 (8.3%)" son filas de matrícula sin decirlo, frente a −223 estudiantes del embudo | Alta (C5) | `universidad/criterios/**` | C | Hecho (ver commits de Criterios) |
| 2 | Variables: tres bases sin rótulo en la misma pantalla (Facultad y Sexo cuentan población objetivo, Formación cuenta el universo y suma 29,086, más que los 29,083 estudiantes, Condición cuenta filas); Edad con mínimo −1 sin aviso | Alta (C5) | `universidad/definicion/` (Variables, `variablesPerfil.ts`) | D | Hecho (e27c42367): una base declarada por tarjeta; 29,086 = 3 estudiantes con dos formaciones |
| 3 | Cursos-horario: "×85.4, cursos-horario válidos / 30 titulares" con 197 titulares; "Con 15 o más alumnos elegibles: 2,934" frente a 4,343 − 1,400 = 2,943 de los grupos; "CURSO-HORARIO ÚNICOS"; Capacidad estirada; "Sexo por curso-horario" con scroll propio a 1024 (la maqueta usa "Ver todos") | Media (C5, C2, C4) | `universidad/marco/` (Cursos-horario) | C | Hecho (f86923e68): 197 titulares; 2,934 y 2,943 son conjuntos distintos y se rotulan |
| 4 | Población: las cajas del embudo cortan el rótulo y esconden el valor ("Condición de matrícula:…", "Ciclo o nivel curricular: de 0 …"); "1,284 28 %, personas" en Carreras por facultad | Media (C4) | `universidad/marco/` (Población) | C | Hecho (f86923e68) |
| 5 | Cálculo > Propuestas: "55.9% mujeres, la proporción real de la población" cuando la población objetivo tiene 50.7 % de hombres | Media (C5) | `universidad/calculo/` | C | Hecho (415db4758): 55.9 % de mujeres en cuotas, 49.3 % en la población objetivo |
| 6 | "De dónde sale la tasa": "Rendimiento que usa el cálculo: La del estudio…" (género), "de el histórico", "15 lo usan dos veces", "Se aplica a los 5,263 cursos-horario" con 2,561 elegibles, "148 aula" recortado, etiquetas del P25 cruzadas | Media (C5, C4) | `universidad/calculo/FuenteEfectividadCard.tsx` y vecinos | C | Hecho (415db4758) |
| 7 | Selección: "sortear/sorteo" (el término es selección aleatoria), "score del objetivo", "2025/CH 393" en celdas, "147%"; el mapa de selección con scroll propio a 1024 | Media (redacción, C4) | `universidad/aulas/` o el componente de Selección | C | Hecho (15ac0798a y siguiente) |
| 8 | Consistencia dice "antes de continuar a Diseño" (ya no es una sección); "Nivel del curso" asignado a una columna de códigos | Baja | `universidad/marco/MarcoConsistenciaTab.tsx`, Variables | D | Hecho (77fc6b50a); el mapeo guardado "Nivel del curso" = "Curso" queda para el motor |
| 9 | Fuentes: "Del archivo al marco" son chips sin flechas; insignias "LISTO" en versalitas | Baja | `universidad/definicion/` (Fuentes) | D | Hecho (e27c42367) |
| 10 | Estudio: hueco de unos 280 px bajo la tarjeta izquierda | Baja (C2) | `universidad/definicion/` (Estudio) | D | Hecho (e27c42367) |
| 11 | Histórico: TIPO, CICLO y "ELEG. HOY M/H" vacías en todas las filas del ranking (posible vacío del fixture sintético) | Baja | `universidad/definicion/RankingDesempenoCard.tsx` | D | Hecho (e27c42367): vacío del fixture, columnas sin dato ocultas con su causa |
| 12 | Porcentajes sin espacio en todo el módulo ("53%", "48.7%", "≥ 70%"): la regla es "52.6 %"; nace en `fmtPct` de `sharedCore.ts` y en textos del motor | Baja, transversal | `calcMuestra/sharedCore.ts`, motor | Tanda aparte | Hecho (02f165ffb, 89ed11f1a) |
| 13 | Versalitas en las tarjetas de cifra de casi todas las pestañas (Elegibilidad, Dominio mayor, encabezados de tablas) | Baja, transversal | CSS de `universidad/**` | Tanda aparte | Hecho (89ed11f1a; kit en f625a2918) |
| 14 | Progreso del marco: "Construyendo el marco — Leyendo…" con raya y estimación que se queda corta; nombre de pestaña "Cursos-horario: criterios + radiografía"; a 1024 desaparece la celda "Etapa" | Baja | `universidad/ui/`, `universidadTabs.ts` | Tanda aparte | Hecho (89ed11f1a) |
| 15 | Diferencias con la maqueta de aulas que quedan para la matriz de fidelidad: Población con un panel "Elegibles por facultad" y control "Ver por"; barras con conteo y %; "Particularidades del marco" con Incluir/Excluir en Cursos-horario; selector "Con datos / Estados (n)" | Fidelidad | Oleada 4 | Matriz | Pendiente |
