# Rótulos del instrumento sin el marcado con que los escribe la plataforma.
#
# Kobo y ODK guardan el formato del enunciado dentro del propio texto: etiquetas HTML
# (`<span style="color:#1f4e79">`, `<br>`, `<b>`), entidades (`&nbsp;`) y énfasis en
# markdown (`**negrita**`). En el formulario se ven con formato; en una lámina, una tabla o
# un Word salían tal cual, con el código a la vista. Los entregables leen el instrumento ya
# limpio: el texto se conserva y el marcado se quita.

# Etiqueta HTML: "<" pegado a una letra (o "</"), hasta el ">" que la cierra. Un "<" con
# espacio ("< 18 años", "de 5 a < 10") no es etiqueta y se queda.
.ROTULO_ETIQUETA_HTML <- "</?[A-Za-z][A-Za-z0-9:-]*(\\s[^<>]*)?/?>"

.ROTULO_ENTIDADES_HTML <- c(
  "&nbsp;" = " ", "&amp;" = "&", "&lt;" = "<", "&gt;" = ">", "&quot;" = "\"",
  "&#39;" = "'", "&apos;" = "'"
)

#' Texto de un rótulo sin etiquetas HTML, entidades ni énfasis markdown
#'
#' Vectorizada. NA se queda NA; un texto sin marcado sale igual, salvo los espacios repetidos.
#' @keywords internal
.rotulo_sin_html <- function(x) {
  if (!length(x)) return(x)
  out <- as.character(x)
  con <- !is.na(out) & grepl("[<&*]", out, perl = TRUE)
  if (!any(con)) return(x)
  v <- out[con]
  v <- gsub("<br\\s*/?>", " ", v, ignore.case = TRUE, perl = TRUE)
  v <- gsub(.ROTULO_ETIQUETA_HTML, "", v, perl = TRUE)
  for (ent in names(.ROTULO_ENTIDADES_HTML)) v <- gsub(ent, .ROTULO_ENTIDADES_HTML[[ent]], v, fixed = TRUE)
  m <- gregexpr("&#[0-9]{2,6};", v, perl = TRUE)
  regmatches(v, m) <- lapply(regmatches(v, m), function(e) {
    vapply(as.integer(gsub("[^0-9]", "", e)), intToUtf8, character(1))
  })
  v <- .inst_sin_marcado(v)
  out[con] <- v
  if (!is.null(names(x))) names(out) <- names(x)
  out
}

#' Instrumento con los rótulos de preguntas y opciones sin marcado
#'
#' Limpia las columnas `label*` del survey y de las opciones, `var_labels`, los diccionarios
#' código-rótulo y los rótulos de `orders_list`. Los nombres y códigos no se tocan.
#' @keywords internal
.inst_rotulos_sin_html <- function(inst) {
  if (is.null(inst) || !is.list(inst)) return(inst)
  limpiar_df <- function(df) {
    if (!is.data.frame(df)) return(df)
    for (col in grep("^label", names(df), value = TRUE, ignore.case = TRUE)) {
      if (is.character(df[[col]])) df[[col]] <- .rotulo_sin_html(df[[col]])
    }
    df
  }
  clase <- class(inst)
  for (k in intersect(c("survey", "choices", "choices_raw"), names(inst))) inst[[k]] <- limpiar_df(inst[[k]])
  if (is.character(inst$var_labels)) inst$var_labels <- .rotulo_sin_html(inst$var_labels)
  if (is.list(inst$dicc_code_to_label)) {
    inst$dicc_code_to_label <- lapply(inst$dicc_code_to_label, function(v) if (is.character(v)) .rotulo_sin_html(v) else v)
  }
  if (is.list(inst$orders_list)) {
    inst$orders_list <- lapply(inst$orders_list, function(o) {
      if (!is.list(o)) return(o)
      if (is.character(o$labels)) o$labels <- .rotulo_sin_html(o$labels)
      if (is.character(o$label)) o$label <- .rotulo_sin_html(o$label)
      o
    })
  }
  class(inst) <- clase
  inst
}
