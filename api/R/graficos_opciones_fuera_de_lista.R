# Opciones de selección múltiple que la base trae y el formulario ya no declara.
#
# Checklist graficos-acnur-lamina-a-lamina 2026-12-02, ítem 11: en ACNUR PDM EDP la base trae la columna indicadora
# `obstacle.time` (0 casos) de una opción `time` que salió de la lista `obstacle` del formulario. El gráfico de la
# pregunta la dibujaba como la categoría "time 0.0 %": un código crudo y una opción que el cuestionario no ofrece.
#
# Regla, por base y por pregunta de selección múltiple (se cruza por código, nunca por rótulo ni por posición):
# - columna indicadora `<pregunta>.<código>` o `<pregunta>/<código>` cuyo código no está en la lista del formulario y
#   sin ningún caso marcado: sale de la base de Gráficos, así que no se dibuja;
# - la misma columna con casos: se queda (nunca se descartan datos con casos en silencio) y queda un aviso con la
#   pregunta, el código y los casos.
#
# Corre dentro de `.graficos_opciones_sin_rotulo_sources` (graficos_opciones_sin_rotulo.R), después de las etiquetas
# curadas y antes de reordenar las columnas indicadoras: todo consumidor de las fuentes de Gráficos (PPT, Word, vista
# previa, plan sugerido) la recibe.

#' Columnas indicadoras de una pregunta de selección múltiple cuyo código no está en su lista
#' @return `data.frame(columna, codigo, n)`; sin filas si no hay.
#' @keywords internal
.graficos_fuera_de_lista_pregunta <- function(df, var, codigos, otras_vars = character(0)) {
  vacio <- data.frame(columna = character(0), codigo = character(0), n = integer(0), stringsAsFactors = FALSE)
  if (!is.data.frame(df) || !nzchar(var)) return(vacio)
  prefijos <- paste0(var, c(".", "/"))
  cols <- names(df)[startsWith(names(df), prefijos[1]) | startsWith(names(df), prefijos[2])]
  cols <- setdiff(cols, otras_vars)   # una pregunta del formulario no es una opción de otra
  if (!length(cols)) return(vacio)
  codigo <- substring(cols, nchar(var) + 2L)
  fuera <- nzchar(codigo) & !codigo %in% codigos
  if (!any(fuera)) return(vacio)
  cols <- cols[fuera]; codigo <- codigo[fuera]
  n <- vapply(cols, function(cc) {
    x <- suppressWarnings(as.numeric(as.character(df[[cc]])))
    sum(!is.na(x) & x == 1)
  }, numeric(1))
  data.frame(columna = cols, codigo = codigo, n = as.integer(n), stringsAsFactors = FALSE)
}

#' Aplica la regla a una base. Devuelve `list(data, hallazgos)`.
#' @keywords internal
.graficos_fuera_de_lista_base <- function(inst, df) {
  vacio <- list(data = df, hallazgos = list())
  survey <- inst$survey; ch <- inst$choices
  if (!is.data.frame(df) || !is.data.frame(survey) || !is.data.frame(ch) ||
      !all(c("name", "type") %in% names(survey)) || !all(c("list_name", "name") %in% names(ch))) return(vacio)
  tipos <- tolower(trimws(as.character(survey$type)))
  idx <- which(grepl("^select_multiple\\b", tipos))
  if (!length(idx)) return(vacio)
  vars_formulario <- as.character(survey$name)
  quitar <- character(0)
  hallazgos <- list()
  for (i in idx) {
    var <- as.character(survey$name[[i]])
    ln <- tryCatch(.bases_survey_list_name(survey[i, , drop = FALSE]), error = function(e) "")
    # Una lista que no se puede leer no dice qué códigos sobran: no se toca nada.
    if (is.na(var) || !nzchar(var) || !nzchar(ln %||% "")) next
    codigos <- trimws(as.character(ch$name[as.character(ch$list_name) == ln]))
    if (!length(codigos)) next
    f <- .graficos_fuera_de_lista_pregunta(df, var, codigos, vars_formulario)
    for (k in seq_len(nrow(f))) {
      accion <- if (f$n[[k]] == 0L) "omitida" else "conservada"
      if (identical(accion, "omitida")) quitar <- c(quitar, f$columna[[k]])
      hallazgos[[length(hallazgos) + 1L]] <- list(variable = var, list_name = ln, codigo = f$codigo[[k]],
                                                 columna = f$columna[[k]], n = f$n[[k]], accion = accion)
    }
  }
  if (length(quitar)) {
    atributos <- attributes(df)
    df <- df[, setdiff(names(df), quitar), drop = FALSE]
    # Los atributos de la base (`instrumento_reporte`, `var_peso`…) viajan con ella: se conservan.
    for (a in setdiff(names(atributos), c("names", "row.names", "class"))) attr(df, a) <- atributos[[a]]
  }
  list(data = df, hallazgos = hallazgos)
}

#' Aplica la regla a todas las bases de Gráficos
#'
#' Deja lo encontrado en `attr(src, "graficos_opciones_fuera_de_lista")` (con la base) y, en cada instrumento, lo que se
#' conservó con casos en `attr(inst, "graficos_opciones_fuera_de_lista")`: viaja con el instrumento al worker del PPT.
#' @keywords internal
.graficos_fuera_de_lista_sources <- function(src) {
  inst_sources <- src$inst_sources
  if (!is.list(inst_sources) || !length(inst_sources)) return(src)
  todos <- list()
  for (b in names(inst_sources)) {
    inst <- inst_sources[[b]]
    if (!is.list(inst) || is.data.frame(inst)) next
    res <- .graficos_fuera_de_lista_base(inst, src$data_sources[[b]])
    if (!length(res$hallazgos)) next
    src$data_sources[[b]] <- res$data
    conservadas <- Filter(function(h) identical(h$accion, "conservada"), res$hallazgos)
    if (length(conservadas)) {
      attr(inst, "graficos_opciones_fuera_de_lista") <- conservadas
      src$inst_sources[[b]] <- inst
    }
    for (h in res$hallazgos) todos[[length(todos) + 1L]] <- c(list(base = b), h)
  }
  attr(src, "graficos_opciones_fuera_de_lista") <- todos
  src
}

#' Avisos por opciones fuera de la lista que sí tienen casos
#' @param variables Si se da, sólo las de esas preguntas (las que dibuja el mazo).
#' @keywords internal
.graficos_fuera_de_lista_avisos <- function(hallazgos, variables = NULL) {
  con_casos <- Filter(function(h) identical(h$accion, "conservada"), hallazgos %||% list())
  if (!is.null(variables)) con_casos <- Filter(function(h) h$variable %in% variables, con_casos)
  if (!length(con_casos)) return(character(0))
  clave <- vapply(con_casos, function(h) paste(h$variable, h$codigo, sep = "\r"), character(1))
  con_casos <- con_casos[!duplicated(clave)]
  vapply(con_casos, function(h) {
    sprintf(paste0("La opción %s de %s no está en la lista %s del formulario y tiene %d %s: se dibuja con su código. ",
                   "Agrégala a la lista o recodifica esas respuestas en Codificación."),
            h$codigo, h$variable, h$list_name, h$n, if (h$n == 1L) "respuesta" else "respuestas")
  }, character(1))
}

#' Avisos del mazo en el worker: los de las preguntas que el plan dibuja, leídos del instrumento que recibió
#' @keywords internal
.graficos_fuera_de_lista_avisos_mazo <- function(inst_sources, slides) {
  hallazgos <- unlist(lapply(if (is.list(inst_sources) && !is.data.frame(inst_sources)) inst_sources else list(inst_sources),
                             function(inst) attr(inst, "graficos_opciones_fuera_de_lista", exact = TRUE)), recursive = FALSE)
  if (!length(hallazgos)) return(character(0))
  textos <- unique(unlist(rapply(slides, function(x) as.character(x), classes = "character", how = "unlist"), use.names = FALSE))
  refs <- unique(sub("^.*\\$", "", textos[!is.na(textos)]))
  .graficos_fuera_de_lista_avisos(hallazgos, variables = refs)
}
