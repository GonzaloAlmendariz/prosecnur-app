# =============================================================================
# reporte_word_piezas_documento.R — qué hace el Word con cada pieza del PPT (W4, W5 y W6; Gonzalo 2026-12-19)
# =============================================================================
#
# El Word no es el PPT apilado: comparte con él los datos y la identidad, pero arma su estructura (doc "Gráficos: cómo
# debe verse el informe en Word", decisiones W1 a W6). Aquí viven las reglas por pieza que usa `.word_documento()`:
#   W4 las cifras destacadas van en una tabla chica con su conteo y porcentaje (antes, una franja de cifras sueltas); la
#      portada, el índice y los separadores son partes del documento, así que un separador sin contenido no se imprime;
#      las frases de cierre ("Tres hallazgos para cerrar") y el resumen de diferencias sin diferencias se omiten con aviso;
#   W5 una pieza que es una tabla (tabla de indicadores, tabla de Top Two Box) sale como tabla nativa de Word, numerada
#      como tabla, en lugar de una imagen; las preguntas de opciones pueden llevar su tabla de frecuencias con casos y
#      porcentaje, junto al gráfico o en su lugar (`opciones_documento$tablas_frecuencias`);
#   W6 la base y las aclaraciones van juntas, en una línea centrada bajo la figura: "Base: 172 estudiantes. Aclaración."

# ---- W4: piezas sin equivalente escrito -------------------------------------------------------------------------

#' ¿El resumen de diferencias no tiene ninguna diferencia que mostrar?
#' @keywords internal
.word_resumen_dif_vacio <- function(espec) {
  if (!is.list(espec)) return(FALSE)
  celdas <- unlist(lapply(espec$capitulos %||% list(), function(c) lapply(c$filas %||% list(), function(f) as.character((f$celdas %||% list())$estado))))
  !any(celdas == "dif")
}

#' Motivo por el que una pieza del PPT no entra al Word (W4), o NULL si entra
#' @param e Entrada `chart` de `render_meta`.
#' @keywords internal
.word_pieza_omitida <- function(e) {
  tit <- .word_txt1(e$title)
  etype <- as.character(e$etype %||% "")[1]
  if (identical(etype, "cierre_hallazgos")) {
    return(sprintf("\"%s\": las frases de cierre son del PPT; en el Word van en las conclusiones, que redacta el informe.", tit %||% "Cierre"))
  }
  if (identical(etype, "resumen_diferencias") && .word_resumen_dif_vacio(attr(e$plot_word, "pulso_espec"))) {
    return(sprintf("\"%s\": el resumen de diferencias no tiene diferencias que mostrar y no entra al Word.", tit))
  }
  NULL
}

#' ¿Un separador (sección) llega a tener contenido antes del siguiente separador de su nivel o de uno mayor? (W4)
#'
#' Las láminas de portada, índice y cierre del PPT no son figuras en el Word (las arma el documento), así que un separador
#' que sólo las agrupa quedaba como un apartado vacío ("14.1. Portadas"). Cuenta como contenido un gráfico, un texto o una
#' tabla que el Word sí imprime.
#' @param render_meta Lista completa.
#' @param i Índice del separador.
#' @keywords internal
.word_seccion_con_contenido <- function(render_meta, i) {
  nivel <- .word_nivel_seccion(render_meta[[i]]$meta)
  j <- i + 1L
  while (j <= length(render_meta)) {
    e <- render_meta[[j]]; kind <- e$kind %||% "chart"
    if (identical(kind, "section")) { if (.word_nivel_seccion(e$meta) <= nivel) return(FALSE) }
    else if (kind %in% c("text", "technical_table", "otros_tabla")) return(TRUE)
    else if (identical(kind, "chart") && is.null(.word_pieza_omitida(e)) &&
             (!identical(e$etype, "ggplot_raw") || nzchar(.word_txt1(e$title)) || !is.null(attr(e$plot_word, "pulso_espec")))) return(TRUE)
    j <- j + 1L
  }
  FALSE
}

#' Primera letra en mayúscula (el rótulo de una cifra es un fragmento de frase en la lámina: "conoce la misión")
#' @keywords internal
.word_mayuscula_inicial <- function(x) {
  x <- .word_txt1(x)
  k <- regexpr("[[:alpha:]]", x)
  if (k > 0) substr(x, k, k) <- toupper(substr(x, k, k))
  x
}

#' Tabla de las cifras destacadas de una lámina (W4): una fila por cifra, con su resultado y sus casos
#' @param items Ítems `pulso_cifra` (`valor`, `valor_word`, `rotulo`, `detalle`).
#' @return data.frame con las columnas "Cifra", "Resultado" y "Casos" (sin "Casos" si ninguna lo trae).
#' @keywords internal
.word_cifras_df <- function(items) {
  df <- data.frame(Cifra = vapply(items, function(it) .word_mayuscula_inicial(it$rotulo), ""),
                   Resultado = vapply(items, function(it) .texto_espacio_duro(.word_txt1(it$valor_word %||% it$valor)), ""),
                   Casos = vapply(items, function(it) sub("^Base:\\s*", "", .word_txt1(it$detalle)), ""), stringsAsFactors = FALSE, check.names = FALSE)
  if (!any(nzchar(df$Casos))) df$Casos <- NULL
  df
}

#' Las cifras destacadas como tabla chica y numerada del informe (W4)
#' @keywords internal
.word_cifras_tabla <- function(doc, n, items, base = NULL) {
  df <- .word_cifras_df(items)
  ft <- .word_ft_base(df, if (ncol(df) == 3L) c(3.2, 1.2, 1.6) else c(3.6, 1.4))
  ft <- flextable::align(ft, j = seq_len(ncol(df))[-1], align = "center", part = "all")
  .word_tabla(doc, n, "Cifras destacadas", ft, base = base)
}

# ---- W5: tablas nativas -----------------------------------------------------------------------------------------

#' ¿La pieza es una tabla (y no un gráfico con una tabla de apoyo)? Entonces el Word la pone nativa, numerada como tabla.
#' @keywords internal
.word_pieza_es_tabla <- function(e) {
  esp <- attr(e$plot_word, "pulso_espec")
  is.list(esp) && identical(as.character(esp$tipo %||% "")[1], "tabla") && !is.null(.tabla_nativa_de(e$plot_word))
}

#' La tabla de una pieza tabla, nativa en el Word (W5): primera columna a la izquierda y cifras centradas
#' @keywords internal
.word_tabla_pieza <- function(doc, n, titulo, e, base = NULL) {
  df <- .tabla_nativa_de(e$plot_word)$tabla
  df[] <- lapply(df, function(x) ifelse(is.na(x), "", .texto_espacio_duro(as.character(x))))
  k <- ncol(df)
  ft <- .word_ft_base(df, c(2.8, rep(1, max(0L, k - 1L))))
  if (k > 1L) ft <- flextable::align(ft, j = seq_len(k)[-1], align = "center", part = "all")
  .word_tabla(doc, n, titulo, ft, base = base)
}

#' Valores admitidos de la tabla de frecuencias del Word (W5)
#' @keywords internal
.WORD_TABLAS_FRECUENCIAS <- c("no", "junto", "en_lugar")

#' Tabla de frecuencias de una pregunta de opciones, desde la espec del gráfico: casos y porcentaje por opción (W5)
#'
#' Sólo la categórica de un grupo (una barra por opción): ahí la espec trae el conteo de cada opción (`n_casos`) y su
#' cifra redondeada (`cifras`), las mismas de la lámina. Con peso, los casos son los de la base y el porcentaje el
#' ponderado, como en la lámina. Otra espec devuelve NULL y la figura sale sola.
#' @return data.frame "Respuesta", "Casos", "%" con la fila Total, o NULL.
#' @keywords internal
.word_frecuencias_df <- function(espec) {
  if (!is.list(espec) || !identical(espec$tipo, "categorica")) return(NULL)
  rot <- as.character(espec$rotulos); n <- espec$n_casos %||% espec$n; ci <- as.character(espec$cifras)
  if (!length(rot) || length(n) != length(rot) || length(ci) != length(rot) || !is.null(dim(ci))) return(NULL)
  total <- suppressWarnings(as.numeric(espec$n_base_casos)[1])
  if (!length(total) || !is.finite(total)) total <- sum(n, na.rm = TRUE)   # la espec guarda NA cuando no declara base
  fmt <- function(x) format(round(x), big.mark = ",", trim = TRUE, scientific = FALSE)
  pct <- function(x) .texto_espacio_duro(sub("\\s+%$", "%", x))   # como la barra y la tabla de cifras: "13%"
  # La fila Total dice 100% sólo si las opciones se excluyen entre sí (sus casos suman la base); en una de selección
  # múltiple cada opción es un porcentaje de la base y la suma pasa de 100: ahí el Total lleva la base sin porcentaje.
  pct_total <- if (isTRUE(abs(sum(n, na.rm = TRUE) - total) < 0.5)) pct("100%") else ""
  data.frame(Respuesta = c(rot, "Total"), Casos = c(fmt(n), fmt(total)), `%` = c(pct(ci), pct_total),
             check.names = FALSE, stringsAsFactors = FALSE)
}

#' La tabla de frecuencias nativa y numerada (W5)
#' @keywords internal
.word_frecuencias_tabla <- function(doc, n, titulo, df, base = NULL) {
  ft <- .word_ft_base(df, c(3.4, 1, 1))
  ft <- flextable::align(ft, j = 2:3, align = "center", part = "all")
  ft <- flextable::bold(ft, i = nrow(df), part = "body")
  .word_tabla(doc, n, titulo, ft, base = base)
}

# ---- W6: el pie de la figura --------------------------------------------------------------------------------------

#' Pie de la figura en una línea (W6): la base, las aclaraciones y la fuente, cada parte cerrada con punto
#'
#' "Base: 172 estudiantes. Los grupos con menos de 30 casos se muestran como referencia. Fuente: PULSO PUCP 2026."
#' Repetidos y vacíos se quitan; un texto que ya cierra con signo no lleva otro punto.
#' @param partes Textos en orden (base, aclaraciones, fuente); NULL y vacíos se ignoran.
#' @return Texto o NULL.
#' @keywords internal
.word_pie_una_linea <- function(...) {
  partes <- unlist(lapply(list(...), function(x) if (is.null(x)) character(0) else as.character(unlist(x))), use.names = FALSE)
  partes <- unlist(strsplit(partes[!is.na(partes)], "\n", fixed = TRUE), use.names = FALSE)
  # Por oración: una nota que ya trae la base ("Base: 52 docentes. Diferencia: ...") la repetía en el pie (Gráfico 119).
  partes <- unlist(strsplit(as.character(partes), "(?<=[.!?])\\s+(?=[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1\u00bf\u00a1])", perl = TRUE), use.names = FALSE)
  partes <- trimws(gsub("\\s+", " ", partes)); partes <- partes[nzchar(partes)]
  partes <- partes[!duplicated(tolower(sub("[.;:]+$", "", partes)))]
  if (!length(partes)) return(NULL)
  cerrar <- function(x) if (grepl("[.!?\u2026)\u00bb\"]$", x)) x else paste0(sub("[;:,]+$", "", x), ".")
  paste(vapply(partes, cerrar, ""), collapse = " ")
}
