# ADR 0163: La cuota de aulas se mide por lo que declara el estudiante

Estado: Aceptado

Fecha: 2026-12-14

Enmienda el ADR 0079 en dos puntos: la facultad de cada respuesta y las respuestas sin sexo.

## Contexto

El ADR 0079 mide el cumplimiento contra la cuota del diseño por facultad y sexo, con la facultad del aula del plan
como celda de cada respuesta y con las respuestas sin sexo cubriendo cualquier celda al sumar lo que falta. Es lo
correcto cuando la cuota se diseñó sobre el marco de aulas (HSVG2026), y `monitoreo_aulas_cruce_facultad_declarada.R`
compara las dos lecturas sin cambiar el avance.

UNSA 2026 mide al revés. Su cuota es proporcional a los estudiantes de cada facultad y el libro de seguimiento que
ve la UNSA cuenta cada encuesta por la carrera que el estudiante declara en la pregunta 4, con la facultad del aula
solo como respaldo, y no cuenta a quien marcó "Prefiero no responder" en ninguna celda de sexo. Medido el 14 de
diciembre sobre 2,546 efectivas, el reporte en PDF y el libro daban cifras distintas: faltaban 443 contra 457, y
Psicología y Comunicación tenía 86 de 89 hombres por aula y 97 por carrera. Gonzalo decidió que manda lo que dice el
alumno.

## Decisión

Dos opciones del estudio, apagadas por defecto. Con ambas apagadas nada cambia para HSVG2026 ni CCSS.

1. `facultad_atribucion = "declarada"`. La celda de cada respuesta es la facultad que traduce
   `source_mapping$faculty_var` con `faculty_labels`. Sin valor reconocible (vacío, o un código que el catálogo no
   traduce) queda la del aula. Exige `faculty_var`; sin ella se queda con el aula.
2. `sin_sexo_cubre = FALSE`. Quien no declaró sexo no está en ninguna celda y no cubre ninguna. La brecha de una
   facultad es la suma de lo que falta en cada celda de sexo. Por defecto sigue siendo `TRUE` (ADR 0079).

Una sola lectura por respuesta sirve a todas las superficies:
`.monitoreo_aulas_response_faculty_values()` (celdas de sexo y ritmo por facultad del tablero), la rama de eje por
aula de `monitoreo_aulas_eje_atribucion()` (numerador de cumplimiento), `.calaf_avance_por_facultad()` (tabla del
libro y del PDF), `.calad_avance_diario()` (serie diaria) y `monitoreo_aulas_brecha_facultad()`. Las cifras de aulas
(aplicadas, previstas, con resultados) siguen siendo del aula, que es lo que son. La eficiencia por aula
(`efectividad_por_sexo`) tampoco cambia.

El avance del PDF de cliente sale de lo cubierto de la cuota (cuota menos lo que falta), no de las efectivas sobre la
muestra, para que el porcentaje y el faltante cuenten lo mismo. Las efectivas siguen apareciendo aparte.

## Consecuencias

- Con las dos opciones y el mapeo de UNSA (`g_inicio/p4`, 46 etiquetas de la pestaña Carreras) el PDF reproduce el
  libro: 457 faltantes, 81.7 % de avance, 13 de 18 facultades cumplidas y la misma cifra por facultad y sexo.
- Las opciones se cambian en Insumos > Reglas, panel "Eje de la cuota" ("Facultad de cada encuesta" y "Encuestas sin sexo declarado"), o por `POST /api/monitoreo/aulas/config`. La facultad declarada se ofrece apagada si el estudio no declara la pregunta de facultad del estudiante.
- El control de facultad (`Control de facultad` del libro) sigue comparando las dos lecturas: con la opción
  encendida, la comparación deja de ser un aviso sobre el avance y pasa a ser una medida de cuánto se apoya el avance
  en el respaldo del aula.
