# Base común de los graficadores de indicadores en una lámina (ADR 0153 §4; F3.4 de la reforma de indicadores).
#
# Las barras, la tabla y los cuadrantes de indicadores citan "ind:<id>" (en un informe multibase, "base$ind:<id>") y
# nunca calculan la cifra: la piden a `indicadores_resumen()`, la misma función de la ficha, de Cruces y del tablero,
# con el peso del estudio, sus mínimos de publicación y la regla de significancia de Analítica de esa base. Aquí vive
# lo que comparten:
#
# - la fuente del render (`.indicadores_lamina_fuente`): una sola base, sus filtros y los indicadores que viajaron al
#   worker con `.graficos_adjuntar_indicadores()` (graficos_cifra_indicador.R);
# - el único llamado a `indicadores_resumen()` (`.indicadores_lamina_resumen`);
# - lo que se escribe de una celda según su estado (`.indicadores_lamina_celda`): 30 casos o más, la cifra; de 5 a 29,
#   "N casos"; con menos de 5, nada;
# - los rótulos de los grupos del cruce (`indicadores_resumen()` da códigos);
# - el rótulo de base de un elemento que cita indicadores (`.indicadores_lamina_base_caption`).
#
# Grano: personas de la base de la lámina, después de sus filtros. Denominador de cada cifra: los casos con valor del
# indicador en la celda (total o grupo), los mismos que la ficha llama "casos con valor".

#' ¿El elemento cita algún indicador? (`var` de la cifra destacada o `vars` de las barras, la tabla y los cuadrantes)
#' @keywords internal
.graficos_elemento_cita_indicador <- function(el) {
  refs <- c(if (is.character(el$var)) el$var, if (length(el$vars)) as.character(unlist(el$vars)))
  any(vapply(refs, .graficos_es_ref_indicador, logical(1)))
}

#' Base declarada en una referencia "base$..." o NA si la referencia no la trae
#' @keywords internal
.indicadores_lamina_base_de <- function(ref) {
  if (grepl("$", ref, fixed = TRUE)) sub("\\$.*$", "", ref) else NA_character_
}

#' Fuente del render de un elemento que cita indicadores
#'
#' @param refs referencias "ind:<id>" o "base$ind:<id>" del elemento.
#' @param cruce NULL o la variable de cruce ("var" o "base$var").
#' @param filtros filtros nombrados del elemento.
#' @return `list(data, inst, base, ids, indicadores, todos, calculadas, significancia, cruce)`; `data` ya filtrada,
#'   `cruce` sin el prefijo de base; `todos` son todos los indicadores de la base (los componentes de un compuesto).
#' @keywords internal
.indicadores_lamina_fuente <- function(refs, cruce = NULL, filtros = list()) {
  data_sources <- dynGet("data_sources", ifnotfound = NULL)
  inst_sources <- dynGet("instrument_sources", ifnotfound = NULL)
  if (!length(data_sources)) .plan_spec_abort("Indicadores: el render no expone las fuentes del estudio.")
  refs <- as.character(unlist(refs))
  no_ind <- refs[!vapply(refs, .graficos_es_ref_indicador, logical(1))]
  if (length(no_ind)) {
    .plan_spec_abort(sprintf("\"%s\" no es un indicador: este gráfico solo lleva indicadores; una pregunta va en barras categóricas.",
                             no_ind[[1]]))
  }
  cruce <- if (is.null(cruce)) NULL else trimws(as.character(unlist(cruce))[1])
  if (!is.null(cruce) && (is.na(cruce) || !nzchar(cruce))) cruce <- NULL
  bases <- unique(stats::na.omit(c(vapply(refs, .indicadores_lamina_base_de, ""),
                                   if (!is.null(cruce)) .indicadores_lamina_base_de(cruce))))
  if (length(bases) > 1L) {
    .plan_spec_abort(sprintf("Los indicadores y el cruce de un gráfico van en la misma base; aquí vienen de %s.",
                             paste(sprintf("\"%s\"", bases), collapse = " y ")))
  }
  if (is.data.frame(data_sources)) {
    base <- bases[1] %||% NA_character_
    data <- data_sources; inst <- inst_sources
  } else {
    base <- if (length(bases)) bases[[1]] else names(data_sources)[1]
    if (!base %in% names(data_sources)) .plan_spec_abort(sprintf("Indicadores: la base \"%s\" no está en el informe.", base))
    data <- data_sources[[base]]; inst <- (inst_sources %||% list())[[base]]
  }
  def <- (inst %||% list())[["indicadores_lamina"]]
  if (is.null(def) && !is.null((inst %||% list())[["indicadores_lamina_error"]])) .plan_spec_abort(inst[["indicadores_lamina_error"]])
  ids <- sub("^.*ind:", "", refs)
  for (id in ids) {
    if (is.null((def$indicadores %||% list())[[id]])) {
      .plan_spec_abort(sprintf("Indicador retirado: la base ya no tiene el indicador \"%s\".", id))
    }
  }
  data <- .apply_named_filters(data, filters = filtros %||% list(), arg_name = "filtros", mode = "strict")
  list(data = data, inst = inst, base = base, ids = ids, indicadores = def$indicadores[ids], todos = def$indicadores,
       calculadas = def$calculadas %||% list(), significancia = def$significancia,
       cruce = if (is.null(cruce)) NULL else sub("^.*\\$", "", cruce))
}

#' El resumen de un indicador de la fuente: el único llamado a `indicadores_resumen()` de las láminas de indicadores
#' @param cruce NULL o la variable de cruce sin prefijo de base.
#' @keywords internal
.indicadores_lamina_resumen <- function(f, id, cruce = NULL) {
  indicadores_resumen(f$indicadores[[id]], f$data, cruce = cruce, caso = f$calculadas[[id]],
                      significancia = f$significancia)
}

#' Decimales de la cifra: los del elemento, los del indicador o 1, como la ficha
#' @keywords internal
.indicadores_lamina_decimales <- function(decimales, ind, r) {
  d <- suppressWarnings(as.integer(unlist(decimales %||% ind$decimales %||% r$decimales %||% 1L))[1])
  if (is.na(d) || d < 0L) 1L else d
}

#' Lo que se escribe de una celda de `indicadores_resumen()` según su estado
#'
#' @param celda `r$total` o un elemento de `r$grupos`.
#' @param r el resumen completo (unidad y forma de resumir).
#' @param decimales decimales de la cifra.
#' @return `list(estado, cifra, valor, n)`: "ok" lleva la cifra con su unidad y el valor; "insuf" lleva "N casos" y
#'   valor NA; "sin" va sin cifra. `n` son los casos con valor de la celda (NA si no se publica).
#' @keywords internal
.indicadores_lamina_celda <- function(celda, r, decimales) {
  estado <- as.character(celda$estado %||% "sin")
  n <- if (is.null(celda$n)) NA_real_ else as.numeric(celda$n)
  if (identical(estado, "ok") && is.numeric(celda$valor) && length(celda$valor) == 1L) {
    return(list(estado = "ok", cifra = .cifra_indicador_valor(celda$valor, r$unidad, r$resumen, decimales),
                valor = celda$valor, n = n))
  }
  if (identical(estado, "insuf")) {
    return(list(estado = "insuf", cifra = sprintf("%s casos", format(n, big.mark = ",")), valor = NA_real_, n = n))
  }
  list(estado = "sin", cifra = "", valor = NA_real_, n = NA_real_)
}

#' Nota de publicación cuando alguna celda no publica su cifra; NULL si todas la publican
#' @keywords internal
.indicadores_lamina_nota_publicacion <- function(estados) {
  partes <- c(if ("insuf" %in% estados) "con 5 a 29 casos con valor se indica la base y no la cifra",
              if ("sin" %in% estados) "con menos de 5 casos con valor no se publica nada")
  if (!length(partes)) return(NULL)
  txt <- paste(partes, collapse = "; ")
  paste0(toupper(substr(txt, 1, 1)), substr(txt, 2, nchar(txt)), ".")
}

#' Rótulos de códigos según las opciones de una variable del instrumento
#'
#' Un código sin rótulo en el instrumento queda con su código y se avisa: no se descarta.
#' @return vector de rótulos alineado con `codigos`; atributo `orden` con la posición de cada código en las opciones
#'   (NA si no está).
#' @keywords internal
.indicadores_lamina_rotulos <- function(codigos, var, inst, que = "el cruce") {
  codigos <- as.character(codigos)
  m <- tryCatch(.explorar_map_choices(var, inst), error = function(e) {
    message(sprintf("[graficos_indicadores_lamina] sin las opciones de \"%s\": %s", var, conditionMessage(e)))
    NULL
  })
  pos <- if (length(m)) match(codigos, names(m)) else rep(NA_integer_, length(codigos))
  out <- ifelse(is.na(pos), codigos, unname(m[pos]))
  faltan <- codigos[is.na(pos)]
  if (length(faltan)) {
    .pulso_aviso(sprintf("En %s, %s sin rótulo en el instrumento: la barra lleva el código.",
                         que, paste(sprintf("el código \"%s\"", faltan), collapse = ", ")))
  }
  attr(out, "orden") <- pos
  out
}

#' Rótulo de base de un elemento que cita indicadores: los casos con valor de sus cifras
#'
#' Lo pide `.plan_base_caption_segura` (reporte_plan_condiciones.R): el cálculo general de la base busca columnas
#' "ind:<id>" que no existen. Con una sola n dice "Base: N"; si los indicadores tienen n distintas, el rango ("Base: 170
#' a 172"). Una base con nombre lleva su palabra, como las demás bases por base ("Base: 172 estudiantes",
#' graficos_base_por_base.R); la base sin nombre, el sufijo que declaró el proyecto. Devuelve NULL si la fuente del
#' render no está o un indicador ya no existe: el render del mismo elemento dice esa causa.
#' @keywords internal
.indicadores_lamina_base_caption <- function(el, formato = "Base: %s", sufijo_auto = NULL) {
  if (!length(dynGet("data_sources", ifnotfound = NULL))) return(NULL)
  refs <- if (length(el$vars)) as.character(unlist(el$vars)) else el$var
  # La misma causa (retirado, otra base, documento ilegible) la dice el render del elemento; aquí no se repite.
  f <- tryCatch(.indicadores_lamina_fuente(refs, cruce = NULL, filtros = el$filtros), pulso_plan_spec_error = function(e) NULL)
  if (is.null(f)) return(NULL)
  n <- unlist(lapply(f$ids, function(id) .indicadores_lamina_resumen(f, id)$total$n))
  if (!length(n) || length(n) != length(f$ids)) return(NULL)
  txt <- if (length(unique(n)) == 1L) format(n[[1]], big.mark = ",")
         else sprintf("%s a %s", format(min(n), big.mark = ","), format(max(n), big.mark = ","))
  base <- as.character(f$base %||% NA_character_)[1]
  txt <- if (is.na(base) || .base_fuente_sin_nombre(base) || !nzchar(.base_nombre_visible(base))) .base_pie_parte_default(txt, sufijo_auto)
         else paste(txt, .base_sufijo_de_fuente(base))
  sprintf(formato, txt)
}
