# =============================================================================
# graficos_formato_base_filtrada.R — la base de una lámina con filtro, con la n de lo filtrado
# =============================================================================
#
# Ítem 24 del checklist de Gráficos ACNUR (2026-12-03): en una lámina armada a mano con el filtro de un servicio
# (`filtros = list(current_code = "acnur")`), la plantilla ACNUR dejaba "Base: 372 encuestas" en su ranura de base, abajo a
# la izquierda, debajo del logo de Pulso del pie. `.graficos_formato_base_lamina` sólo llevaba la base al lugar del
# formato en un gráfico sin filtro, porque la nota de la muestra describe la muestra entera y no un subconjunto.
#
# Aquí la nota se calcula como en el plan por servicio (`.graficos_repeat_service_plan`): la semántica ACNUR de la
# pregunta sobre las filas que deja el filtro, con el texto que pide el formato y, si el filtro es el del servicio de un
# grupo que se repite, el nombre del servicio al final ("372 respuestas (100%) - ACNUR").

#' Semántica de la base de una referencia sobre las filas que deja un filtro, o NULL si no se puede derivar
#'
#' Un filtro sobre una columna que no está en la base, o que no deja filas, no da nota: la lámina queda como estaba.
#' @param filtros Los de la lámina (`args$filtros`): lista nombrada (`list(current_code = "acnur")`) o tabla de reglas.
#' @keywords internal
.graficos_formato_base_semantica_filtrada <- function(sid, ref, filtros, base_activa = "default", cache = new.env(parent = emptyenv())) {
  partes <- .graficos_ref_parts(ref)
  fuente <- if (nzchar(partes$source)) partes$source else .graficos_scalar_chr(base_activa, "default")
  # Llena el caché del contexto y de las variables de la fuente (graficos_formato_base.R).
  if (is.null(.graficos_formato_base_semantica(sid, ref, base_activa, cache))) return(NULL)
  entrada <- cache[[paste0("ctx:", fuente)]]
  v <- entrada$vars[[partes$name]]
  data <- entrada$ctx$data
  if (is.null(v) || !is.data.frame(data)) return(NULL)
  # Las columnas del filtro tienen que leerse y estar en la base; si no, no se sabe qué describe la nota.
  columnas <- .graficos_formato_base_filtro_columnas(filtros)
  if (!length(columnas) || !all(columnas %in% names(data))) return(NULL)
  filtrada <- tryCatch(.apply_named_filters(data, filters = filtros, arg_name = "filtros", mode = "lenient"), error = function(e) NULL)
  if (!is.data.frame(filtrada) || !nrow(filtrada)) return(NULL)
  ctx <- entrada$ctx
  ctx$data <- filtrada
  sem <- .graficos_acnur_question_semantics(sid, fuente, v, ctx = ctx)
  sem$servicio <- .graficos_formato_base_servicio_filtrado(sid, entrada$ctx, filtros, fuente)
  sem
}

#' Nombre del servicio cuando el filtro es el de un grupo que se repite (`current_code` con un solo código), o ""
#'
#' El nombre sale de la misma maquinaria que el plan por servicio: la etiqueta del código en la lista del formulario y, si
#' no se puede leer, la escrita en campo (`current_label`).
#' @keywords internal
.graficos_formato_base_servicio_filtrado <- function(sid, ctx, filtros, fuente = "") {
  if (!is.list(filtros) || is.data.frame(filtros) || !identical(names(filtros), "current_code")) return("")
  codigo <- unique(trimws(as.character(unlist(filtros$current_code))))
  codigo <- codigo[nzchar(codigo)]
  if (length(codigo) != 1L || !isTRUE(ctx$is_repeat) || !is.data.frame(ctx$data)) return("")
  data <- ctx$data
  grain <- attr(ctx$inst, "repeat_grain", exact = TRUE) %||% (ctx$inst %||% list())$repeat_grain %||% list()
  base_name <- .graficos_scalar_chr(grain$base_name %||% grain$repeat_group, "")
  # Sin `repeat_grain` (el runtime de Gráficos no siempre lo adjunta), el nombre de la fuente, como el plan por servicio.
  if (!nzchar(base_name)) base_name <- .graficos_scalar_chr(fuente, "")
  if (!nzchar(base_name)) return("")
  rotulos <- tryCatch({
    cod <- .repeat_service_labels_from_raw(sid, base_name, data, "current_code")
    lab <- tryCatch(.repeat_servicio_por_codigo(sid, base_name, data, ctx$inst, grain), error = function(e) NULL)
    if (length(lab) != length(cod)) lab <- .repeat_service_labels_from_raw(sid, base_name, data, "current_label")
    if (is.null(cod) || length(lab) != length(cod)) NULL else lab[!is.na(cod) & as.character(cod) == codigo]
  }, error = function(e) NULL)
  rotulos <- unique(rotulos[!is.na(rotulos) & nzchar(rotulos)])
  if (length(rotulos) == 1L) rotulos else ""
}

#' Texto de la base de una lámina filtrada: el que pide el formato sobre lo filtrado, con el servicio al final si lo hay
#' @keywords internal
.graficos_formato_base_texto_filtrado <- function(sem, fb) {
  texto <- .graficos_formato_base_de_semantica(sem, fb)
  if (!nzchar(texto)) return("")
  .graficos_repeat_service_note(texto, .graficos_scalar_chr(sem$servicio, ""))
}

#' Columnas que usa un filtro de lámina: los nombres de una lista nombrada o la `variable` de cada regla
#'
#' Las mismas formas que aplica el motor (`.apply_named_filters`); otra forma (`list(var, valores)`) da `character(0)`.
#' @keywords internal
.graficos_formato_base_filtro_columnas <- function(filtros) {
  if (is.data.frame(filtros)) {
    return(if ("variable" %in% names(filtros)) unique(trimws(as.character(filtros$variable))) else character(0))
  }
  if (!is.list(filtros) || !length(filtros)) return(character(0))
  if (!is.null(names(filtros)) && all(nzchar(names(filtros)))) return(unique(trimws(names(filtros))))
  cols <- vapply(filtros, function(r) if (is.list(r)) .graficos_scalar_chr(r$variable, "") else "", character(1))
  if (any(!nzchar(cols))) character(0) else unique(trimws(cols))
}
