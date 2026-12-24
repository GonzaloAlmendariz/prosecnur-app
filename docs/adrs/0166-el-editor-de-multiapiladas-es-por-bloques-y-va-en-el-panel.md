# ADR 0166: El editor de multiapiladas es por bloques y va en el panel del gráfico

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
| Un público | Temas, con la pregunta de cada público | `var_cruce` con `vars` por tema |

Con dos bloques o más el plan guarda `multilista`. La persona no ve esos nombres y no los elige.

- Abrir el editor no cambia el plan.
- Cambiar qué es cada barra conserva las preguntas y recupera lo que se había armado en la otra lectura mientras el gráfico
  siga abierto.
- La división por grupos requiere un solo bloque. Un informe que ya la tiene con varios la conserva y el bloque lo avisa.
- Un tema muestra los públicos que entran en él. Los demás se agregan con un botón por público.

### 2. Todo el gráfico se edita en el panel

La ventana de multiapiladas se retira. El bloque abierto y los contraídos ocupan el grupo Datos, y la maqueta de la lámina
sigue a la vista mientras se edita.

### 3. Una pieza por función en todos los tipos

- Lista de preguntas: ordenar, quitar y agregar funcionan igual en cualquier gráfico.
- Respuestas que suman un indicador: fichas que se encienden y apagan.
- La variable que divide un gráfico se llama "Variable de grupo".

### 4. El panel dice lo mismo que la lámina

La columna Top Two Box de un bloque se anuncia solo si el motor la dibuja. Si le faltan sus respuestas, el panel y la maqueta
dicen en qué bloque. La cuenta sale de una sola función (`columnaPorBloque`).

## Consecuencias

- Los planes existentes se abren y se exportan igual.
- Un tipo de gráfico nuevo que use preguntas reutiliza la lista y el selector, sin una versión propia.
- Un cambio en los modos del motor se traduce en un solo archivo (`multiapiladas/modeloBloques.ts`).
