# Checklist: pregunta de orden con tabla de lugares (2026-11-24)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-24
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido: un tipo de pregunta de orden que funcione en Kobo web. El `rank` nativo filtrado a lo marcado no deja
arrastrar en Enketo (enketo/enketo#32); el patrón de marcar y luego ubicar cada opción en una tabla de lugares sí
funciona (probado en Enketo, servidor EU, 2026-11-24). Plan aprobado por Gonzalo el 2026-11-24, incluida Carga.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Motor que expande la pregunta compacta en las filas del XLSForm | `api/R/xlsform_orden_tabla.R` | pendiente |
| 2 | Motor que reconoce el bloque ya expandido y lo contrae (importar un XLSForm hecho fuera) | `api/R/xlsform_orden_tabla.R` | pendiente |
| 3 | Exportar XLSForm, publicar revisión, campañas y formulario del editor en Carga salen expandidos | `xlsform_revisions.R` (`.xlsform_revision_materialize`), ruta `/api/xlsform-editor/export` | pendiente |
| 4 | El XLSForm exportado pasa `pyxform` | test con `skip_if_not` (pyxform no está en CI) | pendiente |
| 5 | Word y PDF: la selección y debajo una matriz de lugares con celdas vacías | motor `reporte_formulario_word` (y PDF) | pendiente |
| 6 | Carga: `pX_cab`, `pX_l*`, `pX_m*`, `pX_v*` auxiliares; `pX_1ra…` analizables con las etiquetas de la lista de `pX` | lectura del instrumento en Carga, archivo nuevo | pendiente |
| 7 | Editor: "Ordenar opciones" en el menú "+" y en "Cambiar el tipo" es la tabla de lugares; el `rank` nativo ya no se ofrece (decisión de Gonzalo, 2026-11-24: no funciona en Kobo web) | `frontend/src/features/xlsformEditor/ordenTabla/` | pendiente |
| 8 | Editor: campos máximo, opción con texto, opción que se marca sola, instrucción, trato | ficha de la pregunta | pendiente |
| 9 | Editor: una sola fila en la Estructura; la ficha lista las variables que tendrá la base | Estructura y ficha | pendiente |
| 10 | Editor: un `rank` importado muestra aviso y "Usar tabla de lugares" (filtrado a lo marcado: se junta con su selección; sin filtro: la fila pasa a selección múltiple con orden) | ficha del `rank` | pendiente |
| 11 | Editor: vista previa con la selección y la tabla de lugares | simulador y vista previa | pendiente |
| 12 | Editor: otras preguntas pueden citar `${pX_otro}` y `${pX_1ra}` sin aviso de variable inexistente | diagnósticos del front y `/validate` | pendiente |
| 13 | testthat del motor y vitest del editor, con un caso compartido | `api/tests/testthat/fixtures/orden_tabla_caso.json` | pendiente |
| 14 | Textos del analista, sin trato ni textos por defecto (decisión de Gonzalo, 2026-12-03; ver "Textos del encuestado") | motor, ficha, `migrarTextosOrden` y avisos de `/validate` | hecho |

## Contrato del bloque

### Forma compacta (lo que guarda el editor)

Una sola fila del survey, `type = select_multiple <lista>`, `name = pX`, con su `label`, `hint`, `required` y
`relevant` como cualquier pregunta. El método se declara en columnas propias de la app, que nunca salen en el XLSForm
exportado:

| Columna | Valor | Por defecto |
|---|---|---|
| `pulso_orden` | `tabla` | (sin la columna, es una selección múltiple común) |
| `pulso_orden_max` | entero de 1 a 10: cuántas se pueden marcar y ordenar | todas las ordenables (sin tope) |
| `pulso_orden_otro` | código de la opción que pide texto | ninguna |
| `pulso_orden_otro_texto` | rótulo de la pregunta de texto `pX_otro` | "Escribe cuál:" / "Escriba cuál:" |
| `pulso_orden_sola` | código de la opción que se marca sola (no entra a la tabla) | ninguna |
| `pulso_orden_texto` | instrucción que encabeza el orden (nota `pX_nota`) | vacío: sin nota |
| `pulso_orden_msg_max` | mensaje si marca más del máximo | vacío |
| `pulso_orden_msg_sola` | mensaje si marca otra junto a la que va sola | vacío |
| `pulso_orden_msg_repetido` | mensaje si repite un lugar (cada `pX_l<i>`) | vacío: sin mensaje |
| `pulso_orden_pie` | nota al pie de la tabla (`pX_pie`) | vacío: sin nota |
| `pulso_orden_ayuda_papel` | ayuda de la matriz en el Word y el PDF | vacío |
| `pulso_orden_trato` | `tu` o `usted`; solo se lee en formularios anteriores al 2026-12-03 | (no se escribe) |

### Textos del encuestado (decisión de Gonzalo, 2026-12-03)

"No me parece limpio tener un switch de trato" y "los ranking deben permitir que el analista los defina, no redactar
cosas por defecto". Desde esa fecha:

- La ficha no tiene interruptor de trato. Los siete textos son campos vacíos con un ejemplo en gris que no se guarda.
- El motor no redacta ninguno. Un texto vacío sale vacío: sin `pX_nota` ni `pX_pie`, sin `constraint_message`, y la
  pregunta `pX_otro` se rotula con la opción misma. `/validate` avisa cada texto faltante con su causa ("El ranking p2
  no tiene el mensaje que ve el encuestado si repite un lugar"); es un aviso, no un error.
- Un formulario sin ninguna de las cinco columnas `pulso_orden_msg_*`, `_pie`, `_ayuda_papel` es anterior: el editor le
  escribe una vez los textos de su trato al abrirlo (`migrarTextosOrden`) y el motor, si llega sin abrir, los usa al
  exportar. Así se exporta igual que antes.
- Al contraer un bloque importado, los textos leídos quedan tal cual en sus columnas y la reexportación es idéntica
  (test "un ranking importado en tú con textos propios se reexporta idéntico"). El mensaje de la selección se separa
  en máximo y opción que va sola si es el de siempre; si no, va entero al del máximo.

El `rank` nativo no se ofrece en el editor: "Ordenar opciones" siempre es esta forma. Un `rank` que llegue en un formulario importado se lee tal cual y se ofrece convertirlo.

Ordenables: las opciones de la lista en su orden, menos `pulso_orden_sola`. N = `pulso_orden_max` o, vacío, el número
de ordenables. `n` abrevia `count-selected(${pX})`. Si el formulario declara idioma en las columnas
(`label::Español (es)`), los textos generados van a todas las columnas `label::*` y `constraint_message::*`.

### Filas que genera (en este orden)

1. `select_multiple <lista>` `pX`. `constraint`: si la fila compacta ya trae una, se respeta; si no, `count-selected(.) <= N`
   (se omite cuando N es igual al número de ordenables), con `and not(selected(., 'S') and count-selected(.) > 1)` si
   hay opción que se marca sola `S`. Mensaje: `pulso_orden_msg_max` y, con `S`, `pulso_orden_msg_sola`, unidos por un
   espacio; vacíos, sin mensaje (antes del 2026-12-03: "Solo puedes marcar hasta N opciones." y "Si marcas…").
2. Si hay "Otro" `O`: `text` `pX_otro`, `required = yes`, `relevant = selected(${pX}, 'O')`.
3. `calculate` `pX_m1`…`pX_mN`: `if(n >= k, concat('• ', R(k-1)), '')`, con `R(j) = jr:choice-name(selected-at(${pX}, j), '${pX}')`
   y, si hay `O`, `if(selected-at(${pX}, j) = 'O', concat('<rótulo de O>: ', ${pX_otro}), …)`. El rótulo de `O` es su
   etiqueta sin el paréntesis final ("Otro (especificar)" pasa a "Otro").
4. `note` `pX_nota` con la instrucción, `relevant = n > 1`; sin instrucción, la fila no se escribe.
5. `note` `pX_v1`…`pX_vN` con `label = ${pX_mk}`, `relevant = n > 1 and n >= k`.
6. `begin_group` `pX_orden`, `appearance = field-list`, `relevant = n > 1`, sin rótulo. No es `table-list`: pyxform
   rechaza `choice_filter` dentro de `table-list`.
7. `select_one lugaresN` `pX_cab`, rótulo de un espacio duro, `appearance = label`, `choice_filter = name <= n`.
8. Por cada ordenable de código `i`: `select_one lugaresN` `pX_l<i>`, rótulo = etiqueta de la opción (o
   "<rótulo de O>: ${pX_otro}"), `required = yes`, `relevant = selected(${pX}, 'i')`, `choice_filter = name <= n`,
   `appearance = list-nolabel`, `constraint = . <= n and . != ${pX_l<j>} …` (todas las demás filas), mensaje
   `pulso_orden_msg_repetido` (vacío: sin mensaje).
9. `end_group` `pX_orden`.
10. `note` `pX_pie` con `pulso_orden_pie`, `relevant = n > 1`; sin texto, la fila no se escribe.
11. `calculate` `pX_1ra`, `pX_2da`, `pX_3ra`, `pX_4ta`, `pX_5ta`, `pX_6ta`, `pX_7ma`, `pX_8va`, `pX_9na`, `pX_10ma` (hasta N):
    el puesto de una opción es `1 + Σ if(${pX_lj} != '' and ${pX_lj} < ${pX_li}, 1, 0)`; `pX_<k>` es
    `concat(if(${pX_li} != '' and puesto(i) = k, 'i', '') …)`; el primero vale `if(n = 1, selected-at(${pX}, 0), …)` y
    los demás `if(n >= k, …, '')`.

Lista que agrega a choices: `lugaresN` con `1`…`N` y rótulos "1.º"…"N.º". Si ya existe una `lugaresN` distinta, usa
`pulso_lugaresN`.

### Variables en la base

- Analizables: `pX` (selección múltiple), `pX_otro` (texto, si hay "Otro") y `pX_1ra`…`pX_<N>` (selección única con la
  lista de `pX`; rótulo "<rótulo de pX> (1.er lugar)", "(2.º lugar)"…).
- Auxiliares (no entran a frecuencias, cruces ni codificación): `pX_cab`, `pX_l*`, `pX_m*`, `pX_v*`, `pX_nota`,
  `pX_pie`, `pX_orden`.

### Papel (Word y PDF)

La selección `pX` como siempre y, debajo, una matriz con una fila por ordenable y una columna por lugar (1.º…N.º), con
las celdas vacías. El enunciado de la matriz es la instrucción; la condición "solo si marcó más de una" se dice una vez
en la ayuda. `pX_otro` va sin número. No se imprimen las notas ni la cabecera.

## Lo aprendido

- pyxform no está instalado en la máquina ni en CI: el test que lo usa se salta si falta.
- `data_normalizer.R` lo está editando otra sesión (optimización de `.dn_survey_list_names`): Carga se engancha fuera
  de ese archivo.
- Límites de Enketo que no se arreglan aquí: `randomize` con `choice_filter` deja la pregunta sin opciones; al corregir
  un lugar repetido cambiando la otra fila, el aviso rojo de la primera no se borra hasta tocarla o enviar.
