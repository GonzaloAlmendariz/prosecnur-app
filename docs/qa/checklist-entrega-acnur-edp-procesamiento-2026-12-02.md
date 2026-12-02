# Checklist: defectos de Procesamiento en la entrega de ACNUR PDM EDP (2026-12-02)

Tipo: Checklist de pedido con varias indicaciones
Estado: En revisión
Fecha: 2026-12-02
Autoridad: Pedido de la sesión orquestadora; solo Gonzalo da por terminado un ítem

Contexto: la base codificada de ACNUR PDM Espacios de Protección (617 encuestas, 868 servicios) se entregó armada
fuera de la app. Se reprodujo sobre una copia de "ACNUR PDM EDP (codificación corregida).pulso" con solo el backend
(puerto de prueba, nunca el 8787): reemplazo de respuestas por la base de 617, dos "Aplicar", libro de códigos y base
relacional. Coordinado con [ADR 0157](../adrs/0157-un-grupo-que-se-repite-es-una-tabla-de-su-encuesta.md) y su
[checklist](checklist-repeat-tabla-dependiente-2026-12-02.md).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | "Aplicar" codifica sobre el archivo original y no sobre el vigente | `codificacion_fijar_original_vigente()` en `codificacion_fuente_actual.R`, llamada desde `.codif_apply_complete` | Hecho, falta tu revisión. Causa: el reemplazo de respuestas congela el archivo de 619 como `original_data_file_id`; el primer "Aplicar" lee el vigente (617), el segundo vuelve al original porque el actual ya es la base adaptada. Ahora, al aplicar, el par vigente que no es adaptado pasa a ser el original. En la copia: 617 tras el primer y el segundo "Aplicar", sin aviso (antes 619 y aviso) |
| 2 | El libro de códigos del repeat no corresponde a su base | `.analitica_codebook_render_fn` en `analitica_codebook_export.R`; se retiró `.repeat_codebook_plan_por_servicio` | Hecho, falta tu revisión. El libro de la tabla documenta un registro por fila, como la hoja `servicios_codigos`: sin columnas `__svcNN`, con las 18 dummies de `srv_temas`. Las aperturas por servicio quedan en Frecuencias |
| 3 | La base relacional pierde opciones de `obstacle` | `normalize_data_for_xlsform` (`data_normalizer.R`, `.dn_sm_madre_legible`) | Hecho, falta tu revisión. Causa: la base codificada trae `obstacle` con sus códigos y una sola columna suelta, `obstacle/time` (opción que no está en la lista); se asignaba por posición y la madre se rehacía desde ella. Una madre que ya trae códigos de su lista no se rehace desde columnas que no cubren todas las opciones. En la copia: `obstacle.distance` 113, `cost` 45, `none` 417, `other` 56 |
| 5 | `meta/rootUuid` sale como `meta.rootuuid` en la base relacional aunque está excluida | `.analitica_clave_de_exclusion` en `router_analitica.R` (`.excluir_cols` y `.analitica_excluded_data_cols`) | Hecho, falta tu revisión. La exclusión compara también el nombre normalizado (minúsculas, "/" como "."). Sobre `edp617.pulso` con las exclusiones de la entrega: `meta.rootuuid` ya no sale en ninguna hoja |
| 6 | Libro del repeat igual a la hoja `servicios_codigos`, verificado en PDF | `.arx_llaves_para_libro` en `analitica_relational_export.R`, llamado desde `.analitica_codebook_render_fn` | Hecho, falta tu revisión. El libro documenta además `id_encuesta` e `id_respuesta`. Sobre `edp617.pulso`: el libro de servicios tiene las 54 columnas de `servicios_codigos`, en el mismo orden; PDF de 6 páginas leído entero, sin raya. Las etiquetas de las calculadas van en el instrumento (decisión de Gonzalo) |
| 4 | Codificación lista las columnas `srv_temas/…` del repeat | `.kobo_build_repeat_instrument` (`carga_kobo_repeats.R`), `codif_columnas_de_opcion()` en `codificacion_preguntas_abiertas.R` | Hecho, falta tu revisión. Desde la encuesta no aparecían; desde la tabla (`?base=rep_servicios`) aparecían 18 columnas de opción con 868 respuestas y la nota `note_current_service`, porque el borrador guardado en el `.pulso` las tenía como `text`. El formulario nuevo del repeat ya no las declara, y la lista de Codificación las quita también en proyectos ya cargados. En la copia: 0 en las dos vistas. El emparejamiento manual y el switch no se tocaron |

Tests que fijan cada ítem (rojos antes del arreglo):

- 1: `test-codificacion-fuente-actual.R`, "aplicar dos veces tras reemplazar las respuestas sigue leyendo la data vigente".
- 2: `test-repeats-entregables.R`, "(G/2) el libro de un repeat documenta la tabla como se entrega".
- 3: `test-carga-opcion-multiple-por-codigo.R`, "una madre ya legible no se reconstruye desde una columna de opción suelta".
- 4: `test-carga-kobo-repeats.R` (formulario derivado y `codif_columnas_de_opcion`) y `test-codificacion-tablas-dependientes.R`
  (lista con un borrador guardado como el de ACNUR; rojo con el código anterior).

Pendiente fuera de este pedido, anotado con cómo se comprobó:

- Los rótulos del repeat muestran el marcador del formulario `${current_label}` tal cual (por ejemplo "¿Sobre qué
  temas le atendieron en ${current_label}?"), y `current_code` y `current_label` no tienen rótulo. Viene del
  instrumento; se vio en el PDF del libro de servicios de `edp617.pulso`.
- El libro de encuestas no documenta `date_residing`: el libro no incluye preguntas de tipo fecha
  (`.CODEBOOK_TIPOS_SIN_LISTA`). Se vio al comparar el libro con `encuestas_codigos` de `edp617.pulso`.
- El libro documenta columnas vacías que la base relacional omite: `SPACE_nolabel` en la encuesta y
  `note_current_service` en la tabla. Se comparó, variable por variable, el libro de cada base contra
  `encuestas_codigos` y `servicios_codigos` de la copia. Viene de `.analitica_base_empty_cols`, que solo aplica la base.
- La copia original "codificación corregida" ya guarda la base adaptada con 619 filas; el arreglo evita que vuelva a
  pasar, pero ese `.pulso` necesita volver a cargar la base de 617 y aplicar.
