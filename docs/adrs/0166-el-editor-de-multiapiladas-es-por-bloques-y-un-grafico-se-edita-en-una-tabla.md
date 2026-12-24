# ADR 0166: El editor de multiapiladas es por bloques y un gráfico se edita en una tabla de variables

Estado: Propuesto (pedido por Gonzalo el 2026-12-24)

Fecha: 2026-12-24

Respeta el ADR 0104: la matriz de equivalencias sugiere la pregunta de cada público y la persona decide. No cambia el formato
del `.pulso` ni el dibujo de las láminas.

## Contexto

Un gráfico de multiapiladas se editaba en una ventana aparte, con su propio menú de lecturas, su propia lista de preguntas
y otros nombres para lo mismo. Había cuatro modos (`var`, `cruce`, `var_cruce`, `multilista`) y la persona elegía el modo
antes de saber qué iba a comparar. Tres de ellos se diferencian solo en qué es una barra, y el cuarto no es una forma de
comparar: es tener varias listas de preguntas en la misma lámina.

En los demás tipos se repetía el problema en pequeño. La lista de preguntas, el selector y la elección de respuestas tenían
entre dos y cuatro versiones, y la misma variable se llamaba "Dividir por", "Partir por una variable" o "Comparar por".

## Decisión

### 1. Un gráfico es una lista de bloques

Un bloque es un grupo de barras que comparte la escala de respuesta. Un gráfico tiene uno o más. En cada bloque se elige qué
es cada barra y después se arma su lista:

| Cada barra | Lista del bloque | Lo que guarda el plan |
|---|---|---|
| Una pregunta | Preguntas | `var` |
| Un grupo | Preguntas y una variable de grupo | `cruce` con una pregunta, `var_cruce` con varias |
| Un público | Enunciados, con la pregunta de cada público | `var_cruce` con `vars` por tema |

Con dos bloques o más el plan guarda `multilista`. La persona no ve esos nombres y no los elige.

- Abrir el editor no cambia el plan.
- Cambiar qué es cada barra conserva las preguntas y recupera lo que se había armado en la otra lectura mientras el gráfico
  siga abierto.
- La división por grupos requiere un solo bloque. Un informe que ya la tiene con varios la conserva y el bloque lo avisa.
- Cada enunciado puede tener sus propios públicos: la celda de un público que no entra queda vacía.
- Con dos bloques o más, un índice los muestra todos y debajo se edita el elegido.

### 2. Editar un gráfico ocupa toda la mesa

La ventana de multiapiladas se retira. Al editar un gráfico, la mesa de láminas muestra tres zonas a la vez:

- La lámina, con las cifras del motor.
- Las variables debajo, a todo el ancho, en una tabla. Una fila es un enunciado, un tema o una pregunta. Una columna es un
  público, un grupo o un eje. Cada celda dice qué pregunta usa, sus casos y la barra que sale de ella.
- Los ajustes al costado, en Contenido y Aspecto.

Señalar una celda señala su barra en la lámina, y al revés. La unión sale de los identificadores que el motor envía en cada
fila (`id` y `grupo_id`), nunca de los rótulos ni de la posición. La tabla dibuja las cifras de la maqueta y no calcula otras.

Mientras se edita, la lista de láminas se oculta. Se pasa de una lámina a otra desde la barra superior. Con poca altura, las
variables van a la izquierda y la lámina a la derecha, sobre los ajustes.

Los grupos fijos del panel (Datos, Forma, Detalle y Lo heredado) se conservan dentro de Contenido y Aspecto, salvo las
variables, que pasan a la tabla.

### 3. Una pieza por función en todos los tipos

- La tabla de variables es la misma en las multiapiladas, el radar, la brecha, la serie, la matriz de cuadrantes, las listas de
  preguntas y los temas de la tabla de resultados.
- Si la lámina ordena sus filas sola, la tabla lo dice y no ofrece moverlas.
- Respuestas que suman un indicador: fichas que se encienden y apagan.
- La variable que divide un gráfico se llama "Variable de grupo".

### 4. El panel dice lo mismo que la lámina

La columna Top Two Box de un bloque se anuncia solo si el motor la dibuja. Si le faltan sus respuestas, el panel y la maqueta
dicen en qué bloque. La cuenta sale de una sola función (`columnaPorBloque`).

## Consecuencias

- Los planes existentes se abren y se exportan igual.
- Un tipo de gráfico nuevo que use preguntas reutiliza la lista y el selector, sin una versión propia.
- Un cambio en los modos del motor se traduce en un solo archivo (`multiapiladas/modeloBloques.ts`).
