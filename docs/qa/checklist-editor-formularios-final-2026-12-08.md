# Checklist: editor de formularios, versión final (2026-12-08)

Origen: los 28 hallazgos de la guía de ejemplos (0.11.3) y el recorrido visual de cada pestaña.
Los hallazgos 12 a 14 y 19 a 23 (Impreso) se trabajan en una rama aparte.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 1 | Bloque "como máximo N vueltas cumplen que" no ofrece la pregunta de la repetición (parentesco) | pestanas/piezas | pendiente |
| 2 | `count(../../miembros[parentesco = '1']) <= 1` escrita a mano queda "Sin traducir" | reglas/ y piezas/modelo/lector.ts | pendiente |
| 3 | Filtro "Por opción": todas en "Siempre", sin control por opción, crea columnas filter_* | choiceFilters/porOpcion.ts, MatrizPorOpcion.tsx | pendiente |
| 4 | "Probar valores" deja vacías las otras preguntas | restricciones, panel de prueba | pendiente |
| 5 | Bloques de repetición en Cálculos quedan "Sin traducir" | piezas/modelo/lector.ts | pendiente |
| 6 | Probar con respuestas pone 3 en start/end y llama repetición a max() | armadorCalculo | pendiente |
| 7 | Filtro "Por inicio del código" sin vista previa | choiceFilters | pendiente |
| 8 | "+ Agregar condición" propone start | logic / armador de condiciones | pendiente |
| 9 | Condición de una nota lleva al Mapa de lógica | constructor, ficha | pendiente |
| 10 | "Pregunta de la que depende" lista preguntas de otra lista | choiceFilters | pendiente |
| 11 | "Comparación numérica": columna "minimo" inventada y cálculos de texto | choiceFilters | pendiente |
| 12–14, 19–23 | Impreso | rama aparte | en otro frente |
| 15 | Ranking en Probar sin orden | shell/FormSimulator | pendiente |
| 16 | Armador de condiciones escribe códigos sin comillas | logic/conditionAdapter.ts | pendiente |
| 17 | "mayor o igual" frente a "es al menos" | texto de la app | pendiente |
| 18 | `${nombre_m}` crudo en desplegables de bloques | piezas/ui | pendiente |
| 24 | Escala en Probar corta "Ni satisfecho ni insatisfecho" | simulador | pendiente |
| 25 | 0 gris en números vacíos de Probar | simulador | pendiente |
| 26 | Notas sin "Probar esta pregunta" | constructor | pendiente |
| 27 | Equivalencias de a una | armadorCalculo | pendiente |
| 28 | "Nuevo cálculo" crea calculo_N al final | PestanaCalculos | pendiente |
