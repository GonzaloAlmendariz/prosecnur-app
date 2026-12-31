# ADR 0166: El editor de multiapiladas es por bloques y un gráfico se edita junto a su lámina

Estado: Aceptado (pedido por Gonzalo el 2026-12-24 y aprobado el 2026-12-25)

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
- Todos los bloques están a la vista, uno debajo de otro. Mover o quitar un bloque está en su menú.

### 2. Editar un gráfico ocupa toda la ventana

La ventana de multiapiladas se retira. Al editar un gráfico se ocultan el menú del estudio y la cabecera de Láminas, y quedan
dos zonas a la vez:

- La lámina, con las cifras del motor, en el espacio mayor.
- Un panel a la derecha con dos pestañas. "Variables" dice qué preguntas usa el gráfico y de qué forma, y termina con el
  filtro de casos. "Ajustes" reúne lo demás por tema (el dibujo del tipo, Orden, Cifras, Ejes, Textos, las columnas
  agregadas y Lo heredado, que ahora se llama Formato del informe y va plegado), una tarjeta por tema.

En "Variables" la forma de la lista depende de lo que dibuja el gráfico:

- Si cada fila es una barra, es una lista en el orden de la lámina. Un enunciado lleva debajo una fila por público, con la
  pregunta y sus casos. El enunciado de la pregunta se repite en la fila solo si cambia de un público a otro.
- Si un público es una línea o un punto de todos los temas (radar, brecha, serie) o hay dos ejes, es una tabla con una
  columna por público o eje.
- Si el gráfico se divide por una variable, sus grupos van en una lista con interruptores. Apagar uno excluye el grupo y la lista
  conserva su lugar y sus casos.

Señalar una fila señala su barra en la lámina, y al revés. Pulsar una barra abre "Variables" en su fila. La unión sale de los
identificadores que el motor envía en cada fila (`id` y `grupo_id`), nunca de los rótulos ni de la posición.

Se pasa de una lámina a otra desde la barra superior.

Los dos paneles son tarjetas (dirección visual elegida por Gonzalo el 2026-12-25) y su contenido depende del tipo:

- La cabecera dice el tipo y cuánto dibuja ("6 barras, 5 respuestas").
- Con qué se hace el gráfico va entero en "Variables": las preguntas, la variable de grupo, las respuestas y los grupos.
  Los grupos fijos del panel siguen en el código (`data-seccion-tarjeta`) para los enlaces directos.
- Las respuestas y los grupos que se pueden quitar van en lista, con su interruptor y su cifra. Si la cifra no es la del
  gráfico (varias preguntas, un ordenamiento), no se muestra.
- Una opción que cambia el dibujo se elige por su dibujo (`opcionesDibujadas/`). Un tipo nuevo agrega ahí el suyo.
- Una opción del motor se ofrece solo si se comprobó que cambia la lámina.

### 3. Una pieza por función en todos los tipos

- La lista (`ListaDeBarras`) y la tabla (`TablaVariables`) son las mismas en todos los tipos que usan varias preguntas.
- Subir, bajar y quitar están en el menú de cada fila. Si la lámina ordena sus filas sola, el panel lo dice y no ofrece moverlas.
- Respuestas que suman un indicador: fichas que se encienden y apagan.
- La variable que divide un gráfico se llama "Variable de grupo".

### 4. El panel dice lo mismo que la lámina

La columna Top Two Box de un bloque se anuncia solo si el motor la dibuja. Si le faltan sus respuestas, el panel y la maqueta
dicen en qué bloque. La cuenta sale de una sola función (`columnaPorBloque`).

## Consecuencias

- Los planes existentes se abren y se exportan igual.
- Un tipo de gráfico nuevo que use preguntas reutiliza la lista y el selector, sin una versión propia.
- Un cambio en los modos del motor se traduce en un solo archivo (`multiapiladas/modeloBloques.ts`).
