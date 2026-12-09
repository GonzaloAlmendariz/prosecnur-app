# Carga > Revisión: las columnas fuera del formulario con un solo criterio, la
# declaración (ADR 0106; decisión de Gonzalo del 2026-12-08).
#
# Antes la comprobación "Columnas fuera del formulario" contaba la
# reconciliación legada (`variables_extra_incluidas`): una columna como `id`
# salía "incorporada" en Revisión y "Por incorporar" en Carga > Variables, que
# lee la declaración. Ahora Revisión publica lo mismo que Variables: el universo
# es el del detector de columnas propias (`base_variables_detectar_columnas`) y
# una columna está incorporada si y solo si la base la declaró.
#
# La reconciliación legada sigue en el payload (`reconciliation`) porque la lee
# el diálogo de variables extra y la exportación de la base la sigue respetando
# en proyectos viejos; ya no gobierna `ready` ni la comprobación.

# Universo de respaldo cuando la revisión no habla de una base del estudio
# (sesión legada sin estudio): las extra de la reconciliación sin los metadatos
# de SurveyMonkey, el mismo recorte que aplica el detector. Nada está declarado.
.carga_review_propias_sin_base <- function(extra_df) {
  nombres <- as.character(extra_df$name %||% character(0))
  nombres <- nombres[!(tolower(nombres) %in% .BASE_VARIABLES_METADATOS_SM)]
  lapply(nombres, function(nm) list(
    name = nm, label = nm, tipo = "text", opciones = list(),
    n_validos = as.integer(extra_df$n_fill[match(nm, extra_df$name)]), declarada = FALSE
  ))
}

#' Columnas fuera del formulario de la base revisada, por su declaración.
#'
#' @param sid sesión.
#' @param base_nombre base revisada (`NULL` en una sesión legada sin estudio).
#' @param extra_df cubo de la reconciliación de la revisión: aporta el relleno y
#'   la sospecha de dato personal de cada columna.
#' @param n_filas filas de la base revisada (para el porcentaje con dato).
#' @return `list(puede_declarar, extra, n_extra, n_declaradas, n_por_incorporar)`;
#'   cada `extra` es la columna propia de Variables (`name`, `label`, `tipo`,
#'   `opciones`, `n_validos`, `declarada`) con `fill_pct`, `n_fill`, `kind` y
#'   `personal`.
#' @keywords internal
.carga_review_propias <- function(sid, base_nombre, extra_df, n_filas) {
  base <- as.character(base_nombre %||% "")[1]
  s <- session_get(sid)
  con_base <- !is.na(base) && nzchar(base) &&
    !is.null((((s$estudio %||% list())$bases) %||% list())[[base]])
  columnas <- if (con_base) {
    # La misma lectura que `GET /api/carga/base-variables`: si Variables no puede
    # leer la base, Revisión tampoco afirma nada sobre sus columnas.
    base_variables_consultar(sid, base, con_resumenes = FALSE)$extras
  } else {
    .carga_review_propias_sin_base(extra_df)
  }
  n_filas <- as.integer(n_filas %||% 0L)[1]
  if (is.na(n_filas)) n_filas <- 0L
  extra <- lapply(columnas, function(col) {
    i <- match(col$name, as.character(extra_df$name %||% character(0)))
    if (!is.na(i)) {
      n_fill <- as.integer(extra_df$n_fill[[i]])
      fill_pct <- as.numeric(extra_df$fill_pct[[i]])
      personal <- .reconciliacion_personal_payload(extra_df, i)
    } else {
      n_fill <- as.integer(col$n_validos %||% 0L)
      fill_pct <- if (n_filas > 0L) round(100 * n_fill / n_filas, 1) else 0
      personal <- list(sospecha = FALSE, causa = "")
    }
    c(col, list(
      fill_pct = fill_pct,
      n_fill = n_fill,
      kind = if (n_fill > 0L) "con_datos" else "vacia",
      personal = personal
    ))
  })
  declaradas <- vapply(extra, function(e) isTRUE(e$declarada), logical(1))
  list(
    puede_declarar = con_base,
    extra = extra,
    n_extra = as.integer(length(extra)),
    n_declaradas = as.integer(sum(declaradas)),
    n_por_incorporar = as.integer(sum(!declaradas))
  )
}
