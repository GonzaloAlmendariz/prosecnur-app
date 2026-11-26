# Diseño: menú de una opción y tarjeta de diferencias en los recorridos

Tipo: Diseño de funcionalidad
Estado: En curso
Fecha: 2026-11-23
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 1, 2026-11-23. En diseño, sin construir en la app. Prototipo navegable en `<prototipos locales>/revamp-recorridos/artefacto.html` (no versionado; un solo archivo que se abre sin servidor). Amplía la sección "Responder en vivo" de `diseno-recorridos-escenas-2026-11-22.md`.

## Pedido

Dictado por Gonzalo el 2026-11-23:

- "Y sobre lo que hablamos de poder coger un gráfico y poder ver una tarjeta de diferencia (como las tarjetas de significancia), que la distribución se acomode elegantemente y podamos resolver una duda en el mismo escenario de una forma elegante, como hacerle click a una alternativa o su barra o segmento."
- "Que abra un pop up profesional como tipo navaja suiza y que te permita escoger."
- "Toma en cuenta de que me refiero a los recorridos, cuando estemos en una lámina y queramos comparar."

## Menú de una opción

Aparece en Presentar, sobre una escena con gráficos, al pulsar una opción:

| Gráfico | Qué se pulsa |
|---|---|
| Barras | El rótulo de la alternativa, su barra o su cifra |
| Dona | El segmento o su entrada de la leyenda |
| Escala apilada | El tramo de una opción dentro de un grupo |
| Lista de distritos | La fila del distrito (el menú va sin "Comparar por") |
| Tabla | Una celda, con su fila y su columna. El estudio sintético del prototipo no tiene tablas, así que no está prototipada |

Se abre con clic, con un toque o con el teclado: cada rótulo de opción es un botón que recibe el foco con Tab, y Enter, Espacio, la tecla de menú o Mayús+F10 lo abren. Dentro del menú, las flechas recorren las acciones, Enter elige y Esc cierra y devuelve el foco a la opción.

El menú va pegado a la opción, con una flecha que apunta al punto pulsado. Se coloca debajo; si no cabe, encima, a la derecha o a la izquierda, el primer lado donde entra completo sin salir del escenario. Si no entra completo en ninguno, toma el lado vertical con más sitio y su lista se desplaza dentro del menú. Nunca tapa la opción pulsada. Va a tamaño de interfaz, no a escala de lámina: se lee igual a 1024x600 que en pantalla completa. Mientras está abierto, la opción pulsada queda marcada en su gráfico.

Antes, el clic en una opción filtraba los demás gráficos sin preguntar. Ahora el clic abre el menú y filtrar es una de sus acciones.

### Acciones

En este orden. Arriba va la cabecera con la opción, su cifra en el gráfico y la pregunta.

| Acción | Qué pasa en la escena |
|---|---|
| Comparar por: Sexo, Nivel educativo, Distrito, Situación laboral | Fichas en la parte alta del menú. Abre la tarjeta de diferencias con esa respuesta partida por ese grupo. No se ofrece la pregunta de la propia opción. En la escala apilada, su propio grupo (nivel educativo) va primero |
| Con el total | Abre la tarjeta con los grupos de todos los cruces que se apartan del resto |
| Con otra respuesta | Lista las demás opciones de la pregunta; al elegir una, la tarjeta pone las dos respuestas lado a lado por grupo |
| Filtrar los demás gráficos | Lo que antes hacía el clic: los demás gráficos pasan a mostrar solo a quienes dieron esa respuesta. Si ya está, la acción es "Quitar el filtro" |
| Resaltar | La opción queda marcada y las demás atenuadas en ese gráfico. Si ya está, "Quitar el resaltado" |
| Traer un gráfico | Lista los gráficos que no están en la escena; el elegido entra con el vuelo de siempre |
| Ver la base | Base del gráfico, casos de la opción con su porcentaje, por ejemplo "608 (47.4 %)", y el filtro vigente |
| Guardar como escena | Solo fuera del guion. Guarda lo que se ve, tarjeta incluida, como escena nueva después de la actual |

Una acción que no aplica se ve apagada y dice la causa al pasar el puntero:

- "Con dos filtros no cabe otra pregunta.": tope de dos preguntas por cifra (ADR 0151, sección 7). Cuenta los filtros de la escena sin el de la propia pregunta ni el del grupo, más el grupo. Si ningún grupo cabe, la causa se escribe bajo las fichas.
- "La escena ya tiene ese filtro.": el filtro viene del guion.
- "La escena ya tiene cuatro gráficos."

## Tarjeta de diferencias

### Qué compara

Una respuesta (pregunta y opción) en cada grupo de un cruce, cada grupo frente al resto de los casos. Es la prueba de las tarjetas de diferencias de las láminas (ADR 0129), con la regla del estudio (ADR 0128): la misma evaluación forzada a "frente al resto". En el prototipo, que es un estudio sin conglomerado, la regla es la que el motor propone en ese caso: prueba z de diferencia de proporciones con la proporción combinada en el error estándar, corrección de Bonferroni dentro de la fila, p < 0.05, base mínima de 30 casos por grupo y al menos 10 puntos de diferencia. Un grupo en 0 % o 100 % queda fuera de la prueba, como en las tablas. El prototipo la calcula en el navegador sobre sus microdatos; en la app la calcula el motor.

La pregunta no responde a su propio filtro ni al del grupo por el que se parte: comparar por distrito con un filtro de distrito muestra los seis distritos.

### Qué muestra

| Parte | Contenido |
|---|---|
| Cabecera | "Diferencias por sexo" (o "Diferencias con el total"), el nombre de la opción y la pregunta. Botón para cerrar |
| Fichas | Con el total, Sexo, Nivel educativo, Distrito, Situación laboral: cambian el grupo sin cerrar la tarjeta. Debajo, "Con otra respuesta" con la lista de opciones |
| Total | La cifra de la opción en el total, en gris, con su base |
| Una fila por grupo | En una línea: nombre y base entre paréntesis, la barra con una raya en el valor del total, la cifra de la opción, la diferencia con el resto en puntos ("+25 pts") y la marca |
| Marca | Triángulo hacia arriba (mayor que el resto) o hacia abajo en una pastilla; la frágil, con contorno punteado, como la cápsula de las láminas |
| Nota | La clave de la marca, el método y, si hace falta, la línea de grupos chicos |

### Textos por caso

Son los del motor (`graficos_significancia_textos.R` y `graficos_tarjetas_sin_diferencias.R`), con las cifras en el formato del escenario (un decimal y espacio antes de %).

| Caso | Lo que dice la tarjeta |
|---|---|
| Con diferencias | Marca en los grupos que difieren y la nota "Mayor o menor que el resto de los grupos: diferencia significativa y de al menos 10 puntos. Prueba z, p < 0.05 con corrección de Bonferroni." Con alguna frágil, además "Frágil: igual, con p ajustado entre 0.01 y 0.05." |
| Sin diferencias | Todos los grupos sin marca y "Ninguna diferencia entre grupos es significativa: el 57.0 % de Hombre y el 54.8 % de Mujer no se distinguen con esta muestra. Prueba z, p < 0.05 con corrección de Bonferroni." Si alguna es significativa pero no llega a 10 puntos, además "Hay diferencias bajo el umbral: no se marcan." |
| Base que no alcanza | El grupo sigue a la vista como referencia, con su cifra en gris, la barra rayada y "n = 15, no se compara". La nota añade "Los grupos con menos de 30 casos se muestran como referencia y no se comparan." Los grupos sin casos no se muestran |
| Con el total | El total y, por cada cruce con diferencias, los grupos que se apartan del resto (con dos grupos, los dos). Sin ninguna, "Sin diferencias por sexo, nivel educativo, distrito ni situación laboral." |
| Con otra respuesta | Dos barras por grupo, sin marcas, y "Entre las dos respuestas no se marcan diferencias: las dieron las mismas personas y la prueba exige grupos independientes." Este texto es nuevo: el motor tiene el motivo de abstención de preguntas dependientes, no el de dos opciones de la misma pregunta |

### Cómo se cierra

Con su botón de cerrar, con Esc, con "Volver al guion" o al pasar a otra escena. Esc va por capas: primero cierra el menú, después la tarjeta y después vuelve al guion. Al cerrar la tarjeta, el foco vuelve a la opción que se estaba comparando.

## Cómo se reacomoda la escena

La tarjeta ocupa una columna a la derecha de la zona de evidencia, del 38 % de su ancho (432 px de lámina). Los gráficos se recomponen en lo que queda, con la misma regla de composición de siempre. Mientras la tarjeta está abierta se retiran la columna de texto (cifra destacada, apoyo, cita) y las anotaciones de los gráficos, que vuelven al cerrarla:

| Gráficos en la escena | Con la tarjeta |
|---|---|
| 1 | El gráfico toma todo el ancho que queda |
| 2 | Lado a lado |
| 3 | Uno principal y dos secundarios |
| 4 | Dos por dos |
| Vista general de la página | La página se reduce hasta caber en lo que queda |

La tarjeta busca la letra más grande con la que cabe en el alto de la zona (de 18 a 11 px de lámina; con dos grupos sale a 18, con seis distritos a 14.5) y se alinea arriba con los gráficos. Entra desde la derecha con el mismo vuelo con que entra un gráfico traído, mientras los gráficos se desplazan y cambian de tamaño a su nuevo lugar (560 ms, una sola curva). Con el movimiento reducido del sistema, todo aparece en su sitio sin animación.

A 1024x600 el escenario mide la mitad que la lámina (escala 0.54 en el prototipo, 693 por 390 px): la tarjeta se lee al tamaño de los gráficos de al lado y sus fichas quedan pequeñas. Por eso las fichas del menú, que va a tamaño de interfaz, hacen lo mismo que las de la tarjeta. El menú completo mide unos 366 px de alto, así que a ese tamaño casi nunca entra entero: se abre con "Comparar por" a la vista, la lista se desplaza y su borde inferior se desvanece para que se note que sigue.

## Convivencia con lo que ya existe

- **Preguntar.** El buscador sigue igual y suma "Cerrar la tarjeta de diferencias" y "Quitar el resaltado en" un gráfico cuando corresponde. El menú y el buscador no se abren a la vez.
- **Volver al guion.** Descarta todo lo hecho en vivo, tarjeta y resaltados incluidos. Una tarjeta abierta cuenta como "Fuera del guion".
- **Guardar como escena.** Guarda la tarjeta con su grupo y su otra respuesta, si la hay. La escena guardada se ve igual en la rejilla, en Armar y en Leer.
- **Titular.** Fuera del guion el titular nombra los gráficos que se ven, como ya hacía; la tarjeta lleva su propio título.
- **Reproducción automática.** Se detiene mientras la escena está fuera del guion.

## Qué llega al tablero publicado

El visor publicado no tiene modo en vivo (ADR 0151, enmienda del 2026-11-23): ni menú ni tarjeta que se abra al pulsar. Llega solo lo que el paquete trae: una escena guardada con tarjeta viaja con el resultado que el motor calculó al publicar, para el grupo con que se guardó. En el visor, las fichas de la tarjeta se ven pero no cambian el grupo, salvo que se decida precalcular los demás (decisión 5).

## Qué hay que pedirle al motor

1. **Una consulta de diferencias en `POST /api/dashboard/tablero/resolver`.** Entrada: la variable y el código de la opción, el grupo (`por`: una variable de corte o `"total"`), el corte de la escena y, opcionalmente, otra opción. Usa la regla guardada del estudio (`graficos_config$significancia`) con `.sig_evaluar` y `.sig_veredictos` forzados a frente al resto, como `.tarjetas_evaluar_cruce`. Un corte en vivo no es parte de la familia de Benjamini-Hochberg: su p se ajusta contra la familia por interpolación, como las láminas filtradas.
2. **Forma del resultado**, en la línea de `ResultadoDiferencias` de `graficosDiferencias.ts`:

   ```json
   { "estado": "con_marcas|ninguna|abstencion|sin_prueba|error",
     "variable": "laboral", "codigo": "1", "por": "nivel", "corte": [],
     "total": { "valor": 47.4, "base": 1283 },
     "grupos": [{ "codigo": "3", "etiqueta": "Superior", "base": 387, "valor": 86.8, "resto": 30.3,
                  "dif": 56.5, "p": 3.8e-77, "p_ajustado": 1.1e-76,
                  "veredicto": "marcada|fragil|bajo_umbral|no_significativa|no_comparable",
                  "motivo": null }],
     "partes": [],
     "nota": ["…"], "motivo": null, "error": null }
   ```

   `partes` trae un bloque por cruce en "con el total". `nota` viene armada desde `graficos_significancia_textos.R`, para que la tarjeta no componga textos propios. `base` de cada grupo es en casos sin ponderar, la misma definición que la base de cada grupo de la enmienda del 2026-11-23 (segunda).
3. **Un motivo de abstención nuevo** para dos opciones de la misma pregunta, con su texto en `graficos_significancia_textos.R`.
4. **El mínimo de casos y el modo estricto.** En modo aviso (P20) la tarjeta muestra todo y marca los grupos chicos. En modo estricto, un grupo bajo el mínimo no publica su cifra y la tarjeta lo dice.
5. **El paquete.** Las escenas guardadas con tarjeta suman su resultado a `datos/_recorridos/<recorrido>/`, con la lista cerrada y el detector de datos personales de siempre.

## Decisiones para el dueño

| Decisión | Opciones | Qué hace el prototipo |
|---|---|---|
| 1. Qué hace el clic en una opción | (a) Abre el menú y filtrar es una acción. (b) Filtra como antes y el menú se abre con clic derecho o pulsación larga | (a) |
| 2. Qué grupos ofrece "Comparar por" | (a) Los cortes declarados del tablero. (b) Las variables de cruce de Analítica. (c) Toda pregunta de respuesta única | Cuatro fijos del estudio sintético; en la app, (a) se alinea con el tablero publicado |
| 3. Qué es "Con el total" | (a) Cada grupo de cada cruce frente al resto, como las tarjetas de las láminas. (b) Con un filtro puesto, el grupo filtrado frente al resto del estudio | (a); (b) ya lo da "Comparar por" con la variable del filtro |
| 4. "Con otra respuesta" | (a) Lado a lado, sin prueba, con la nota de abstención. (b) Pedir al motor una prueba para dos proporciones de las mismas personas | (a) |
| 5. La tarjeta en el tablero publicado | (a) Fija en el grupo guardado. (b) Con los demás grupos precalculados, para cambiarlos en el visor. (c) No viaja | (a) |
| 6. Casos de la opción en "Ver la base" | (a) Siempre en Presentar, que es la app. (b) Solo con "mostrar casos" activado, como en el tablero | (a) |
| 7. Diferencia en puntos en cada fila | (a) Se muestra, con el encabezado "Frente al resto". (b) Solo la marca, como en las tarjetas de las láminas | (a) |
