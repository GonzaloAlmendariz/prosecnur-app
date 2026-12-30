# =============================================================================
# graficos_otros_multiple.R: juntar opciones de una pregunta de varias respuestas
# =============================================================================
#
# Quien marcó dos de las opciones juntadas es una persona, no dos. Al sumar los porcentajes se contaba dos veces y "Otros"
# pasaba de 100 % (2026-12-30). Aquí se cuentan las personas que marcaron al menos una, con su peso. Una pregunta de una
# sola respuesta no pasa por aquí: sus opciones no se cruzan y la suma es exacta.

#' Quién marcó cada opción de una pregunta de varias respuestas
#' @param data Filas de la base ya filtradas. @param var,survey,orders_list Los de `freq_table_spss()`.
#' @return `list(filas, w)`: por rótulo (el que dibuja el gráfico), las filas de cada código que lo lleva, y el peso de cada
#'   fila. `NULL` si la pregunta no es de varias respuestas.
#' @keywords internal
.multiple_marcas <- function(data, var, survey = NULL, orders_list = NULL) {
  if (!is.data.frame(data) || !nrow(data)) return(NULL)
  det <- .freq_deteccion_variable(data, var, survey, NULL, orders_list)
  if (!identical(det$tipo, "sm")) return(NULL)
  con_madre <- det$has_main && (is.character(data[[var]]) || is.factor(data[[var]]))   # como en freq_table_spss()
  por_codigo <- if (con_madre) {
    marcas <- lapply(split_sm_tokens(as.character(data[[var]])), function(x) unique(trimws(x)))
    split(rep(seq_along(marcas), lengths(marcas)), unlist(marcas))
  } else {
    m <- lapply(det$subvars_all, function(sv) which(suppressWarnings(as.numeric(as.character(data[[sv]]))) == 1))
    stats::setNames(m, sub(paste0("^", det$var_escaped, "[/\\.]"), "", det$subvars_all, perl = TRUE))
  }
  por_codigo <- por_codigo[nzchar(names(por_codigo))]
  if (!length(por_codigo)) return(NULL)
  tab <- data.frame(Opciones = names(por_codigo), stringsAsFactors = FALSE)
  if (con_madre) tab <- .map_from_attr_labels(tab, var, data)
  tab <- .map_to_labels(tab, var, orders_list)
  list(filas = stats::setNames(por_codigo, .multiple_rotulos(tab$Opciones)), w = .peso_vec(data))
}

#' El rótulo que dibuja el gráfico para cada opción del tabulado (`.reporte_plan_prepare_freq_options()`)
#' @keywords internal
.multiple_rotulos <- function(x) .reporte_plan_clean_other_label_es(.reporte_plan_clean_chr(x))

#' Personas que marcaron al menos una de unas opciones: ponderadas (`n`) y en casos (`n_casos`)
#' @keywords internal
.multiple_personas <- function(marcas, opciones) {
  i <- unique(unlist(marcas$filas[names(marcas$filas) %in% as.character(opciones)], use.names = FALSE))
  p <- marcas$w[i]
  c(n = sum(p, na.rm = TRUE), n_casos = sum(p > 0, na.rm = TRUE))
}

#' Un tabulado en que dos códigos con el mismo rótulo ("Otro" y "Otros") cuentan personas y no marcas
#' @keywords internal
.multiple_corregir_repetidas <- function(tab, marcas) {
  if (is.null(marcas) || !is.data.frame(tab) || !nrow(tab)) return(tab)
  for (o in unique(names(marcas$filas)[duplicated(names(marcas$filas))])) {
    i <- match(o, tab$Opciones); if (is.na(i)) next
    r <- .multiple_personas(marcas, o); tab$n[i] <- r[["n"]]
    if ("n_casos" %in% names(tab)) tab$n_casos[i] <- as.integer(r[["n_casos"]])
  }
  tab
}

#' La cuenta de "Otros" que un gráfico de barras lleva consigo, en el atributo `resto_multiple` de sus datos
#'
#' Qué opciones se juntan lo decide el graficador. Esta función le dice cuánto valen juntas.
#' @param series Lista de `list(marcas, total, pct, n)`: las marcas de cada serie, su base y sus dos columnas.
#' @return Función de los rótulos juntados a una fila con las columnas `pct`, `n` y sus casos, o `NULL`.
#' @keywords internal
.multiple_resto <- function(series) {
  series <- Filter(function(s) !is.null(s$marcas) && isTRUE(s$total > 0), series)
  if (!length(series)) return(NULL)
  function(opciones) {
    out <- list()
    for (s in series) {
      r <- .multiple_personas(s$marcas, opciones)
      out[[s$n]] <- r[["n"]]; out[[.plan_col_casos(s$n)]] <- r[["n_casos"]]; out[[s$pct]] <- r[["n"]] / s$total
    }
    out
  }
}
