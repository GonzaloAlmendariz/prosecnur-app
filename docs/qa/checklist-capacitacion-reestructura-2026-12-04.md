# Checklist: reestructura de la capacitación del Editor de formularios (2026-12-04)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-04
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido de Gonzalo para la sesión 1 (viernes 4 de diciembre, 2:30 pm): ordenar la presentación por pestañas, que acompañe el armado de la encuesta del PDF desde el inicio y que cierre con la encuesta terminada en Probar formulario. La presentación vive en `docs/capacitacion/manual-pulso/sesion-1-formularios/` (sin versionar): `plantilla.html`, `construir.py`, `armador_motor.js` y `practica/armar_ejercicios.R`.

Decisión de Gonzalo (2026-12-04, 09:15): la encuesta crece durante la sesión y la actividad final desde cero se retira.

| # | Indicación de Gonzalo | Dónde vive | Estado |
|---|---|---|---|
| 1 | Cada pestaña es su propio capítulo, fase o etapa; el Editor XLSForm quizás no | `plantilla.html`: portadilla por capítulo y ceja por pestaña | hecho: 11 capítulos con portadilla (número, qué se ve, qué gana la encuesta y la ruta de capítulos), versión 39. El Editor XLSForm queda como última lámina del Constructor |
| 2 | Constructor: cómo agregar y quitar preguntas, campos de auditoría, y los tipos explicados por familias, para qué sirve cada uno | `plantilla.html`, capítulo Constructor | hecho en la presentación: lámina "Para qué sirve cada familia" (familias de `kit/tiposPregunta.ts`), "Ejemplo guiado: inicio, fin y una obligatoria" y "Ejercicio 2" (Dispositivo, Usuario, dos obligatorias y eliminar `pais_copia`); la vacía se regeneró sin esos campos. Falta el recorrido en la app (ítem 10) |
| 3 | Lógica explicada a fondo, todo lo que se puede hacer | `plantilla.html`, capítulo Mapa de lógica | sin cambios en esta tanda: el capítulo Mapa de lógica conserva sus 14 láminas (condiciones como frase, tipos, Y u O, sección, cadena, errores frecuentes, ramas). Por revisar con Gonzalo qué más quiere ver |
| 4 | Restricciones y Cálculos no se mezclan: cada uno es su propia cosa | `plantilla.html`: cejas y orden de las láminas comunes | hecho: Restricciones (capítulo 6) y Cálculos (capítulo 7) con ceja propia; "Restricción y cálculo" abre Cálculos y "Una restricción que usa un cálculo" lo cierra |
| 5 | Experimentos: sin profundidad, pero como capacidad de generar perfiles o respuestas al azar, con el conjoint como el caso más adecuado | `plantilla.html`, capítulo Experimentos; contrastado con la pestaña de la app | hecho: "Perfiles al azar", "Elección por pares" (rótulos de `conjoint/DisenoPares.tsx` y `EditorAtributos.tsx`) y "Lectura de una elección por pares" (guion de `conjoint/explicaciones/guiones.ts`); se retiró "Cómo funciona: Lista" |
| 6 | Orden y dinamismo para una presentación en público, con la app y las diapositivas a la vez | orden de capítulos y ritmo de pasos | en curso: el orden por capítulos está hecho; falta el pase completo de ritmo, lámina por lámina |
| 7 | Presentar desde el inicio la encuesta que van a armar (el PDF es el alcance) y que crezca capítulo a capítulo | lámina de apertura y avance en cada portadilla | hecho: "La encuesta que vamos a armar" (PDF, vacía y resuelta) y "Cómo avanzamos" (qué gana la encuesta en cada capítulo) abren la sesión |
| 8 | Cerrar con la encuesta terminada y probarla en el simulador | capítulo final: Probar formulario | hecho: el capítulo 11 termina con "Ejercicio 9: cuatro recorridos" con la encuesta terminada |
| 9 | Las láminas acompañan el armado: "agregamos estas tres obligatorias", se muestra una y se sigue con las otras | ejemplo guiado más ejercicio en cada capítulo; `armar_ejercicios.R` deja en la vacía lo que se practica | hecho en el Constructor (guiado más ejercicio); los demás capítulos ya traían ejemplo guiado más ejercicio |
| 10 | Comprobar que todos los pasos funcionen en la app, que el orden de las láminas y la estructura sean correctos y que se entienda lo que arman | recorrido en la app de cada paso sobre `encuesta_hogares_vacia.pulso` hasta igualar `encuesta_hogares_resuelta.pulso` | en curso: un agente recorre en la app (backend 8973, frontend 5299) cada paso sobre una copia de la vacía y compara con la resuelta |
| 11 | Retirar la actividad final desde cero | lámina "Actividad: del PDF al .pulso" | hecho: lámina retirada; la vacía crece durante la sesión (decisión de Gonzalo) |
