# Oleada 3b: diez pestañas de aulas

Tipo: Plan de implementación
Estado: Vigente
Fecha: 2026-11-14
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 2026-11-14. Parte del plan `docs/qa/plan-implementacion-maquetas-calc-muestra-2026-11-13.md` (ítems 5.5 a 5.15,
decisión D4). Maqueta de aulas: `https://claude.ai/artifact/WDmzFwBYtNq6r4N745HkAf`.

## Decisiones (tomadas el 2026-11-14 en modo sin consultas, con criterio conservador)

| Id | Decisión | Qué se hace |
|---|---|---|
| D17 | Indicador de pasos | En todas las pestañas que pertenecen a un paso; Explorador e Histórico sin indicador |
| D18 | Embudo de barras de Estudio | No se dibuja: mezcla filas, estudiantes, encuestas y cursos-horario en una escala |
| D19 | Flujo de Población | Se mantienen las 5 cajas del motor; la maqueta pone 3 (diferencia declarada) |
| D20 | Radiografía en dos columnas, Información y Decisión | Descartada: reescribe `FacultadDecisionBloque` y choca con ADR 0057 y 0058 |
| D21 | Consistencia: filas con llave repetida y hallazgos de llaves por fila | Descartada ahora: el motor no lo publica; si se quiere, va en una oleada de motor aparte |
| D21b | Las tres cifras de "Salud de los criterios" | Descartadas: el motor publica estados, no esas cuentas |
| D22 | Ejemplo trabajado y respaldo metodológico al pie de Estudio | Se mantienen |

## Indicador de pasos (5.5)

Los pasos de aulas agrupan pestañas: Datos = Estudio, Fuentes, Consistencia, Variables (Explorador e Histórico no son
pasos); Marco = Estudiantes, Alumnos por CH, Cursos-horario, Lecturas (Población, Cursos-horario y Cobertura); Cálculo =
una pestaña por paso. Se reutiliza el componente de Muestra general y Barridos por grupo, que sale de
`general/PestanasMesa.tsx` a `general/PasosDeSeccion.tsx` con su CSS en `general/pasosDeSeccion.css`; el mapa de pasos de
aulas vive en `universidad/ui/pasosAulas.ts`, con el estado de cada pestaña que ya calcula `universitySidebarTabs`.
Hallazgo anotado: Diseño y Distribución figuran siempre como listas en el rail (`universidadTabs.ts:332,337`) y el
indicador hereda esa regla; no se cambia en esta oleada.

## Alcance por pestaña

| # | Pestaña | Alcance | Datos |
|---|---|---|---|
| 5.6 | Estudio | Insumo inicial como panel permanente; identidad en tabla con Etapa segmentada (Propuesta, Campo); flujo horizontal de 5 cajas; tabla "Recorrido del estudio"; sin `MuestraFlowDiagram` ni embudo de barras | Ya publicados |
| 5.7 | Fuentes | Escenario de datos y bases declaradas en filas con chips y acción; fuente opcional y solicitud de la base en una fila; "Del archivo al marco" | Ya publicados |
| 5.8 | Consistencia | Medidor de coincidencia con embudo de tres filas; panel de llaves con tres cifras y hallazgos de `relation_audit.issues`; inventario por columna con `explorar-base` | Ya publicados, salvo D21 |
| 5.9 | Variables | Grilla de cuatro columnas en 1440; Filtros de corte en panel propio después | Ya publicados |
| 5.10 | Explorador | Tarjeta de la variable a la izquierda y "Columnas de la base" como tabla a la derecha | Ya publicados |
| 5.11 | Criterios del estudiante | Acciones en la cabecera del panel; grilla con más columnas sin plegados (ADR 0057); mordidas debajo | Ya publicados |
| 5.12 | Cursos-horario: criterios y radiografía | "Aplicar los criterios" como panel; fila de tres paneles; sección por facultad como panel | Ya publicados, salvo D20 y D21b |
| 5.13 | Población | Cifras debajo del flujo, orden de la maqueta, 5 cajas (D19) | Ya publicados |
| 5.14 | Cursos-horario | Fila de tres paneles (tamaño, capacidad, grupos de tamaño); particularidades al final | Ya publicados |
| 5.15 | Cobertura | Tono por tarjeta con tokens; sin cifras dentro de la barra | Ya publicados |

## Reparto

- Línea A (Datos): Variables, Explorador, Consistencia, Estudio, Fuentes. Dueña de `universidad/definicion/**` y de
  `marco/MarcoConsistenciaTab.tsx`, `marco/InventarioUnicosPanel.tsx`, `marco/inventarioUnicosModel.ts` y `marco/marco.css`
  (solo para borrar reglas que queden huérfanas).
- Línea B (indicador y Marco): indicador de pasos, Cobertura, Cursos-horario, Población, Criterios del estudiante,
  Radiografía. Dueña de `general/PestanasMesa.tsx`, `general/mesaFranja.css`, los archivos nuevos del indicador,
  `universidad/UniversidadDesk.tsx` (solo pasar los pasos), `universidad/ui/UniversityTabHeader.tsx`,
  `universidad/criterios/**` listados, `marco/**` de esas pestañas y `motor/pestanas/TabCobertura.tsx` y `cobertura.css`.
- Nadie toca `CalcMuestraPage.tsx`, `marco/FacultadDecisionBloque.tsx`, `universidad/universidadTabs.ts`, `frontend/src/api/**`
  ni `api/**`. El contrato `universidad/__tests__/cssHuerfano.contract.test.ts` exige borrar las reglas que cada cambio
  deje sin uso.

## Proyecto de prueba

`hsvg2026` no trae radiografía, cálculo ni selección. Antes de las pestañas que los necesitan (Consistencia, Estudio,
Criterios, Radiografía, Cursos-horario) se prepara una copia calculada en el scratchpad: construir el marco, confirmar
alumnos por CH, calcular la muestra, seleccionar titulares y guardar.
