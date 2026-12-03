---
titulo: Manual de estética del tablero de Pulso
fecha: 2026-11-26
estado: Vigente
---

Tipo: Manual de estética
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

# Manual de estética del tablero de Pulso

Versión del 26 de noviembre de 2026, con las decisiones de Gonzalo del mismo día. La sección "Estado en la app" dice qué está aplicado y qué falta.

## Decisiones de Gonzalo (26 de noviembre de 2026)

Tomadas al ver la maqueta de este manual. Donde contradicen una sección de abajo, mandan estas.

1. **El tono de un gráfico de una serie lo elige el analista, por bloque**, entre los seis de la categórica, en Formato, con seis muestras y sin selector libre de color. Se guarda en `aspecto.color` del bloque. Sin elección, el bloque toma el tono 1, el azul. Reemplaza la regla 3 de la sección 3 (el tono lo daba la sección).
2. **Tarjetas blancas sin borde** sobre página gris neutra (#F4F5F6).
3. **La cifra destacada también lleva el color que elige el analista.** De partida va como en la maqueta: tarjeta blanca, cifra de 56 px, frase y hasta dos comparaciones. Con un tono elegido, el tono va a la cifra; no hay fondo invertido. Matiza la regla 7 de la sección 3.
4. Un mapa de categorías sin orden (zonas) usa la categórica, no la rampa secuencial.
5. Las comparaciones de la cifra destacada llevan rótulo de qué comparan.

### Ajustes posteriores del mismo día

Gonzalo los pidió al ver la primera aplicación, con una referencia de tablero de tarjetas blancas. Mandan sobre lo anterior.

6. **Todos los bloques de datos van en tarjeta blanca.** Se retira la variante "sin marco" y no hay cifra destacada con fondo invertido. "Destacado" sigue siendo tarjeta blanca: el énfasis viene del tamaño de la cifra y del tono que elige el analista, aplicado a la cifra o al dato, nunca al fondo. El separador de sección no es un bloque de datos y sigue sin tarjeta.
7. **Tarjetas** con radio amplio (18 px), sin borde y con sombra muy difusa: `0 1px 2px rgba(16,24,40,.04), 0 8px 24px rgba(16,24,40,.06)`. Reemplaza el radio de 10 px y la sombra de la sección 5.
8. **Cifras** grandes en peso 600, no 800, con la unidad más chica al lado y el rótulo pequeño y en gris.
9. **El azul no cambia.** El tono 1, el que sale de partida, es el azul de la línea gráfica de Pulso: #081F5C, el de los entregables (recetario, `categorias.mayor` y primer tono de la dicotómica). El #1F5FA3 de la tabla de la sección 2 no es un color de la marca y queda reemplazado. En el tema oscuro ese azul no se ve sobre la tarjeta y el tono 1 sigue en #5489DA.
10. **No hay anillo de progreso.** De la referencia se toman tres cosas: sofisticación (tarjetas blancas de radio amplio, sombra difusa y aire; cifras grandes en peso 600 con la unidad más chica y el rótulo pequeño en gris), contraste (texto y datos nítidos sobre blanco, grises bien escalonados, nada lavado) y delineamiento (límites claros en cada tarjeta y gráfico, alineación exacta a la rejilla, filetes finos donde separan y trazos limpios).
11. No se toman de la referencia los degradados de fondo, el vidrio esmerilado ni los adornos. La página sigue en gris neutro.

## Estado en la app

| Regla | Estado | Dónde |
|---|---|---|
| Tokens de la categórica, el residual, la secuencial y los neutros, con su valor oscuro | Aplicado | `frontend/src/app/tokens-datos.css` (`--pulso-tablero-*`) |
| Neutros sin tinte y tema oscuro gris | Aplicado | `lector/publicado/tema.css` |
| Tarjeta blanca sin borde, radio de 18 px y sombra difusa (ajuste 7) | Aplicado | `bloques/bloques.css`, `--pulso-tablero-sombra` |
| Todos los bloques en tarjeta; sin variante "sin marco" (ajuste 6) | Aplicado: un valor guardado se lee como tarjeta | `modelo/estiloDeBloque.ts` |
| Cifras en peso 600 (ajuste 8) | Aplicado en la cifra y el hallazgo; la unidad más chica al lado, pendiente | `bloques/bloques.css` |
| Tono 1 en el azul de Pulso, #081F5C (ajuste 9) | Aplicado. Validador del skill `dataviz` con este azul: en claro sobre #FFFFFF pasan daltonismo (peor par ΔE 11.6), visión normal (19.1), croma y contraste; falla solo la banda de luminosidad, porque #081F5C es más oscuro que los otros cinco, y se acepta por ser el azul de la marca. En oscuro sobre #1C2026 pasan las cinco (peor par ΔE 8.2) | `--pulso-tablero-cat-1` |
| Trazo fino en líneas y rejilla (ajuste 10) | Pendiente | |
| Barras sin pista, con línea de base, de 16 a 20 px | Aplicado | `bloques/bloques.css` |
| Escala de las barras al valor mayor del bloque | Ya era la regla de la casa | `bloques/Barras.tsx` |
| Color por bloque, seis muestras en Formato | Aplicado en barras, múltiple, ranking, áreas ordenadas y cifra | `modelo/estiloDeBloque.ts`, `bloques/estilos.css` |
| Separador de sección de 18 px con su línea de apoyo al lado | Aplicado | `bloques/TituloDeSeccion.tsx`, `bloques/estilos.css` |
| Jerarquía 26, 18 y 16 px (el título de bloque subió de 14 a 16 el 2026-11-27) | Aplicado | `envoltura/envoltura.css`, `bloques/bloques.css` |
| Fondo liso en Vista previa y publicado | Aplicado dentro del contenedor del tablero y en los márgenes de la app mientras el tablero está abierto | `lector/publicado/tema.css` |
| Cifra destacada: tope de 56 px y peso 700 | Aplicado | `bloques/estilos.css` |
| Cifra al extremo de la barra | Pendiente: la cifra sigue en su columna a la derecha. Pide cambiar la fila de `Barras.tsx` y la medida de `BarrasEnLaCelda.ts` | |
| "Otros", "No sabe" y "No responde" en el gris residual y al final | Pendiente: pide marcar la fila en `Barras.tsx` | |
| Cifras alineadas a la izquierda, rótulo de cifra encima | Aplicado en la fila de cifras, con el rótulo en gris y sin barra de avance. Pendiente en la cifra suelta: va centrada, con una prueba que lo fija (`cifraCentrada.test.ts`) | `bloques/bloques.css` |
| Frase y comparaciones rotuladas en la cifra destacada | Pendiente: las comparaciones piden cifras al motor | |
| Espacios (16 px entre tarjetas, relleno de 24 px, 36 px antes de una sección) | Pendiente: la rejilla de 36 y 12 px está en el modelo y en la tabla de capacidad, no solo en la hoja | |
| Paletas por lista (dona, escala de varias series) en la categórica nueva | Pendiente: siguen las de `modelo/paletas.ts` | |
| Cifra del hallazgo en tinta | Pendiente: sigue en el acento | |
| Mapa de zonas con la categórica | En curso, en otro frente | |

## 1. Fuentes

| Sigla | Fuente | URL |
|---|---|---|
| GAF-G | Government Analysis Function (UK), "Data visualisation: charts" | https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-charts/ |
| GAF-C | Government Analysis Function (UK), "Data visualisation: colours" | https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-colours-in-charts/ |
| ONS-E | ONS Service Manual, "Chart elements" (especificación de construcción) | https://service-manual.ons.gov.uk/data-visualisation/build-specifications/chart-elements |
| ONS-T | ONS Service Manual, "Typography" | https://service-manual.ons.gov.uk/data-visualisation/build-specifications/typography |
| DW-G | Datawrapper, "What to consider when choosing colors for data vis style guides" | https://www.datawrapper.de/blog/colors-for-data-vis-style-guides/ |
| DW-B | Datawrapper, "Your friendly guide to colors in data visualisation" | https://www.datawrapper.de/blog/beautifulcolors/ |
| URB | Urban Institute, "Data Visualization Style Guide" | https://urbaninstitute.github.io/graphics-styleguide/ |
| FEW | Stephen Few, "Why Most Dashboards Fail" (resumen de "Information Dashboard Design") | https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf |
| TUF | Tufte, proporción entre datos y tinta ("The Visual Display of Quantitative Information"), según la guía de visualización de data.europa.eu | https://data.europa.eu/apps/data-visualisation-guide/chart-junk-and-data-ink-origins |
| FT | Financial Times, "Visual Vocabulary" | https://github.com/Financial-Times/chart-doctor/tree/main/visual-vocabulary |
| DV | Skill `dataviz` (método, especificación de marcas y validador de paletas) | skill de diseño, fuera del repo |
| REC | Recetario de Pulso para PPT y Word | repo: `api/inst/estandar/estandar_pulso.json` |

No se pudieron leer: IBCS (el sitio devuelve solo el menú, sin el texto de las reglas SIMPLIFY) y la guía de estilo de Our World in Data (su artículo de rediseño no trata color ni rejilla). Ninguna regla de este manual se apoya en ellas.

Las tres referencias que mandó Gonzalo (tablero de reclutamiento, tablero de leads y tablero financiero) coinciden con las guías en casi todo: página gris neutra, tarjetas blancas sin borde, barras sólidas sin pista, rejilla tenue, cifras grandes en tinta oscura. Se apartan de ellas en un punto, que se resuelve en la sección 3: cada gráfico lleva su propio tono.

## 2. Paleta

### Neutros

Gris casi sin tinte. El fondo de hoy (#F3F5F9) y sus derivados tienen tinte azul, que sumado al azul de los datos y al azul claro de las pistas deja toda la página en un solo matiz. Regla: fondo claro con luminosidad sobre 95 % y saturación bajo 7 %; fondo oscuro con saturación bajo 20 % y luminosidad entre 10 % y 25 % (DW-B). Fondo liso y color solo en los elementos del dato (GAF-C).

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--tb-fondo` | #F4F5F6 | #14171C | Página |
| `--tb-superficie` | #FFFFFF | #1C2026 | Tarjeta |
| `--tb-borde` | #E3E5E8 | #2C313A | Filete entre cifras, divisores internos |
| `--tb-borde-fuerte` | #C9CDD3 | #414853 | Línea de sección, línea de base de las barras |
| `--tb-rejilla` | #E6E8EB | #2A2F37 | Líneas de cuadrícula de un gráfico |
| `--tb-texto` | #17212F | #E6E8EB | Títulos, cifras, rótulos de categoría (16.2 a 1) |
| `--tb-texto-suave` | #4A5361 | #B4BAC4 | Subtítulos, rótulo de cifra (7.8 a 1) |
| `--tb-texto-tenue` | #646C79 | #9AA3B2 | Base, notas, ejes (más de 4.5 a 1 sobre tarjeta y página) |

### Categórica (identidad)

Seis tonos en orden fijo. Salen de colores que el recetario ya usa (públicos y grupos de REC: #0B4F8C, #C8742B, #2A9D8F, #7B5BA6, #E9C46A, coral #CA5651), ajustados en luminosidad para pasar el validador.

| Orden | Tono | Claro | Oscuro | Tenue para zonas, claro | Tenue para zonas, oscuro |
|---|---|---|---|---|---|
| 1 | Azul | #1F5FA3 | #5489DA | #AAC2DC | #354F77 |
| 2 | Ocre | #C8742B | #C67A36 | #EACAAE | #69482D |
| 3 | Verde azulado | #2A9D8F | #2BAA80 | #AEDAD4 | #235E4E |
| 4 | Violeta | #7B5BA6 | #8F7AD6 | #CDC1DD | #504875 |
| 5 | Mostaza | #B0921A | #A69433 | #E1D6A8 | #5A542C |
| 6 | Coral | #BE4B4B | #D8627C | #E6BBBB | #713E4D |
| Residual | Gris | #A3A9B3 | #646C78 (era #5E6672, 2.8 a 1 sobre la tarjeta oscura; el 2026-11-27 pasó a 3.1 porque un tramo de dona lo usa) | | |

Resultado del validador del skill `dataviz` (`validate_palette.js`):

- Claro, sobre #FFFFFF: pasa las cinco pruebas. Peor par vecino con daltonismo ΔE 11.6 (objetivo 8 o más), con visión normal ΔE 19.1 (mínimo 15), los seis con contraste de 3 a 1 o más.
- Oscuro, sobre #14171C: pasa las cinco. Peor par con daltonismo ΔE 8.2, visión normal 19.1, contraste 3 a 1 o más.
- Los tres primeros (azul, ocre, verde azulado) pasan además la prueba de todos contra todos en los dos temas. Es el tope para mapas categóricos y dispersión, donde cualquier par puede quedar vecino.
- Un séptimo tono verde no pasó: junto al coral cae a ΔE 2.5 con deuteranopía, y además el verde ya significa "de acuerdo" en la escala del recetario. Por eso son seis.

Límites de uso: hasta cuatro series en barras agrupadas, apiladas o líneas (GAF-G); hasta seis tramos en una barra segmentada (DV). Lo que sobra se agrupa en "Otros", en el gris residual.

El tenue para zonas es el mismo tono mezclado al 38 % con la superficie: las áreas grandes llevan colores menos saturados y las marcas pequeñas los más saturados (DW-G).

### Secuencial (cantidad)

Un solo matiz, de claro a oscuro, que termina en el azul de marca del recetario (#081F5C). Sirve para mapas de cantidad y mapas de calor.

| Paso | Claro | Oscuro |
|---|---|---|
| 1 | #A3B3D3 | #4A6396 |
| 2 | #7D95C4 | #6584BC |
| 3 | #5273AD | #86A4DA |
| 4 | #2D4F8E | #ABC3EC |
| 5 | #081F5C | #D3E0F7 |
| Sin dato | #ECEDEF | #262B33 |

Pasa la prueba de rampa del validador (luminosidad monótona, saltos de 0.06 o más, un solo matiz). El paso 1 de hoy (#DBE8FF) da 1.2 a 1 contra el blanco y es el "azul claro" que se pierde; el nuevo llega a 2 a 1, el mínimo. En oscuro la rampa se invierte: más es más claro.

### Sin cambios, del recetario

Escala de acuerdo (#F4B183, #FFD965, #D9D9D9, #ADD493, #70AD47 y "Sin información" #BFBFBF), semáforo, y Sí y No. Un dato lleva el mismo color en el tablero y en la lámina.

## 3. Cuándo se usa el color

1. El color solo va en las marcas del dato: barras, tramos, áreas del mapa. El texto, las cifras y las leyendas van en tinta, nunca en el color de la serie (GAF-C; DV).
2. Dentro de un gráfico de una sola serie, todas las barras llevan el mismo tono. No se pinta cada barra de un color ni más oscuro la más alta: el largo ya lo dice (GAF-C: un solo color para categorías que no se agrupan; DV).
3. El tono de un gráfico de una serie lo da su sección. La primera sección del tablero toma el tono 1, la segunda el 2, y así en orden fijo; todos los bloques de una serie dentro de la sección comparten ese tono. Un tablero sin secciones va entero en el tono 1. Así los gráficos de temas distintos se distinguen de un vistazo, que es lo que Gonzalo valora de sus referencias, y el color sigue significando algo: el tema. Es una decisión propia: GAF-C y Few pedirían un solo color en todo el tablero. Ver decisión 1.
4. Una variable que ya tiene color propio en el estudio (un público, un grupo) lo conserva en todos los bloques y manda sobre el tono de sección (GAF-C: el mismo color para la misma variable; REC, paleta de actores).
5. Varias series en un gráfico: tonos categóricos en su orden, sin saltarse ninguno. El color sigue a la categoría, no a su posición: filtrar no repinta a las que quedan (DV).
6. "Otros", "No sabe" y "No responde" van al final y en el gris residual (REC, `categorias.residual`; DW-G: el gris es el color más importante).
7. Las cifras clave no llevan color. El verde y el rojo quedan para un indicador con umbral o una variación con sentido, siempre con su signo o flecha (DV; FEW: solo se colorea lo que pide atención).
8. No más de cuatro tonos categóricos a la vista en una pantalla. Si la página tiene más de cuatro secciones, se parte en páginas.

## 4. Pista de barra

No va. La barra sale de una línea de base a la izquierda (1 px, `--tb-borde-fuerte`) y termina donde termina el dato. La pista es tinta que no es dato (TUF), pinta toda la tarjeta de azul claro y hace que barras cortas y largas pesen lo mismo. Las tres referencias de Gonzalo usan barras sin pista.

- Grosor: 16 px, tope 20 px. Separación entre barras menor que el grosor (GAF-G).
- Extremo del dato redondeado 4 px; extremo de la base, recto (DV). El radio horizontal se divide por la escala del relleno para que el `scaleX` no lo aplaste.
- Escala: desde cero siempre (GAF-G; URB). El largo máximo corresponde al valor mayor del bloque.
- Rótulo de categoría a la izquierda, alineado a la izquierda, en horizontal (GAF-G). En una tarjeta de menos de 340 px el rótulo pasa encima de su barra para que la barra conserve el ancho.
- Excepción: un medidor de avance contra una meta sí lleva pista, porque la pista es la meta. Va en gris neutro (`--tb-borde`), no en azul.

## 5. Fondos y cajas

| Bloque | Marco |
|---|---|
| Gráfico, mapa, tabla | Tarjeta blanca sin borde, radio 10 px, sombra `0 1px 2px rgba(16,24,40,.05)`. En oscuro, sin sombra. |
| Fila de cifras | Una sola tarjeta con filetes verticales entre cifras. No una caja por cifra. |
| Cifra destacada | La misma tarjeta blanca. Ver sección 10. |
| Título de sección, texto, nota | Sin marco, sobre la página. |
| Leyenda | Nunca en caja (GAF-G). |

Regla: la tarjeta separa por contraste con la página, no por borde. Si la página fuera blanca, se separa con filetes y aire (referencia 2 de Gonzalo). Nada de fondos de color, bordes dobles, tramas ni sombras marcadas (GAF-G; FEW: lo que no añade significado al dato se quita).

## 6. Jerarquía tipográfica

La misma sans del sistema que usa la app; el recetario usa Arial en PPT y Word y no cambia. Las proporciones siguen las del recetario (título 24, pregunta 13, cifra destacada 34, base 10).

| Nivel | Tamaño y peso | Color | Hoy |
|---|---|---|---|
| Título del tablero | 26 px, 700 | texto | 21 px |
| Subtítulo del tablero | 14 px, 400 | texto suave | 13 px |
| Sección | 18 px, 600, con su línea de apoyo en la misma línea a 13 px tenue | texto | 21 px, 700 |
| Título de bloque | 16 px, 600 | texto | 13 px, 700 |
| Cifra clave | 34 px, 700, con su unidad a 15 px, 500 | texto | 28 px, 800 |
| Cifra destacada | 56 px, 700 | texto | variable |
| Rótulo de cifra | 12.5 px, 400, encima de la cifra | texto suave | debajo, centrado |
| Rótulo de categoría | 13 px, 400 | texto | 12 px |
| Cifra en la barra | 13 px, 600, cifras tabulares | texto | 12 px, 700 |
| Base y notas | 11.5 px, 400 | texto tenue | igual |

- Todo alineado a la izquierda, también las cifras clave. Hoy van centradas y cada bloque tiene un eje distinto.
- Tres pesos: 400, 600 y 700. El 800 sale.
- Cifras grandes con cifras proporcionales; tabulares solo donde se alinean en columna (DV).
- Hoy el título del tablero y el de sección miden lo mismo (21 px). Con 26, 18 y 14 los tres niveles se distinguen por tamaño.
- Mínimo 11.5 px. ONS-T pide 14 px en gráficos web sueltos, con 12 px como piso en múltiplos pequeños; el tablero es denso y se queda en 13 px para rótulos, 11.5 px solo para notas.

## 7. Espacios

Múltiplos de 4 px.

| Lugar | Valor | Hoy |
|---|---|---|
| Margen de la página | 32 px | 20 px |
| Entre tarjetas | 16 px | 12 px |
| Relleno de tarjeta | 20 px arriba, 24 px a los lados, 18 px abajo | 12 px y 16 px |
| Título de bloque a su contenido | 14 px | 4 px |
| Entre barras | 10 px | variable |
| Antes de una sección | 36 px | 12 px |
| Sección a sus bloques | 16 px | 12 px |

La jerarquía se lee por tamaño de cifra y por aire, no por cajas.

## 8. Líneas de cuadrícula y ejes

- Barras horizontales con su cifra al final: sin cuadrícula y sin eje de valores. La cifra directa los reemplaza (URB).
- Columnas, líneas y dispersión: líneas horizontales sólidas de 1 px en `--tb-rejilla`, cinco como mucho. Nunca punteadas (DV). Referencia: ONS-E usa #D9D9D9 a 1 px y GAF-C acepta ese gris para rejilla.
- Línea del cero: 1 px, `--tb-borde-fuerte` (ONS-E la pinta más oscura que el resto, #B3B3B3).
- Sin marcas de graduación en ejes de categoría (ONS-E). Sin eje vertical dibujado (GAF-G).
- Texto de ejes: 11.5 px, texto tenue. Miles con separador.
- Un solo eje por gráfico. Nunca doble escala (URB; DV).

## 9. Etiquetas de datos

- En la barra, solo el porcentaje: "45.5 %". Va pegado al extremo de la barra, no en una columna a la derecha (URB; DV).
- En el texto, en la leyenda con valores y al pasar el cursor, conteo y porcentaje juntos: "182 (45.5 %)".
- Decimal con punto, un decimal, espacio antes de "%".
- La base va en la nota del bloque: "Base: 400 casos."
- Dentro de un tramo de barra segmentada la cifra se escribe solo si cabe con holgura; si no cabe, queda en la leyenda. Nunca recortada (DV).
- Una leyenda con valores se arma como tabla: muestra de color, nombre, cifra a la derecha. Mismo orden que el gráfico (GAF-G). Un gráfico de una serie no lleva leyenda.
- Barras ordenadas de mayor a menor, salvo que la categoría tenga orden propio (edad, tiempo, escala) (GAF-G; FT, "Ranking").

## 10. Variante "destacado"

Sin fondo de color. El énfasis lo da el tamaño (FEW).

- La misma tarjeta blanca de los demás bloques.
- Cifra a 56 px, 700, en tinta, alineada a la izquierda.
- Debajo, una frase con conteo y porcentaje: "270 de 400 estudiantes viven en casa de sus padres o tutores."
- Opcional, tras un filete: hasta dos líneas de comparación (por grupo o contra la medición anterior). Una cifra sola dice poco: necesita contra qué compararse (FEW).
- Una sola cifra destacada por pantalla (DV).

## 11. Separador de sección

Título a 18 px, 600, con su línea de apoyo al lado en 13 px tenue, y debajo un filete de 1 px en `--tb-borde-fuerte` a todo el ancho. Sin caja, sin fondo, sin número. 36 px de aire encima y 16 px debajo.

## 12. Tema oscuro

- Neutros grises, no azul marino. El tema de hoy sale de mezclar #002457 con negro: página #001430 y tarjetas #001B41, con barras celestes encima. Es el mismo problema del tema claro, invertido.
- Se activa solo si el lector lo elige (DW-G).
- Los tonos de datos son pasos propios para el fondo oscuro, validados contra él, no una inversión automática (DV; DW-G: los azules y verdes oscuros pierden intensidad al convertirlos).
- Sin sombras. La tarjeta se separa por un paso de luminosidad (#14171C a #1C2026).
- La cifra escrita dentro de un tramo va en tinta oscura (#14171C).
- La secuencial se invierte: más es más claro.

## 13. Lienzo del editor frente a página publicada

| | Editor (Diseño) | Vista previa y publicado |
|---|---|---|
| Fondo | `--tb-fondo`, liso | `--tb-fondo`, liso |
| Cuadrícula | Solo mientras se arrastra o se redimensiona un bloque, en puntos o líneas de `--tb-rejilla` | Nunca |
| Selección | Contorno de 2 px en el acento del módulo (#4A6EB6) | No aplica |
| Bloques | Idénticos al publicado | |

Hoy la cuadrícula azulada del fondo de la app (`theme.css`, líneas 588 y 589) queda detrás del tablero también en la Vista previa. Es estructura de edición y no debe verse al leer (FEW; TUF).

## 14. Elección de gráfico

No cambia con este manual, pero conviene fijarlo (FT; DV):

- Orden o magnitud de categorías: barras horizontales ordenadas.
- Parte de un todo con seis partes o menos: barra segmentada con leyenda de valores. La dona solo con cuatro o cinco partes de tamaños claramente distintos (GAF-G).
- Una sola cifra: bloque de cifra, no un gráfico de una barra.
- Territorio: mapa solo si el patrón geográfico importa; si no, barras por zona.
