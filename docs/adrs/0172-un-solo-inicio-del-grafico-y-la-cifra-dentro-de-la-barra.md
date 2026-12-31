# ADR 0172: Todos los gráficos de un informe empiezan en el mismo lugar y la cifra va dentro de su barra

Estado: Propuesto (Gonzalo aprobó las formas el 2026-12-29 y falta su revisión del PR)

Fecha: 2026-12-29

Continúa los ADR 0164 y 0165. Cambia el lugar del porcentaje de una barra que se decidió el 2026-12-23.

## Contexto

La misma pregunta empezaba en tres lugares distintos según el capítulo, porque cada tipo de lámina medía su propia columna de
rótulos. Al pasar de una lámina a otra el gráfico se corría, y con rótulos cortos quedaba una franja vacía a la izquierda. El
porcentaje de una barra iba al lado o en columna según el ancho del gráfico, y las barras agrupadas repetían sus cifras en una
tabla. Una lista ordenada se dibujaba con líneas y círculos, que se leen peor que las barras.

## Decisión

### 1. Inicio único

El gráfico empieza donde empieza la barra de escala y ocupa todo el ancho a su derecha. El inicio se puede cambiar para el
informe entero en Formato. La única excepción es un rótulo que no entra: pasa a uno de dos escalones fijos, iguales para todos
los tipos de lámina. Un tipo nuevo toma su columna de `.lam_inicio_columna()` y no fija la suya.

Con rótulos cortos, como "Agua" o "Grupos de mensajería", ese lugar dejaba un tercio de la lámina vacío. Gonzalo pidió, al ver
los ejemplos, un inicio más a la izquierda para esos gráficos. Es uno solo, a 9.1 cm del borde, y se usa cuando todos los
rótulos del gráfico entran en una línea. En una lámina con un gráfico sobre otro, se usa si los dos son de rótulos cortos. Si el
informe elige su inicio en Formato, ese vale para todos.

### 2. Cifra dentro de la barra

La cifra va dentro de su barra, junto al extremo, y sale solo cuando no entra a lo largo o a lo alto. El informe puede pedirla
afuera. Con la cifra dentro, las barras agrupadas ya no llevan tabla: queda como opción.

### 3. Listas en barras

Una lista ordenada va en barras. Las líneas y círculos quedan para mostrar la diferencia entre grupos. En el catálogo,
"Lista ordenada" es una forma de dibujo dentro de los ajustes de "Barras"; las láminas guardadas conservan su gráfico.

### 4. Una lista para dos públicos

Dos gráficos de barras con las mismas respuestas comparten una sola columna de rótulos. Pueden ser dos bases o dos grupos de una
misma base. El encabezado de cada columna es el título del gráfico y, si no tiene, el nombre del público o del grupo del filtro.
La misma pregunta en dos bases va también en una lista si comparten al menos tres cuartos de sus opciones. La celda de una opción
que un formulario no ofreció dice "Opción no incluida". Si las respuestas difieren más, la lámina conserva los dos gráficos.
Con un máximo de respuestas por gráfico, la lista muestra las que aparecen en cualquiera de los dos, cada una con su valor en
ambos. "Otros" junta solo las que ninguno mostraba.

### 5. Lo opcional nace apagado

Marcar diferencias, resaltar un público, atenuar los grupos con pocos casos, escribir el capítulo junto al número y conservar el
orden de los públicos se encienden en el panel. El rótulo en dos niveles es la excepción: sale solo cuando la mayoría de las
respuestas lleva una explicación larga entre paréntesis, y el panel permite pedirlo siempre o quitarlo. La marca de una diferencia usa los puntos
y la base mínima de la regla del estudio, con otro valor si el analista lo escribe. Los rótulos que pone el motor ("En primer
lugar", "En otro lugar") son neutros y se editan o se quitan. El motor no escribe conclusiones.

### 6. Un estilo para el texto secundario

Casos, ejes, base y número de lámina llevan el mismo tamaño y el mismo gris (`.lam_secundario()`).

## Consecuencias

- Un informe ya armado cambia de aspecto al volver a exportarlo, sin tocar su plan. Las cifras son las mismas.
- El lienzo de Láminas y el Word aplican las mismas reglas.
- Con rótulos de una palabra queda aire a la izquierda del gráfico: es el costo de que todos empiecen en el mismo lugar.
- `lamina_inicio.R` es el único lugar donde se fija el inicio, el lugar de la cifra y el texto secundario.
