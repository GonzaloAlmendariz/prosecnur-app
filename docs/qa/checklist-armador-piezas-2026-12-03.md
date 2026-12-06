# Checklist: armador por piezas de Restricciones y Cálculos (2026-12-03)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-03
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Prototipo: `revamp-armador-piezas/index.html`, en la carpeta temporal del repo, que no se versiona (server "Prototipo armador por piezas (8964)" en `.claude/launch.json`). Implementación en la app: `frontend/src/features/xlsformEditor/` (pestañas Restricciones y Cálculos), pendiente de aprobación del prototipo.

Estados: hecho en prototipo, pendiente, bloqueado. Solo Gonzalo da un ítem por terminado.

**Brújula (Gonzalo, 2026-12-03, "precisamente esa es la brújula"):** 1) queda escrito en el lienzo como frases que se leen, no en una tabla o ventana escondida; 2) el analista decide cada pieza, nada viene preparado; 3) lo que se agrupa se arma con las mismas piezas. Al implementar en la app, va con un contrato que impida reintroducir sugerencias o presets en el armador (tercera vez que aparece la lección).

| # | Indicación de Gonzalo | Dónde vive | Estado |
|---|---|---|---|
| 1 | Revamp estético y funcional completo de Restricciones, con prototipo antes de aplicar | prototipo | hecho en prototipo |
| 2 | Cálculos tiene el mismo problema: hecho para quien sabe XLSForm; armar por piezas tipo Scratch con conectores y enunciados | prototipo | hecho en prototipo |
| 3 | La prueba no es el foco; el foco es armar | prototipo: ajustes y prueba al pie | hecho en prototipo |
| 4 | Colores suaves, vidrio, minimalismo creativo y elegante de la marca | prototipo: tokens `--pulso-*`, tintes y vidrio | hecho en prototipo |
| 5 | Desplegables de la app (no los del navegador), animaciones elegantes, arrastrar y soltar, simetría y márgenes | prototipo: `.dd` y `.menu`, `ARR`, escala 4 a 24 | hecho en prototipo |
| 6 | Ícono combinado para una restricción condicionada | prototipo: `ICO.condicionada` | hecho en prototipo |
| 7 | Sin flechas de número: controles visuales (deslizador, etc.) | prototipo: cifra arrastrable, barra de rango, puntos | hecho en prototipo |
| 8 | Loop de 13:00 a 14:15 sin consultas | encargo del loop en el scratchpad | hecho (cerrado 14:09) |
| 9 | El rompecabezas debe dejar claro qué va antes y después | prototipo: requisito con muesca y lengüeta, puntos "+" de borde | hecho en prototipo |
| 10 | Usar todo el ancho, sin vacío en el medio | prototipo: lienzo a todo el ancho | hecho en prototipo |
| 11 | Esquinas y encajes bien resueltos, sin espacio que no se explica | prototipo: siluetas SVG | hecho en prototipo |
| 12 | Que se note qué forma tiene cada pieza y por qué encaja; bloques más altos; "+ condición" fácil de perder | prototipo: valor, condición, requisito, C, fantasma | hecho en prototipo |
| 13 | Detalle: × centrada, bordes y geometría finos | prototipo | hecho en prototipo |
| 14 | El foco en el enunciado (label), no en el nombre; ícono por tipo; rótulos y opciones largas | prototipo: `dd--preg`, `tipoIco` | hecho en prototipo |
| 15 | La prueba al final y buen ancho para el armado | prototipo | hecho en prototipo |
| 16 | Aire junto a la punta del hexágono | prototipo: 30 px a cada lado | hecho en prototipo |
| 17 | "vale" no se entiende ("¿es igual a?") | prototipo: "el resultado es"; no se usa "es igual a" porque ya es la comparación | hecho en prototipo, Gonzalo decide la frase |
| 18 | Línea punteada que no sigue la forma | prototipo: fantasma sin muesca, punteado por largo real | hecho en prototipo |
| 19 | Paleta más avanzada y mejor vista | prototipo: miniaturas reales, buscador, "Para esta pregunta", preguntas como piezas | hecho en prototipo |
| 20 | Al pulsar "y" cambiaba a "o" sin aviso y aparecía un bloque nuevo | prototipo: conector de solo lectura; "alguna o todas" en la cabecera de la C | hecho en prototipo |
| 21 | "en la vuelta donde" no se entiende | prototipo: "¿Cuántos años cumplidos tiene? en la vuelta de Miembros del hogar en que …" y XLSForm `/data/miembros[parentesco = 1]/edad_m` | hecho en prototipo |
| 22 | Pasada completa: ¿se pueden armar todas las condiciones posibles? | prototipo: tabla de cobertura abajo | hecho en prototipo, con dos faltantes anotados |
| 23 | Pasada de lenguaje | prototipo: textos de piezas y paleta reescritos (lista abajo) | hecho en prototipo |
| 24 | Pasada de accesibilidad; que un analista nuevo empiece desde cero y sepa qué hacer | prototipo: lista abajo | hecho en prototipo |
| 25 | Nada preparado: que el analista piense ("Las más usadas" y los atajos de "Para empezar" no van) | prototipo: sin sugeridas en la paleta ni atajos en el lienzo vacío | hecho en prototipo |
| 26 | La paleta de la derecha tiene que ser minimalista; las miniaturas con huecos la recargaban | prototipo: una ficha de una línea por pieza, buscador discreto, preguntas como filas | hecho en prototipo |
| 27 | La parte de abajo de la "U" se veía rara | prototipo: radios de la boca limitados a la mitad de su alto (el trazo se doblaba) | hecho en prototipo |
| 28 | "Según el caso" y "se cumple alguna" parecían lo mismo; el grupo de condiciones debería ser un rombo | prototipo: grupo de condiciones = hexágono grande con condiciones adentro; "según el caso" = marco redondeado de valor | hecho en prototipo |
| 29 | ¿Las preguntas del formulario no deberían tener su propia forma? | prototipo: siguen en píldora (son valores y entran en huecos redondos), con ficha propia: borde del color del tipo e ícono en círculo lleno; "la respuesta" usa la misma ficha | hecho en prototipo |
| 30 | Cálculos con las categorías: contar cuántas veces se respondió "De acuerdo" o "Muy de acuerdo"; puntaje promedio de 4 preguntas de escala | prototipo: piezas "una pregunta es tal opción", "cuántas preguntas tienen tal opción", "el promedio de varias preguntas", "la suma de varias preguntas", con selector de varias; ejemplos `acuerdo_total` e `indice_confianza` | hecho en prototipo |
| 31 | Puntaje por opción definido por el analista (Muy de acuerdo 2, Ni de acuerdo ni en desacuerdo 0, Muy en desacuerdo −2) en lugar del código | prototipo: resuelto con las equivalencias del ítem 33 (la tabla de puntajes se retiró) | hecho en prototipo |
| 32 | Mediana de varias preguntas | XLSForm no ordena valores: exacta solo con 3 preguntas (suma − mayor − menor) o 4 ((suma − mayor − menor) / 2) y todas respondidas; en general corresponde a Procesamiento | descartado por Gonzalo ("Mediana olvídate") |
| 33 | En lugar de una tabla de puntajes: "Si {pregunta} es {categoría X} entonces equivale a {1}; y si es {categoría Y} equivale a {−1}" | prototipo: piezas "el promedio de", "la suma de" y "lo que equivale", con una fila por equivalencia (varias categorías por fila), "+ Agregar equivalencia" y "las demás respuestas: no cuentan o valen 0"; reemplazan la tabla de puntajes y la pieza de contar | hecho en prototipo |
| 34 | No sugerir texto en el mensaje ("Usar …") | prototipo: el campo de mensaje queda vacío para que lo escriba el analista | hecho en prototipo |
| 35 | Revisar todo con la brújula | prototipo: formato sin galería, armado siempre por partes en el lienzo; "Se exige solo cuando" como bloque en el lienzo en lugar del interruptor de abajo; al quitarlo se borra (no queda escondido) | hecho en prototipo |
| 36 | La pestaña "Resultado de …" no encajaba con lo de abajo; desalineado | prototipo: pestaña sin lengüeta unida al marco del resultado, esquina recta y borde continuo | hecho en prototipo |
| 37 | Evaluación final: ¿se puede armar una condición desde cero? | prototipo: recorrido de 7 casos solo con clics (tabla abajo); se corrigieron 6 trabas encontradas | hecho en prototipo; la prueba con una persona nueva la descartó Gonzalo |
| 38 | 25 pruebas más, con igual o mayor rigor | prototipo: `revamp-armador-piezas/pruebas.js` (abajo) | hecho: 25 de 25 tras corregir un defecto real |
| 39 | Errores de formato: las partes de la forma se salían del hexágono | prototipo: una parte por línea dentro de la condición | hecho en prototipo |
| 40 | Accesibilidad e intuición: desplegables, ventanas que no se mostraban bien, recorrido natural | prototipo: auditoría de 33 ventanas (abajo) y cambios de uso | hecho en prototipo; la prueba con una persona nueva la descartó Gonzalo |
| 41 | Restricciones clásicas de campo: si marca "No sabe" o "No opina" no puede marcar el resto, y otras que siempre ocurren | prototipo: "no se marcan junto con otras" acepta varias opciones; nuevas "marca exactamente N", "la respuesta es distinta de [preguntas]" (rankings) y "la respuesta es igual a la suma de [preguntas]"; pruebas 26 a 30 | hecho en prototipo; batería 30 de 30 |
| 42 | Cálculos clásicos de campo, no necesariamente los más fáciles | prototipo: nuevas "la suma de" y "el promedio de" con un valor por fila (cada fila con su propio "lo que equivale": ítems invertidos y puntaje de conocimientos), "cuántas vueltas de [repetición] cumplen", "los minutos entre", y cifras con decimales al escribir; pruebas 31 a 42 | hecho en prototipo; batería 42 de 42 |
| 43 | Aritmética en el lector de edición de la app | `logic/parse.ts` y `logic/serialize.ts`: `+ - * div mod` y `..` en modo de edición, con paréntesis solo donde la precedencia los pide; commit cbec5e6d4 | hecho en la app; el verificador rechazó el primer commit (ver ítem 45) |
| 44 | Rutas con filtro de repetición (`/data/miembros[parentesco = 1]/edad_m`) | `logic/parse.ts`: el lector las aprende (`@ruta`, nombres sueltos solo dentro del filtro); commit cbec5e6d4 | hecho en la app |
| 45 | Hallazgo del verificador: una comparación dentro de una suma perdía sus paréntesis (`(${a} = 1) + (${b} = 1)` salía como `${a} = 1 + ${b} = 1`) | `logic/serialize.ts`: la comparación se parentiza dentro de aritmética o de otra comparación; 5 tests en `aritmeticaYRutas.test.ts`, rojos antes y verdes después; gate xlsformEditor 2547 de 2547; commit ae65e78a6 | hecho en la app |
| 46 | "+ Agregar requisito" con la misma forma que el requisito de arriba | prototipo: el hueco de la pila usa la silueta del requisito con muesca y sin lengüeta | hecho en prototipo |
| 47 | Desbordes, choques, desalineados y descentrados en todo el recorrido | prototipo: `revamp-armador-piezas/auditoria.js` (abajo); de 33 hallazgos a 1024 px a 0 en los cuatro anchos | hecho en prototipo |
| 48 | Una pieza que se parte en varias líneas no deja aire entre filas, se infla como píldora y no se ve qué va dentro de qué (capturas de calculo_13, 14 y 15) | prototipo: en varias líneas la pieza pasa a rectángulo redondeado (radio 16) con 10 px de aire entre filas; el conector baja junto con su pieza ("y [Fin]", "dividido entre [Talla]", "a 0 1 2 decimales"); cada nivel de anidado alterna su tono; el radio de un valor nunca pasa de 22 px | hecho en prototipo |
| 49 | Una pieza alta dentro de "operar dos valores" quedaba encima de la curva de la píldora | prototipo: la pieza con un hijo alto pasa a rectángulo redondeado; medida 8 de la auditoría (abajo) | hecho en prototipo |
| 50 | Índices clásicos: "víctima o no" si respondió Sí en alguna de N preguntas, o en al menos 3; "satisfecho" si De acuerdo o Muy de acuerdo en al menos 3 de 4 | prototipo: se arma con "según el caso" + "es mayor o igual que" + "la suma con equivalencias" (Sí equivale a 1, las demás valen 0); pruebas 43 a 45 con un bloque neutro de cuatro preguntas Sí/No (cortes de agua, de luz, basura, alumbrado) | hecho en prototipo |
| 51 | Hallazgo al armar el ítem 50: "la suma con equivalencias" y los dos promedios se escribían sin paréntesis propios y, dentro de otra operación, cambiaban de significado (`A + B * 2`) | prototipo: se cierran entre paréntesis; prueba 46 | hecho en prototipo; al implementar, el serializador de la app ya los protege (ítem 45) |
| 52 | Cada pieza con un "?" que explique qué hace, con un ejemplo que se arma animado | prototipo: "?" en una columna a la derecha de cada ficha; ventana junto a la paleta con nombre, hueco en que encaja, explicación, ejemplo que se arma paso a paso (el hueco late y recibe su pieza), lectura en llano y tabla con datos de ejemplo y resultado; sin botón para usar el ejemplo (brújula); sin animación si el sistema pide movimiento reducido; 56 piezas, revisor `revisar-ayudas.js` con 137 aperturas sin fallas | hecho en prototipo |
| 53 | En la ayuda todavía hay cosas que se salen o se quiebran (captura de "redondear": "a 0 1 2 decimales" sobre el borde, enunciado cortado, lectura con nombres internos) | prototipo: las siluetas de la ayuda se redibujan al cambiar de tamaño; enunciados completos dentro de la ayuda; la lectura usa el enunciado entre comillas y concuerda "1 decimal"; el tramo (conector y su pieza) puede partirse y su pieza no baja de su ancho mínimo; una regla que volvía transparente y sin margen toda pieza con un desplegable ahora alcanza solo a las fichas cuyo único contenido es el control ("cuántas vueltas tiene", "el mayor valor entre vueltas" y otras recuperan su forma); el revisor de ayudas aplica dentro de la ventana las nueve medidas de la auditoría y detecta rótulos recortados y nombres internos (59 hallazgos antes, 0 después a 1440 y 1024) | hecho en prototipo |
| 54 | Pasada de lenguaje para que suene natural ("la opción marcada en el lugar [el número de esta vuelta] de [pregunta]" no se entendía) | prototipo: ocho frases de piezas reescritas (por ejemplo "de las opciones marcadas en [pregunta] la que va en el lugar [n]", "[a] o, si está vacía, [b]", "los años cumplidos desde [fecha] hasta hoy", "en cuántas vueltas de [r] se cumple que [c]"); "Pide corregir" pasa a "No se acepta"; la lectura en llano cita los enunciados entre comillas, pone entre paréntesis una pieza compuesta dentro de otra, dice qué pasa con las demás respuestas de una equivalencia y concuerda en género y número; batería 46 de 46 y auditoría en 0 después del cambio | hecho en prototipo |
| 55 | Pasar todo el armador, con sus criterios, a la "Capacitación del editor de formularios" para reemplazar las láminas actuales (tope de 130) | encargo enviado a la sesión "Guía y manual de procedimientos", con fuentes, brújula, lenguaje de formas, piezas, clásicos, índices, ayuda y criterios de redacción; segundo aviso con los rótulos que cambió el ítem 54 | encargado; lo cierra esa sesión |
| 56 | Implementar el armador en la app | contrato `frontend/src/features/xlsformEditor/pestanas/piezas/tipos.ts`; modelo y interfaz en 46383c6f5; conexión con Restricciones y Cálculos en 382ce08e1 (la fila se escribe cuando la regla queda completa; lo que el lector no abre se edita como texto; mensaje sin sugerencias; raíz de las rutas desde settings name); probado en la app con acnur_pdm: 4 restricciones y 20 fórmulas reales se abren como piezas, armado desde cero, arrastre, ayuda y "Se exige solo cuando"; auditoría geométrica en 0 a 1440 y 1024; gate xlsformEditor 2836 de 2836 y typecheck limpio; verificador aprobado | hecho en la app (main, release 0.11.1) |
| 57 | Hallazgos del verificador al integrar | Ctrl + Z deshacía el armador y además el libro (382ce08e1, con test); el lienzo no se releía cuando la fila cambiaba por fuera (37b6e62ee), y el primer arreglo fallaba con el doble render de StrictMode (99406b75e, tests montados en StrictMode); contrato de la conexión con la fila en c6cbd32c7. Quedan sin bloquear: el mensaje se recorta al salir del campo, y quitar la regla con "Se exige solo cuando" armado escribe vacío | hecho en la app |
| 58 | Espacio muerto en anchos chicos y "Armar la regla" partido en tres líneas | `piezas/ui/piezas.css`: márgenes interiores reducidos cuando el lienzo es angosto (la condición pasa de 252 a 292 px a 1024) y título en una línea con el aviso de huecos debajo; 1440 sin cambios | hecho en la app |
| 59 | Íconos de los rieles que se achican en pantallas bajas (fuera del armador) | sesión propia; e9e818617: los botones conservan 40 px y la lista se desplaza | hecho por otra sesión |
| 60 | Ventana de ayuda con role="dialog" propio | `components/Popover.tsx` suma estado controlado (`open`/`onOpenChange`), ubicación propia (`posicionar`, que el Popover no pisa al desplazarse y que cierra si devuelve `false`) y `enfocarPanel` (foco al panel al abrir, de vuelta al disparador con Escape); el "?" de `ui/Paleta.tsx` abre la ayuda con ese Popover y `ui/Ayuda.tsx` solo da el contenido y `ubicarAyuda`; excepción retirada de la línea base. Comprobado en la app con `acnur_pdm` (Edad, "está entre") a 1440x1000 y 1024x600: a la izquierda de la paleta, a la altura del "?", lo sigue al desplazar, foco dentro y Escape lo devuelve al "?" | hecho |

## Cobertura contra las funciones que la app ya lee

Fuente: `frontend/src/features/xlsformEditor/canvas/reglasFunciones.ts` (161 líneas), funciones reconocidas: if, not, once, number, int, round, pulldata, count-selected, selected-at, sum, count, max, min, string-length, coalesce, concat, join, position, selected, today, now, uuid, random, decimal-date-time, date, date-time, format-date, format-date-time, regex, jr:choice-name, indexed-repeat, más operadores de comparación, and, or y aritmética.

| Función XLSForm | Pieza | Estado |
|---|---|---|
| comparaciones `= != > >= < <=` | es mayor, menor o igual que; está entre | hecho |
| `and`, `or`, `not` | requisitos apilados (y); se cumple alguna o todas; no se cumple que | hecho |
| `regex` | tiene el formato (galería y formato propio); tiene como máximo N decimales | hecho |
| `string-length` | cuántos caracteres tiene; tiene respuesta | hecho |
| `selected` | la respuesta incluye; se marcó la opción (otra pregunta) | hecho |
| `count-selected` | marca como máximo, marca al menos, no se marca junto con otras; cuántas opciones se marcaron | hecho |
| `if` | según el caso | hecho |
| `coalesce` | si está vacía, usar otro valor | hecho |
| `round`, `int`, `number` | redondear; la parte entera; como número | hecho |
| `+ - * div mod` | operar dos valores (incluye el resto de dividir) | hecho |
| `sum`, `count`, `max`, `min` en repeticiones | la suma, cuántas vueltas, el mayor, el menor | hecho |
| `position`, `indexed-repeat` | el número de esta vuelta; un dato de la vuelta número | hecho |
| filtro de repetición `[...]` | un dato de la vuelta que cumple | hecho |
| `join` | juntar las respuestas de las vueltas | hecho |
| `selected-at`, `jr:choice-name` | la opción marcada en un lugar; el texto de una opción | hecho |
| `concat` | unir textos | hecho |
| `today`, `now`, `format-date`, `decimal-date-time` | hoy; ahora; una fecha escrita como; los días entre dos fechas; años cumplidos | hecho |
| `selected` sobre varias preguntas, `if(...,1,0)` sumados | una pregunta es tal opción; cuántas preguntas tienen tal opción; promedio y suma con puntaje por opción | hecho |
| excluyentes varias, exactamente N, distinta de otras, suma igual a | no se marcan junto con otras (varias opciones); marca exactamente; la respuesta es distinta de; la respuesta es igual a la suma de | hecho (suma igual usa `+`: depende del requisito de aritmética en el lector de edición) |
| `once`, `random`, `uuid`, `pulldata` | calcular una sola vez; un número al azar; un identificador único; un dato de una tabla externa | hecho |
| `substr`, `date-time`, `format-date-time` | los caracteres del N al M de un texto; un valor como fecha y hora; una fecha y hora escrita como (formato con hora) | hecho (06.12): piezas `parte`, `fechaHora` y `fechaHoraComo` en `pestanas/piezas/modelo/` (catálogo, escritura, lector y ayuda); "del 1 al 3" escribe `substr(x, 0, 3)` porque XPath cuenta desde 0. Ida y vuelta en `piezasNuevas.test.ts` |
| valor único entre vueltas (no repetir) | la respuesta no se repite en otra vuelta | construido (06.12): pieza `unica` de Restricciones, solo para preguntas dentro de una repetición; escribe `count(<ruta de la repetición>[<pregunta> = current()]) = 1` con la ruta completa (en el PDM, `count(/hogar/Part1/miembros[nombre_m = current()]) = 1`) y la expresión se reabre como la pieza (`piezasNuevas.test.ts`). Probado con el evaluador de Enketo (el de Kobo web, `openrosa-xpath-evaluator` 2.0.13, con `current()` sustituido por la ruta del nodo como hace enketo-core): tres vueltas Ana, Luis, Ana dan falso, verdadero, falso. Falta la prueba en ODK Collect con dos vueltas iguales, que pide un teléfono; si Collect no la acepta, se quita de la paleta (`modelo/catalogo.ts`, grupo "repeticion") |

Comprobado: cada pieza de valor de Cálculos y cada condición de Restricciones se colocó por clic en el prototipo y se leyó la expresión resultante (13 preguntas y 6 cálculos, sin desbordes a 1440x1000 ni a 1280x720).

## Pasada de lenguaje

- "se marca sola" pasó a "no se marca junto con otras"; "cuántas opciones marcó" a "cuántas opciones se marcaron"; "y si está vacía" a "o, si no tiene respuesta"; "la opción marcada número" a "la opción marcada en el lugar"; "el texto de la opción de" a "el texto de la opción guardada en … según la lista de"; "en la vuelta donde" a "en la vuelta de [repetición] en que".
- "vale" pasó a "el resultado es"; la cabecera del cálculo a "Resultado de …".
- El "y" y el "o" son de lectura; "alguna o todas" se elige en la cabecera del grupo.
- Preguntas por enunciado con ícono de tipo; el nombre de variable queda de apoyo.

## Pasada de accesibilidad y primeros pasos

- Lienzo vacío: hueco de condición con la instrucción "Arrastrar una condición de la paleta al hueco, o elegir el hueco y luego la pieza". Sin atajos preparados (ítem 25).
- Estado "Falta N huecos, ir al primero": botón que lleva el foco al hueco que falta.
- Anuncios al lector de pantalla al agregar, quitar y mover piezas.
- Alt y flecha arriba o abajo mueve un requisito dentro de su pila.
- Fichas de la paleta con nombre accesible que dice su forma ("Condición: está entre").
- × con área de clic de 24 px; foco visible en piezas, huecos, desplegables y fichas.
- La paleta solo ofrece comparaciones que tienen sentido para el tipo de pregunta (en opción múltiple, solo "tiene respuesta").

## Evaluación desde cero (2026-12-03)

Recorrido solo con clics sobre el prototipo, sin tocar el modelo por dentro. Pasos = clics o elecciones.

| Caso | Pasos | Expresión obtenida |
|---|---|---|
| Nombre: solo letras o espacios, de 2 a 60 | 7 | `regex(., '^[A-Za-zÁÉÍÓÚáéíóúÑñ ]{2,60}$')` |
| Nota de 0 a 10 | 2 | `. >= 0 and . <= 10` |
| Servicios: "Ninguno" no junto con otras y máximo 3 | 3 | `not(selected(., 'ninguno') and count-selected(.) > 1) and count-selected(.) <= 3` |
| Edad exigida solo si parentesco no es "Otro" | 8 | `if(not((selected(${parentesco}, '4'))), . >= 0 and . <= 110, true())` |
| Fecha que no puede ser futura | 5 | `. <= today()` |
| Cálculo nuevo: índice con equivalencias (2 y −2) | 12 | promedio con `if(selected(...), 2, if(selected(...), -2, 0))`; prueba 5, 1, 5, 3 da 0.67 |
| Cálculo nuevo: según el caso (edad del jefe menor que 30 es "joven") | 9 | `if(${edad_jefe} < 30, 'joven', …)` y aviso "Falta 1 hueco, ir al primero" |

Trabas encontradas y corregidas en el recorrido: no había "+ Nuevo cálculo"; las partes de una forma solo admitían cantidad exacta; no se podía reemplazar una pieza puesta (ahora se suelta encima o se elige y luego la pieza); tres piezas de opción casi iguales (quedó una, que dice "es" o "incluye" según el tipo); no había deshacer (botón y Ctrl o ⌘ + Z); el hueco recién creado no quedaba elegido y la pieza siguiente caía en otro lado (ahora queda elegido y, al colocar una pieza con huecos, el primero queda listo).

Lo que el recorrido no prueba: que una persona nueva lo entienda sin ayuda. Falta una prueba de 15 minutos con alguien que no haya visto el armador, con estas mismas siete tareas.

## Batería de 25 pruebas (2026-12-03)

Archivo: `revamp-armador-piezas/pruebas.js`, se carga en el prototipo y deja el resultado en `window.RESULTADOS`. Cada prueba arma el caso con clics, teclado o arrastre desde un punto vacío y comprueba seis cosas: expresión exacta, sin huecos, paréntesis y comillas que cuadran, respuestas que deben aceptarse y rechazarse (o el resultado del cálculo), sin desbordes y sin errores de consola. Cubre 18 restricciones y 7 cálculos, con 1 a 17 pasos cada una, incluido arrastrar y soltar para reemplazar, insertar antes, mover con Alt y flecha, quitar un requisito, deshacer tres veces, condiciones de cuándo se exige, grupos "alguna" y forma por partes.

Primera corrida: 21 de 25. Dos fallas eran expectativas mal escritas por mí (en la raíz, `A or B` no lleva paréntesis y es correcto); una era una pieza que no corresponde al tipo de pregunta elegido en la prueba; y una era un defecto real: quitar uno de dos requisitos dejaba un hueco vacío. Se corrigió (la fila se quita y, si queda una, el grupo se deshace). Segunda y tercera corrida: 25 de 25.

## Lector de expresiones de la app

Las 25 expresiones más 10 de piezas que la batería no cubría se pasaron por `parseExpressionStrict` y `parseExpressionLectura` de `frontend/src/features/xlsformEditor/logic/parse.ts` (archivo de prueba temporal, borrado al terminar). Resultado: el modo de edición lee 29 de 35; el modo lectura, 34 de 35.

- Aritmética (`+ - * div mod`) y `..`: solo las leía el modo lectura. Resuelto en cbec5e6d4 y ae65e78a6 (ítems 43 y 45).
- `/data/miembros[parentesco = 1]/edad_m` ("un dato de la vuelta que cumple"): no la leía ningún modo. Resuelto en cbec5e6d4: el lector aprende las rutas con filtro (ítem 44).
- Pendiente anterior a estos commits, anotado por el verificador: `true()` se reescribe como `true`, y un `if(...)` con una rama aritmética entra a `IfBlock`, que guarda la rama editada como texto. Se corrige al implementar el armador en la app.

## Auditoría de desplegables y ventanas

Se abrió cada desplegable, lista de varias y ventana de las 13 preguntas y 8 cálculos (33 ventanas) y se midió: dentro de la pantalla, pegada a su botón, sin quedar tapada y sin textos cortados. Sin hallazgos de posición. Cambios de uso hechos a partir de las capturas:

- La lista de preguntas de un promedio o una suma ofrece solo preguntas con la misma lista de opciones que la primera elegida (antes ofrecía "Parentesco", que no se puede promediar con una escala de acuerdo).
- La lista de varias tiene pie con el conteo ("4 elegidas") y un botón "Listo"; antes solo se cerraba haciendo clic afuera.
- El hueco elegido dice "Elegir una pieza de la paleta".
- Las ventanas y la ficha aparecen desde 85 % de opacidad: si el navegador va lento, no quedan a medio transparentar (era lo que se veía como ventanas mal mostradas).
- Las piezas nuevas arrancan sin nada elegido ("una pregunta es o incluye tal opción", "el promedio de", "lo que equivale").

## Restricciones clásicas de campo (2026-12-03)

| Clásica | Cómo se arma | Prueba |
|---|---|---|
| "No sabe" o "No opina" no se marcan junto con otras (incluye no marcarlas juntas) | no se marcan junto con otras, con las dos opciones | 26 |
| Marque exactamente 3 | marca exactamente 3 | 27 |
| Ranking sin repetir | la respuesta es distinta de prioridad 1 (y 2) | 28, 29 |
| Partes que suman el total | la respuesta es igual a la suma de hombres y mujeres | 30 |
| Rango con código especial (0 a 110 o 999) | se cumple alguna: está entre, o es igual a 999 | 17 |
| Comparar con otra respuesta | es mayor, menor o igual que, cambiando "la respuesta" por la pregunta | 16 |
| Fecha no futura o no anterior a otra | es menor o igual que hoy, o que otra fecha | 7 casos del recorrido |
| Exactamente 3 salvo que marque No sabe | se cumple alguna: marca exactamente 3, o la respuesta incluye No sabe o No opina | decisión del analista; no se prepara |

## Cálculos clásicos de campo (2026-12-03)

| Clásico | Pasos | Expresión | Prueba numérica |
|---|---|---|---|
| Edad desde la fecha de nacimiento | 3 | `int((today() - date(${fecha_nac})) div 365.25)` | expresión |
| Grupo etario en tres rangos | 17 | `if(${edad_jefe} < 18, 'menor', if(${edad_jefe} < 60, 'adulto', 'adulto mayor'))` | 10, 40 y 70 dan menor, adulto y adulto mayor |
| Índice con ítem invertido | 22 | promedio de dos "lo que equivale" con signos opuestos | Muy de acuerdo y Muy en desacuerdo dan 1; ambos Muy de acuerdo dan 0 |
| Puntaje de conocimientos (respuesta correcta distinta por pregunta) | 12 | `(if(selected(${conoc_1}, 'b'), 1, 0) + if(selected(${conoc_2}, 'c'), 1, 0))` | una correcta da 1; dos dan 2 |
| Menores de 18 en el hogar | 6 | `count(/data/miembros[edad_m < 18])` | expresión (ruta con filtro: ver bloqueado del lector) |
| Ingreso per cápita sin dividir entre cero | 10 | `if(${n_miembros} > 0, (${ingreso} div ${n_miembros}), '')` | 1000 entre 4 da 250; con 0 personas queda vacío |
| Duración de la entrevista | 4 | `round((decimal-date-time(${fin}) - decimal-date-time(${inicio})) * 1440, 0)` | expresión |
| IMC redondeado a 1 decimal | 18 | `round((${peso} div ((${talla} div 100) * (${talla} div 100))), 1)` | 70 kg y 175 cm dan 22.9 |
| Asignación al azar fija A o B | 11 | `if(once(random()) < 0.5, 'A', 'B')` | expresión (exige decimales en la cifra) |
| Recibe algún programa (0 o 1) | 8 | `if((selected(${programas}, 'ninguno')), 0, 1)` | Ninguno da 0; Juntos da 1 |
| Porcentaje de servicios (de 4) | 12 | `round(((count-selected(${servicios}) div 4) * 100), 0)` | expresión |
| Hacinamiento (más de 3 por dormitorio) | 11 | `if((${n_miembros} div ${dormitorios}) > 3, 1, 0)` | 8 en 2 da 1; 4 en 2 da 0 |

Los cálculos con aritmética dependen del requisito de que el lector de edición de la app la acepte; "menores de 18" depende además de la decisión sobre las rutas con filtro.

## Auditoría geométrica (2026-12-03)

`revamp-armador-piezas/auditoria.js` recorre las 15 restricciones y los cálculos después de armar los 46 casos de la batería, y mide nueve cosas: 1) hijo que sale de su forma, 2) vecinos que se pisan, 3) texto cortado, 4) contenido descentrado en vertical, 5) filas de una pila que no arrancan en la misma columna, 6) rótulos partidos en una columna angosta (tres líneas o más en menos de 110 px), 7) controles con el texto partido o un selector de varias opciones que corta lo elegido, 8) hijos que salen de la curva de una pieza de valor, 9) paneles con desborde horizontal. Las medidas 6 a 9 se agregaron por defectos que las cinco primeras no veían; cada una se puso en rojo con su defecto antes de darla por buena (6: 16 casos, 7: 20, 8: 41, 9: 46). Cada medida se comprobó con un defecto que la pone en rojo: las cinco primeras con defectos inyectados; la sexta con el ícono de condición que estiraba su columna en la lista (16 hallazgos antes de corregirlo).

| Ancho | Antes | Después |
|---|---|---|
| 1440x1000 | 0 | 0 |
| 1366x768 | sin medir | 0 |
| 1280x720 | 27 (nombre largo de la lista sale 2 px) | 0 |
| 1024x600 | 33 (cifra y barra del rango salen hasta 127 px de la pieza) | 0 |

Correcciones: la pieza con rango baja la barra a otra línea cuando no cabe; los nombres largos de la lista se parten; el ícono de condición no se estira; "el resultado es" queda en una línea y su pieza pasa abajo; los menús siguen a su botón cuando el lienzo se desplaza (antes se cerraban, y a 600 px de alto no se podía elegir "No sabe") y toman un alto máximo con su propio desplazamiento. Batería: 46 de 46 a 1440 y a 1024; las nueve medidas dan 0 en 1024x600, 1280x720, 1366x768 y 1440x1000.
