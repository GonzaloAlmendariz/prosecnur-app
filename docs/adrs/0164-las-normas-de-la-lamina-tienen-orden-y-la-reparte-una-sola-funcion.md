# ADR 0164: Las normas de la lámina tienen orden y la reparte una sola función

Estado: Aceptado (Gonzalo, 2026-12-22: etapas 1 a 3 del plan de raíz; las láminas que no son de escala se deciden aparte)

Fecha: 2026-12-22

Enmienda el ADR 0065 (grosor de la barra) y el ADR 0092 (piso de grosor de los proyectos).

## Contexto

El motor escribía cada lámina de escala con una cadena de ajustes: una tabla de grosores, un relleno del sobrante, un
apretado del aire, un trato aparte para las cifras chicas, un tope para la leyenda y una pasada para igualar láminas
gemelas. Cada ajuste nació de un defecto real y miraba lo que dejaba el anterior. Ninguno sabía qué norma cedía ante
cuál, y ninguna prueba recorría las combinaciones, así que un arreglo para un informe rompía el siguiente.

Medido el 22 de diciembre con 144 láminas inventadas (de 1 a 9 afirmaciones, de 1 a 9 públicos, con y sin cifras chicas):

- La barra salía con diez grosores distintos entre 0.61 y 1.30 cm. La de 0.61 cm aparecía con `grosor_piso_cm` en 0.35 o
  en 0, dos valores que los `.pulso` de cliente ya traían.
- `test-lamina-escala-grosor-piso.R` daba por correcta esa barra de 0.61 cm: la prueba protegía el defecto.
- Con siete y ocho públicos la letra bajaba para que la lámina cupiera, sin que ninguna norma lo dijera.

## Decisión

### 1. Las normas de una lámina, en orden

Cuando dos chocan, cede la de número mayor.

1. **Nada se pierde ni se pisa.** Todas las barras, todas las cifras y todos los textos, sin tocar la leyenda ni el
   texto vecino.
2. **El grosor lo fija el número de barras de la lámina.** Hasta cuatro barras, 1.30 cm; desde cinco, 1.12 cm. Un
   enunciado largo no la adelgaza: si no cabe, la lámina se parte. Única excepción: una afirmación comparada entre ocho o
   nueve públicos, 0.95 cm en una lámina (Gonzalo, 20-12).
3. **La letra no se achica para que algo quepa.** Única excepción: la cifra chica de la lámina de nueve públicos, a 9 pt.
4. **Cuando falta alto cede el aire**, todo a la vez y en la misma proporción, del preferido al mínimo. La separación entre
   dos afirmaciones de varios públicos no cede: mide 1.42 cm o más. La cifra que no cabe en su tramo baja hacia su
   barra y conserva la guía mientras haya 0.26 in de aire; con menos, va pegada a su barra y sin guía.
5. **Si ni así cabe, la lámina se parte**, en el menor número de láminas y con los altos más parejos.
6. **La separación es la misma entre todas las barras**, salvo que así no quepa. Si cada afirmación lleva varios públicos,
   hay dos separaciones, siempre las mismas en la lámina: una entre los públicos de una afirmación y otra mayor entre
   afirmaciones. Cuando sobra alto, el aire se reparte parejo hasta un tope y el conjunto queda centrado.

Y una de texto: **conclusiones y recomendaciones van justificadas** (Gonzalo, 22-12), también cuando la lámina es solo una
lista de viñetas con otro título.

### 2. Una sola función decide y dibuja

`api/R/lamina_escala_reparto.R` compone la lámina: bloques, temas y barras. La misma función mide si algo cabe (para
partir) y dice dónde se dibuja. La usan la batería de afirmaciones, las afirmaciones por públicos y los bloques apilados.
Los números viven en `ppt.composicion.reparto` del estándar. Se borran los ajustes encadenados: el relleno, el apretado,
el tope de la leyenda, la búsqueda de engrosado y la igualación de láminas gemelas de escala, que ya no hace falta porque
el grosor sale de una tabla.

### 3. Un proyecto no puede bajar del mínimo

`grosor_piso_cm` de un proyecto pide barras más gruesas; un valor menor que 1.12 cm, incluido 0, no tiene efecto.
`evitar_cont = FALSE` sigue disponible: con él el aire no cede y la lámina se parte antes.

### 4. El estilo se elige una vez y rige en todos los informes

Gonzalo eligió el 22-12, entre láminas de muestra: el enunciado alineado a la izquierda en el margen del título, la letra
mayor en las láminas de escala (enunciado y leyenda a 14 pt, público a 13; si la fila lleva un solo rótulo, sea afirmación
o público, va a 14) y, en el radar, la tabla con una franja de color por público y la leyenda centrada debajo. El 23-12
pidió la misma tabla en el comparativo por criterio: rige en las tres formas del radar entre públicos (radar, líneas y
puntos, y barras), donde cada fila de la tabla va a la altura de su criterio (`api/R/lamina_tabla_publicos.R`). Sus valores
están en el estándar y su registro, en el ADR 0092. El reparto mide con esa letra: si no cabe, cede el aire y después se
parte la lámina, según las normas 3 a 5.

### 5. La escala junto a otro gráfico va en una lámina cuando los dos caben

Gonzalo eligió el 23-12 juntar la escala con el gráfico que la acompaña, cada uno con su leyenda, siempre que quepan. En
las láminas de dos a cuatro gráficos la columna de enunciados era fija (1.6 in) y ninguna escala con oraciones completas
cabía, así que la lámina se partía aunque sobrara lugar. `api/R/lamina_panel_escala.R` compone ese panel: a todo el ancho
usa las columnas de la lámina de escala; en media lámina la columna y la fila crecen con el enunciado. Las barras de la
lámina miden todas lo mismo, nunca menos que el piso de panel (0.66 cm), y si los gráficos no caben la lámina se parte
como antes. Si el enunciado no cabe al lado (un tercio de lámina, un texto muy largo), va encima de su barra. Los números
viven en `ppt.composicion.panel_escala`.

Una escala que compara públicos en varias afirmaciones escribe el enunciado de cada bloque también en un panel
(`api/R/lamina_panel_grupos.R`): antes salían los públicos repetidos y ningún texto decía a qué afirmación correspondían.
Si solo hay una afirmación y el gráfico no tiene título, es la pregunta del panel.

### 6. Red de seguridad

- **Combinaciones.** `test-lamina-escala-normas.R` cruza afirmaciones, públicos, cifras chicas, textos largos y ajustes de
  proyecto, y comprueba cada norma sobre las formas dibujadas. Con el motor anterior falla.
- **Informes completos.** `Rscript api/scripts/comparar_informes_ppt.R` genera los dos catálogos (y los `.pulso` que se le
  pasen) con dos versiones del motor y lista qué cambió: láminas perdidas o partidas, textos y cifras que faltan, grosores
  y tamaños de letra. Termina con código 1 si se pierde algo. Se corre antes de proponer un cambio del motor.
- **Verificador del mazo.** `verificar_mazo` comprueba también el texto justificado de conclusiones y recomendaciones.
- **Una prueba no fija un defecto.** Las que daban por buena la barra por debajo del mínimo o medían las piezas borradas
  se retiraron o se reescribieron sobre las normas.

## Consecuencias

- Un defecto de escala se arregla en la norma o en el valor del estándar, no con otro ajuste al final de la cadena.
- El ADR 0065 decía que una barra mide lo mismo en toda la presentación. Ahora mide lo mismo en todas las láminas con el
  mismo número de barras, con dos medidas (1.30 y 1.12 cm). La razón de aquel ADR se mantiene: el tamaño no depende de lo
  que sobre en cada lámina.
- Algunas láminas que antes se partían ahora caben en una, porque el aire cede antes que la partición. No se juntan si
  las afirmaciones quedarían a menos de 1.42 cm.
- Las láminas que no son de escala (categóricas, mapas de calor, comparaciones, grillas) conservan su camino actual hasta
  que se decida llevarlas al mismo reparto.
- `verificar_mazo` no corre todavía al exportar.

## Cumplimiento

- `test-lamina-escala-normas.R` comprueba las normas 1 a 6 sobre las láminas escritas, con el caso que pone en rojo cada
  revisión.
- `test-lamina-comparar-mazos.R` comprueba que la comparación detecte una lámina, un texto o una cifra que faltan (también
  dentro de una tabla), una barra bajo el mínimo, una letra más chica y un choque nuevo.
- `test-graficos-geometria-extrema.R` revisa los choques del catálogo con datos al extremo.
