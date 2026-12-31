# ADR 0165: Una lámina que no es de escala usa más ancho, luego menos letra y al final otra lámina

Estado: Propuesto (pedido por Gonzalo el 2026-12-23; las formas nuevas esperan su revisión en la galería de láminas)

Fecha: 2026-12-23

Continúa el ADR 0164, que ordenó las normas de las láminas de escala. Enmienda en el ADR 0092 la tabla del radar con seis
públicos.

## Contexto

Con el orden de normas resuelto en las láminas de escala, se generaron 80 láminas difíciles de los demás tipos: preguntas
de nueve a quince opciones, radares de tres a ocho públicos, un solo público, quince grupos, doce afirmaciones. Salieron
25 defectos, casi todos con la misma causa: cada gráfico tenía un tope propio (doce grupos, quince opciones, ocho
afirmaciones) y al pasarlo la lámina caía entera al gráfico de respaldo o salía vacía.

- Con nueve opciones de texto largo la columna de rótulos tomaba el 60 % del ancho.
- El promedio de quince grupos salía con coma decimal y los nombres encimados, y los puntos comparativos, "Sin datos".
- Una serie de seis temas no mostraba ninguna cifra.
- Un radar con cinco públicos junto a un texto bajaba a 7 pt.
- Una sola cifra quedaba a 40 pt contra el margen izquierdo, y una escala de un solo público era una barra de 1.3 cm en
  una lámina vacía.

## Decisión

### 1. El orden cuando algo no cabe

1. **Más ancho.** El gráfico toma el ancho y el alto libres: la columna de rótulos crece hasta el 45 % del ancho, las filas
   ocupan el aire de la zona de datos y un texto que iba al lado pasa arriba.
2. **Menos letra, hasta el mínimo.** 12 pt en los rótulos de las barras categóricas y 11 pt en filas y paneles.
3. **Otra forma con los mismos datos.** Columnas a filas, barras agrupadas a un panel por grupo, cifras junto al punto a una
   tabla bajo el gráfico.
4. **Otra lámina**, en partes parejas y con el mismo eje. Las barras de una pregunta de nueve opciones o más no se parten
   (Gonzalo, 22-12).

Antes de ensanchar una columna de rótulos se parte el texto en dos líneas: la columna queda en el 35 % y las barras no
pierden largo. Un rótulo de dos líneas entre dos de una cabe aunque pase de su fila hasta una cuarta parte; lo que se mide es
que no toque a sus vecinos. El texto se reparte parejo entre sus líneas.

En un gráfico repartido, la columna de rótulos y la letra se miden con todas las filas, no con las de cada lámina: el eje
empieza y termina en el mismo sitio y un 50 % mide lo mismo en todas.

Un tope de cantidad no manda la lámina al gráfico de respaldo.

### 2. Las formas

| Caso | Forma | Archivo |
|---|---|---|
| Nueve opciones o más | Columna de rótulos de hasta 45 %, filas al alto de la zona de datos | `lamina_barras_ancho.R` |
| Barras por grupo con la cifra de 12 pt contra la vecina | Un panel por grupo, con su franja de color y la misma escala | `lamina_barras_series_paneles.R` |
| Radar entre públicos, de tres a siete | Tabla al costado; la aparte queda para cuando no cabe a 11 pt | `lamina_radar_costado.R` |
| Gráfico que junto a su texto baja del 85 % de su tamaño | El texto arriba, a todo el ancho | `lamina_texto_arriba.R` |
| Escala o frecuencia de un solo público (Gonzalo, 2026-12-23) | Una barra por categoría y la llave del Top Two Box | `lamina_escala_categorias.R` |
| Una sola cifra, o el promedio de una pregunta sin grupos | La cifra a 96 pt, centrada, con lo que mide y sus casos | `lamina_cifra_sola.R` |
| Promedio, caja, rango o pesas con muchos grupos | Filas; después, láminas con el mismo eje | `lamina_numericos_muchos.R` |
| Puntos comparativos y ranking con puntos | Hasta 45 grupos, en láminas de quince | `lamina_lollipop.R` |
| Más de ocho afirmaciones divergentes | Láminas parejas con el mismo largo por punto porcentual | `lamina_divergentes_partes.R` |
| Serie con más de cinco líneas, o con cifras que se montan | Tabla bajo el gráfico, cada columna bajo su medición | `lamina_serie_tabla.R` |
| Cuadrantes con temas juntos | Los nombres se ubican a la vez; el que va lejos lleva una línea hasta su punto | `lamina_cuadrantes_rotulos.R` |

Desde cinco líneas la serie usa la paleta `lineas`, porque la rampa de azules no las separa.

La serie empieza en el margen y ocupa el ancho, con tabla o sin ella (Gonzalo, 2026-12-24). Las guías van de borde a borde
y la primera y la última medición dejan solo la mitad de su rótulo. Con tabla, los nombres se parten en las líneas que
hagan falta y la primera medición se corre lo que ellos miden. La serie de dos mediciones también va de margen a margen.

Los valores están en `ppt.composicion` del estándar. `escala_unica.forma = "apilada"` devuelve la escala de un solo público a
su barra apilada.

### 3. Qué no cambia

La Sí/No de un solo público sigue como fila de escala. Una escala de un solo público dentro de un panel, o junto a
tarjetas de diferencias, conserva su barra apilada.

## Consecuencias

- Un tipo de gráfico nuevo declara qué hace al llenarse, en vez de un tope que lo manda al respaldo.
- Un informe puede ganar láminas donde antes había una ilegible, y perder las que se partían por falta de ancho.
- El Dashboard y Recorridos componen sus gráficos por su cuenta: estas formas rigen en el PPT y, en los cuadrantes y la
  serie, también en el Word.

## Cumplimiento

- `test-lamina-muchas-opciones.R`, `test-lamina-muchos-grupos.R`, `test-lamina-un-solo-publico.R`, `test-lamina-serie-tabla.R`,
  `test-lamina-cuadrantes-rotulos.R` y `test-lamina-texto-arriba.R` generan la lámina y miden sus formas. Con el motor
  anterior fallan.
- `test-lamina-dificiles-geometria.R` revisa choques y desbordes en doce gráficos llenos, con título corto y largo.
- `test-graficos-geometria-extrema.R` revisa los choques del catálogo con datos al extremo.
- `Rscript api/scripts/comparar_informes_ppt.R` compara informes completos entre dos versiones y termina con código 1 si se
  pierde una cifra o un texto.
