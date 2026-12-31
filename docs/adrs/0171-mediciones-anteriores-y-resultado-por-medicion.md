# ADR 0171: Mediciones anteriores del informe y gráfico "Resultado por medición"

Estado: Propuesto

Fecha: 2026-12-29

Amplía: los datos del informe (`informe` en la configuración de Gráficos). Mantiene el campo `medicion_anterior` de los
proyectos que ya lo usan.

## Contexto

Un estudio que se repite cada año necesita mostrar sus resultados junto a los anteriores. Hasta ahora la app guardaba una
sola cifra anterior por pregunta, sin público, y solo la usaba el gráfico de pendiente. No había forma de traer otra base
para compararla, de escribir los resultados de un informe del que solo quedan porcentajes, ni de saber si dos
preguntas eran comparables.

## Decisión

### 1. Se eligen las preguntas que se comparan

Informe, "Mediciones anteriores" tiene la lista de preguntas comparables. Cada una guarda las respuestas que suman su
porcentaje. La tabla cruza públicos y mediciones, y la columna de la medición actual se calcula con la misma función que
usan los demás gráficos: denominador de respuestas válidas y la ponderación del estudio.

### 2. Una medición entra de tres formas

- Escrita en la tabla o pegada desde Excel, cuando solo quedan los porcentajes publicados.
- Leída de una base: un archivo `.sav`, otro `.pulso` u otra base del mismo estudio.

Al leer una base la app propone la pareja de cada pregunta por su texto, la de cada respuesta por su rótulo y la de cada
público por su nombre. Nunca empareja por código ni por posición. El analista revisa y corrige antes de agregar.

### 3. Se guardan resultados, no bases

Un `.pulso` se lee con su ponderación y sus casos válidos. En un `.sav` se elige la columna de ponderación, y la app
propone la que se llama como una.

De una base leída quedan los casos válidos de cada público y el porcentaje de cada respuesta. Con eso se puede cambiar
qué respuestas suman sin volver a leerla. No se guarda ningún dato de una persona, y el proyecto no crece con las bases de
otros años.

### 4. La comparabilidad se avisa y la decide el analista

| Estado | Causa | En la lámina |
| --- | --- | --- |
| Comparable | Mismo texto y misma escala | Se dibuja |
| Sin verificar | Cifra escrita sin el texto ni las opciones de esa medición | Se dibuja |
| Por revisar | Cambió el texto, una respuesta de esa medición no tiene equivalente en la actual, o solo una de las dos tiene casos en "No sabe" | Se dibuja |
| No comparable | Cambió la cantidad de opciones de la escala, o falta una de las respuestas que suman | No se dibuja, salvo que el analista lo active |

### 5. "Resultado por medición" es la quinta forma de Síntesis

`p_sintesis_anios` lleva una columna por medición y un panel por público, sobre el mismo eje de 0 a 100. Con un solo
público admite varias preguntas, una por panel. La medición actual va en azul y las anteriores en un tono claro. Donde
no hay cifra se conserva el lugar, con "Sin dato" o "No se compara". Los textos se editan o se quitan. El gráfico no
escribe diferencias entre años ni conclusiones.

Los casos de cada medición van en el pie. Con varios paneles el pie dice a qué medición corresponde el N de cada uno. Un
solo panel no lleva encabezado si es el total del estudio.

Una columna con pocos casos se dibuja como las demás. El analista puede ponerla en gris o sin cifra, y elegir desde cuántos
casos; el pie lo dice.

Sale con piezas nativas en PowerPoint y como imagen en Word, donde la nota va bajo la figura.

### 6. Sirve para cualquier estudio que se repite

Una medición lleva el nombre que ponga el analista: un año, "Línea de base", "Ronda 2" o "2025-I". Si todas se llaman con
un año se ordenan por él. Con otros nombres el orden se elige en los detalles de cada medición.

Cada lámina lleva los públicos de las bases que nombra, y "Crear lámina" las pone todas. Los paneles salen de los
públicos del informe: bases, grupos de una pregunta (sexo, región) o el estudio completo en un
solo panel. Un gráfico puede llevar solo algunos: se eligen en "Públicos", y la base del pie cuenta a esos. La respuesta que
se compara puede ser la suma de las dos favorables, el "Sí" de una pregunta o una opción de una múltiple.

De una múltiple se comparan varias opciones con un solo público, una por panel. No se suman: quien marcó dos se contaría
dos veces, y de un año anterior solo se tiene cada porcentaje. Una cifra escrita vale para la opción con que se escribió,
así que cada opción se agrega aparte en Mediciones anteriores. Lo leído de una base sirve para todas.

La pantalla muestra debajo de la tabla cómo se preguntó en cada medición: el texto, la cantidad de opciones, la respuesta
que se cuenta y si está ponderada. Un aviso señala cuando solo una de las dos mediciones lo está.

| Conviene | No conviene |
| --- | --- |
| La misma pregunta, con la misma escala, en dos o más mediciones | La escala cambió: los porcentajes no miden lo mismo |
| Los mismos públicos en cada medición | Los públicos se definieron de otra forma o se llegó a ellos por otro modo de aplicación |
| De tres a seis mediciones, o dos con varios públicos | Más de seis mediciones con muchos públicos: es mejor una serie de líneas |
| | Solo dos mediciones y varias preguntas: la pendiente las muestra juntas |

## Límites

- Se comparan preguntas de opción única, de escala y respuestas de una pregunta múltiple. No se comparan promedios: el
  eje de 0 a 100 es de porcentajes, y un promedio necesita el rango de su escala.
- No admite filtro de casos: las cifras anteriores son de todos los casos de cada público.
- Una edición del informe conserva la comparación si su filtro es la propia variable del público. Con otro filtro, las
  mediciones anteriores quedan como "No se compara".
- Una pregunta reúne las bases del estudio que la hacen con el mismo texto y las mismas opciones. Si una base usa ese
  nombre para otra pregunta, su público no entra. Si usa otros códigos, se traducen por el rótulo.
- El total de los públicos queda apagado de fábrica. No se suma un total entre bases distintas.

## Compatibilidad

- `informe$mediciones` es una clave nueva y opcional. Un proyecto anterior abre sin ella.
- Los proyectos con `medicion_anterior` la siguen viendo en Datos del informe. La pendiente sigue usando
  esas cifras y, si no las hay, las de la última medición anterior de su base.

## Consecuencias

- Cambiar las respuestas que suman vuelve a calcular las mediciones leídas y borra las cifras escritas de esa pregunta,
  porque medían otra cosa. El cambio se puede deshacer.
- Comparar mediciones deja de necesitar una base unida fuera de la app.
