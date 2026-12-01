# =============================================================================
# Campos de resumen y presentación de un indicador (ADR 0153 §1, §4), F1.5
# =============================================================================
#
# El normalizador del documento (indicadores_modelo.R) valida aquí los campos
# que lee la función de resumen (indicadores_resumen.R). Cada campo mal formado
# responde 422 E_INDICADORES_INVALIDO con su causa. Los indicadores de unidades
# y el promedio de componentes entre bases todavía no se calculan, así que
# tampoco se guardan.

INDICADORES_ESPECIALES <- c("fuera", "en_base")
INDICADORES_RAZON_MODOS <- c("total", "por_caso")
INDICADORES_DECIMALES_MAX <- 6L

.indicadores_campo_falla <- function(ctx, campo, mensaje) {
  do.call(.indicadores_invalido, c(list(sprintf("El indicador '%s': %s", ctx$indicador, mensaje), campo = campo), ctx))
}

.indicadores_campo_texto <- function(x, ctx, campo, max = 200L) {
  if (!.indicadores_es_texto1(x) || !nzchar(trimws(x)) || nchar(x) > max) {
    .indicadores_campo_falla(ctx, campo, sprintf("'%s' debe ser un texto de hasta %d caracteres.", campo, max))
  }
  x
}

.indicadores_campo_columna <- function(x, ctx, campo) {
  if (!.indicadores_es_texto1(x) || !grepl(.BASE_VARIABLES_NOMBRE_RE, x)) {
    .indicadores_campo_falla(ctx, campo, sprintf("'%s' debe ser el nombre de una columna de la base.", campo))
  }
  x
}

.indicadores_campo_codigos <- function(x, ctx, campo, requerido = FALSE) {
  if (is.null(x)) {
    if (requerido) .indicadores_campo_falla(ctx, campo, sprintf("falta '%s'.", campo))
    return(NULL)
  }
  v <- if (is.list(x) && is.null(names(x))) unlist(x) else NULL
  ok <- length(v) == length(x) && (is.character(v) || is.numeric(v)) && !anyNA(v) &&
    all(nzchar(trimws(as.character(v))))
  if (!ok || (requerido && !length(v))) {
    .indicadores_campo_falla(ctx, campo, sprintf("'%s' debe ser una lista de códigos.", campo))
  }
  as.list(.codif_agrupar_codigo_chr(v))
}

.indicadores_campo_enum <- function(x, opciones, ctx, campo) {
  if (!.indicadores_es_texto1(x) || !x %in% opciones) {
    .indicadores_campo_falla(ctx, campo, sprintf("'%s' admite %s.", campo, paste(opciones, collapse = ", ")))
  }
  x
}

.indicadores_campo_niveles <- function(x, ctx) {
  if (!is.list(x) || !is.null(names(x))) .indicadores_campo_falla(ctx, "niveles", "'niveles' debe ser una lista.")
  out <- lapply(x, function(l) {
    if (!.indicadores_es_objeto(l) || is.null(l$codigo)) {
      .indicadores_campo_falla(ctx, "niveles", "cada nivel necesita su código.")
    }
    codigo <- .indicadores_campo_codigos(list(l$codigo), ctx, "niveles")[[1]]
    c(list(codigo = codigo), if (!is.null(l$etiqueta)) list(etiqueta = .indicadores_campo_texto(l$etiqueta, ctx, "niveles")))
  })
  cods <- vapply(out, `[[`, character(1), "codigo")
  if (anyDuplicated(cods)) .indicadores_campo_falla(ctx, "niveles", sprintf("el nivel \"%s\" se repite.", cods[duplicated(cods)][[1]]))
  out
}

#' Valida y normaliza los campos de resumen y presentación de un indicador
#' @keywords internal
.indicadores_norm_campos <- function(ind, ctx) {
  tipo <- ind$tipo
  if (!is.null(ind[["nivel"]]) && !identical(ind[["nivel"]], "personas")) {
    .indicadores_campo_falla(ctx, "nivel",
      "los indicadores de unidades llegan con la base de unidades y todavía no se guardan; el nivel es \"personas\".")
  }
  if (!is.null(ind$combinar) && !identical(ind$combinar, "caso")) {
    .indicadores_campo_falla(ctx, "combinar",
      "combinar las cifras de los componentes solo se permite entre bases distintas y todavía no se guarda; se combina por caso.")
  }
  if (!is.null(ind$columna)) ind$columna <- .indicadores_campo_columna(ind$columna, ctx, "columna")
  if (!is.null(ind$resumen)) {
    ind$resumen <- .indicadores_campo_enum(ind$resumen, .INDICADORES_RESUMEN_POR_TIPO[[tipo]], ctx, "resumen")
  }
  ind$codigos <- .indicadores_campo_codigos(ind$codigos, ctx, "codigos")
  ind$positivos <- .indicadores_campo_codigos(ind$positivos, ctx, "positivos", requerido = identical(tipo, "neto"))
  ind$negativos <- .indicadores_campo_codigos(ind$negativos, ctx, "negativos", requerido = identical(tipo, "neto"))
  if (!is.null(ind$niveles)) ind$niveles <- .indicadores_campo_niveles(ind$niveles, ctx)
  if (identical(tipo, "razon")) {
    ind$razon <- .indicadores_campo_enum(ind$razon %||% "total", INDICADORES_RAZON_MODOS, ctx, "razon")
    ind$numerador <- .indicadores_campo_columna(ind$numerador, ctx, "numerador")
    ind$denominador <- .indicadores_campo_columna(ind$denominador, ctx, "denominador")
  }
  if (!is.null(ind$base_condicion)) {
    ind$base_condicion <- .indicadores_norm_base_condicion(ind$base_condicion, tipo, ctx)   # indicadores_base_condicion.R
  }
  if (!is.null(ind$especiales)) ind$especiales <- .indicadores_campo_enum(ind$especiales, INDICADORES_ESPECIALES, ctx, "especiales")
  if (!is.null(ind$unidad)) ind$unidad <- .indicadores_campo_texto(ind$unidad, ctx, "unidad", max = 20L)
  if (!is.null(ind$decimales)) {
    d <- ind$decimales
    if (!is.numeric(d) || length(d) != 1L || is.na(d) || d != round(d) || d < 0 || d > INDICADORES_DECIMALES_MAX) {
      .indicadores_campo_falla(ctx, "decimales", sprintf("'decimales' es un entero de 0 a %d.", INDICADORES_DECIMALES_MAX))
    }
    ind$decimales <- as.integer(d)
  }
  if (!is.null(ind$lectura)) {
    # La misma regla que lee la cifra (indicadores_resumen_lectura.R), con el código del documento.
    tryCatch(indicadores_lectura(0, ind$lectura),
             api_error = function(e) .indicadores_campo_falla(ctx, "lectura", e$message))
  }
  # Un campo nulo no se guarda.
  ind[!vapply(ind, is.null, logical(1))]
}
