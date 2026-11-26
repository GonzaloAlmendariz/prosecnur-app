# Diseño: recorridos por escenas

Tipo: Diseño de funcionalidad
Estado: En curso
Fecha: 2026-11-22
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 2, 2026-11-22. En diseño, sin construir en la app. Prototipo publicado: https://claude.ai/artifact/4aoKSspZ2AVJNmZX3c4Csm. El prototipo navegable vive en `<prototipos locales>/revamp-recorridos/` (no versionado).

## Pedido

Dictado por Gonzalo el 2026-11-22:

- "Los recorridos deben funcionar como una especie de Prezi donde va mostrando partes del dashboard pero en forma de presentación profesional."
- "Debe estar bien pensado porque puede mostrar varios gráficos al mismo tiempo también, debe ser capaz de introducir gráficos, elementos visuales, texto elegante."
- "Debes detenerte un momento y pensar la mejor forma de poder mostrar todo ello de la forma más profesional."

## Para quién

- Quien presenta resultados en una sala o por videollamada, con el tablero proyectado.
- Quien abre el tablero publicado y lo lee solo, sin nadie que explique.

## Principios

1. **Una afirmación por escena.** El titular dice el hallazgo en una frase. Debajo va la evidencia (gráficos del tablero), el énfasis (qué mirar) y la base de la cifra.
2. **El tablero es el lugar.** La escena muestra bloques reales, con sus cifras vivas. Desde cualquier escena, "Explorar el tablero" deja al público en ese mismo estado y permite volver.
3. **El movimiento orienta.** Un bloque que sigue en la escena siguiente se desplaza; uno nuevo llega desde el lado en que está en la página. Nada gira ni rebota.
4. **Marco constante.** Titular, evidencia, pie con la base, número de escena y logo ocupan siempre el mismo sitio. Es el patrón del recorrido.
5. **Pocas piezas y estilos cerrados.** Cinco estilos de texto, una paleta (la del tablero) y un acento. No hay tipografías ni colores libres.
6. **Todo se imprime.** Cada escena tiene una forma fija para PDF y para la lectura sin movimiento.

## Qué es una escena

| Parte | Qué guarda | Ejemplo |
|---|---|---|
| Encuadre | Qué se muestra del tablero: un bloque, hasta cuatro bloques, una página entera o nada | Los bloques "Sexo" y "Situación laboral" de la página Panorama |
| Composición | Cómo se reparten en la pantalla los bloques encuadrados y cuál es el principal | Uno grande a la izquierda y dos chicos a la derecha |
| Capa de presentación | Lo que el recorrido añade: titular, texto de apoyo, cifra destacada, cita, anotaciones, imagen, formas y gráficos propios | Titular, una llave sobre dos barras y la cifra 58 % |
| Estado | Filtro y opción resaltada con que se leen los bloques | Distrito: San Juan de Lurigancho; resaltada "De acuerdo" |
| Movimiento | Cómo se llega a la escena y si sus piezas entran una por una | Viaje desde la escena anterior, titular primero |
| Nota del expositor | Texto que solo ve quien presenta; no se publica | |

Una escena sin encuadre es la lámina de hoy (portada, separador, cita, cierre con ficha técnica).

Un **gráfico propio** es un bloque que vive en el recorrido y no en una página. Se arma con las mismas casillas del editor: Pregunta, Comparar por y Filtro.

Una **cifra destacada** se toma de una opción de un bloque: muestra su porcentaje y su base, y cambia con el filtro de la escena. Una **anotación** se ancla a una opción por su código, no a un punto de la pantalla, así que sobrevive al cambio de tamaño y de filtro.

## Composición según cuántos gráficos

| Gráficos | Reparto de partida | Alternativas |
|---|---|---|
| 1 | Gráfico a dos tercios, texto a un tercio | Gráfico a todo el ancho con el titular arriba |
| 2 | Lado a lado | Uno sobre otro; principal y secundario |
| 3 | Uno principal y dos secundarios | Tres en fila |
| 4 | Dos por dos | Uno principal y tres en columna |
| Más de 4 | Vista general de la página, con los elegidos encendidos y el resto atenuado | |

Cada bloque se vuelve a dibujar al tamaño que le toca, con la presentación de lámina (letra mayor, sin los controles del tablero). La matriz de robustez de los bloques (`tablero/arnes/`) es la que garantiza que cualquier tipo se vea bien en cualquier lugar de una composición.

El mismo bloque en dos estados (dos distritos, dos mediciones) es una composición más: comparación.

## Movimiento

- **Misma página, otro encuadre.** Los bloques que siguen se desplazan y cambian de tamaño. Los que salen se desvanecen. Los que entran llegan desde el lado en que están en la página.
- **Mismo encuadre, otro estado.** La cámara no se mueve. Las barras van del valor anterior al nuevo y las cifras cuentan. Sirve para "en el total es 47 %; entre las mujeres sube a 58 %".
- **Otra página.** Vista general breve de la página nueva y entrada a su primer encuadre, o un fundido.
- **Escena sin encuadre.** Fundido.
- **Ritmo.** De 450 a 600 ms, una sola curva de aceleración para todo. Las piezas que entran por partes lo hacen con 60 ms de diferencia. Con el movimiento reducido del sistema, todo es fundido.
- **Mapa del tablero.** Una miniatura de la página que marca qué bloques están en escena. Se muestra a pedido.

## Responder en vivo

Dictado por Gonzalo el 2026-11-22: "lo que en realidad es groundbreaking es la capacidad de decir, este es el gráfico, pero si quieres lo filtramos por esto en tiempo real, lo conectamos con esto otro. Mostrar el resultado, pero a su vez poder responder preguntas en el momento, mientras hacemos la presentación."

Durante la presentación, sobre la escena que está en pantalla y sin salir a otra vista:

| Acción | Cómo | Qué pasa en la escena |
|---|---|---|
| Filtrar | Buscador ("Preguntar", tecla P): se escribe "mujer" y se elige "Sexo: Mujer" | Las barras van del valor anterior al nuevo, la base cambia y una ficha junto a la página dice el filtro |
| Comparar por otra pregunta | Buscador: "Comparar por nivel educativo" | Cada opción pasa a tener una barra por grupo, con la base de cada grupo en la leyenda |
| Traer otro gráfico | Buscador: "Traer un gráfico" y la pregunta | La escena se recompone (de uno a dos, de dos a tres) con el mismo vuelo |
| Conectar gráficos | Clic en una opción de un gráfico | Los demás gráficos de la escena pasan a mostrar solo a quienes dieron esa respuesta; el gráfico pulsado no se filtra a sí mismo y resalta la opción |

Reglas:

- **No toca el guion.** "Volver al guion" (Esc) deja la escena como estaba. Pasar a otra escena también descarta lo hecho en vivo.
- **Guardar como escena.** La respuesta se puede guardar como escena nueva, después de la actual.
- **El titular deja de afirmar.** Fuera del guion el titular de la escena ya no vale, porque habla de otras cifras: pasa a nombrar lo que se ve ("Situación laboral") y el texto de apoyo se retira.
- **La base siempre a la vista.** El pie da la base del filtro. Si los gráficos de la escena no comparten base, las nombra una por una. Con menos de 30 casos añade "Base pequeña".
- **Lo que se puede preguntar.** En la app, cualquier filtro y cualquier cruce de dos preguntas, porque el motor calcula en el momento. En el tablero publicado, solo los filtros y cruces que el paquete trae calculados; el buscador ofrece solo esos.

## Cómo se arma

Dos entradas:

- **Desde Diseño o Vista previa.** Con uno o varios bloques elegidos y el filtro puesto, "Grabar escena" crea la escena al final del recorrido.
- **Desde Recorridos.** Guion a la izquierda (una miniatura por escena, se reordenan arrastrando), escenario al centro y panel a la derecha.

Grupos del panel: Encuadre (elegir bloques sobre la página), Composición, Texto, Elementos, Estado, Movimiento y Nota del expositor.

En el escenario los elementos se ajustan a guías y respetan un margen seguro. Un texto que no cabe en su lugar se reduce por escalones y, si aun así no cabe, lo avisa en el editor.

## Cómo se presenta y se lee

- **Presentar.** Pantalla completa, teclado, vista del expositor con la nota y la escena siguiente, reproducción automática.
- **Rejilla de escenas.** Todas las escenas a la vista para saltar a una.
- **Explorar y volver.** Desde una escena se pasa al tablero en ese estado; al volver se retoma la escena.
- **Lectura.** Para quien lee solo: el escenario queda fijo y el texto avanza al desplazarse; cada párrafo cambia la escena.
- **PDF.** Una página por escena, con las piezas ya en su sitio.
- **Tablero publicado.** Todo lo anterior salvo la nota del expositor.

## Qué cambia en el documento del tablero

Hoy una lámina (`Paso`) guarda un bloque (`foco`), un segundo para comparar (`foco_b`), una maqueta, su filtro, titular, apoyo, anotaciones y transición.

La escena necesita además:

- Varios bloques encuadrados (hasta cuatro) y cuál es el principal.
- La composición elegida.
- Una lista de elementos de la capa de presentación, cada uno con su tipo y su lugar.
- Los gráficos propios del recorrido.

Una lámina de hoy se lee como una escena con un bloque y la composición que corresponde a su maqueta: ningún recorrido guardado se pierde.

El motor valida las referencias de cada escena y el paquete publicado calcula sus cifras, también las de los gráficos propios. Es un cambio del formato del documento: pasa por revisión de contratos y sube su revisión.

## Decisiones que se resuelven con el prototipo

| Decisión | Opciones | Preferida |
|---|---|---|
| Cómo viaja la cámara | Vuelo con reacomodo (los bloques se mueven y se redibujan a su tamaño), acercamiento real (la página entera se amplía, como en Prezi) o fundido | Decidido por Gonzalo el 2026-11-22: vuelo con reacomodo. El fundido queda como opción por escena y el acercamiento real no se ofrece |
| Mapa del tablero | Siempre a la vista, a pedido o solo en la vista general | A pedido |
| Lugar de los elementos | Solo en los lugares de la composición, o también libres sobre guías | Lugares de la composición, con una capa libre para imagen y formas |

## Fuera del primer corte

Exportar el recorrido a PPT, narración grabada y comentarios del público.
