# Meta única del perfil telefónico.
#
# Un estudio telefónico puede no tener eje de cuota: no reparte la muestra por
# estratos y solo declara cuántas entrevistas necesita (PDM InfoACNUR 2026 Q4:
# 400 entrevistas sobre un listado de 400, barrido y plataforma). Sin eje,
# `.monitoreo_report_phone_quota_df` no tenía variable que recorrer, el bloque
# `cuotas_variable` salía vacío y la vista de Avance quedaba sin cuotas; el
# rodeo fue inventar un eje con un solo valor.
#
# Con meta única el motor publica UNA fila en `cuotas_variable` y su serie en
# `avance_efectivo_variable_dia`, con una variable sintética:
#
#   Variable = ".meta_unica", Valor = "Total", Actor = "Total"
#
# CONTRATO CON EL FRONTEND: la constante ".meta_unica" identifica la fila. No
# es una columna de la base ni una variable del estudio, y por eso no se añade
# al detalle por caso, a la reconciliación ni a las colas de Control: solo
# viaja en esos dos bloques y en el modelo del PDF de avance.
#
# Cifra publicada (denominador, base y nivel):
#   - Nivel: estudio. La fila cubre todo el listado telefónico, sin partirlo
#     por actor, porque el objetivo total se declara para el estudio.
#   - Universo: filas del listado telefónico (la base de barrido).
#   - Meta: `cfg$objetivo_total`.
#   - Efectivas: el mismo numerador de cualquier cuota, que calcula
#     `.monitoreo_report_phone_blocks` y entra aquí como máscara: efectivas de
#     la plataforma cuando hay respuestas, "Completa" de la hoja cuando no.
#   - Avance meta = Efectivas / Meta; Brecha = max(0, Meta - Efectivas).
#
# No hay campo nuevo en la configuración: la meta única se deduce de lo que ya
# se declara (ver `.monitoreo_phone_meta_unica`).

.MONITOREO_PHONE_META_UNICA <- ".meta_unica"
.MONITOREO_PHONE_META_UNICA_VALOR <- "Total"
.MONITOREO_PHONE_META_UNICA_ACTOR <- "Total"
.MONITOREO_PHONE_META_UNICA_ROTULO <- "Meta del estudio"

.monitoreo_phone_meta_unica_objetivo <- function(cfg) {
  objetivo <- .monitoreo_int((cfg %||% list())$objetivo_total, NA_integer_)
  if (is.finite(objetivo) && objetivo > 0L) as.integer(objetivo) else NA_integer_
}

#' Indica si el estudio telefónico se mide contra una meta única.
#'
#' Lo es cuando declara un objetivo total mayor que cero y no tiene ningún eje
#' de cuota: ni `control_vars`, ni metas con filtros, ni columnas de la base
#' que el motor toma como eje por su nombre (`distrito`, `grupo`, `dim_actor`
#' y las demás de `.monitoreo_report_phone_quota_vars`).
#'
#' @param phone base telefónica (data frame).
#' @param cfg configuración de Monitoreo ya normalizada.
#' @param variables ejes ya resueltos por el llamador; `NULL` los calcula.
#' @return `TRUE` o `FALSE`.
#' @keywords internal
.monitoreo_phone_meta_unica <- function(phone, cfg = list(), variables = NULL) {
  if (is.null(phone) || !is.data.frame(phone) || !nrow(phone)) return(FALSE)
  cfg <- cfg %||% list()
  if (!is.finite(.monitoreo_phone_meta_unica_objetivo(cfg))) return(FALSE)
  declaradas <- .monitoreo_chr_vec(cfg$control_vars %||% cfg$variables_control %||% list())
  if (any(nzchar(declaradas))) return(FALSE)
  for (g in cfg$goals %||% list()) {
    if (!is.list(g)) next
    filtros <- g$filters %||% g$filtros %||% list()
    if (!is.list(filtros)) next
    filtros <- filtros[!vapply(filtros, is.null, logical(1))]
    if (length(filtros)) return(FALSE)
  }
  if (is.null(variables)) variables <- .monitoreo_report_phone_quota_vars(phone, cfg)
  !length(variables)
}

#' La fila de `cuotas_variable` de un estudio con meta única.
#'
#' Recibe las máscaras que `.monitoreo_report_phone_quota_df` ya calculó para
#' las cuotas normales; aquí no se recalcula ningún estado.
#'
#' @param cfg configuración normalizada (de ahí sale la meta).
#' @param effective_mask,states,no_barrido_mask vectores por fila del listado.
#' @param origen de dónde sale el numerador: `kobo`, `hoja` o `mixto`.
#' @return data frame de una fila con las columnas del bloque, o vacío.
#' @keywords internal
.monitoreo_phone_meta_unica_quota_df <- function(cfg, effective_mask, states, no_barrido_mask, origen) {
  meta <- .monitoreo_phone_meta_unica_objetivo(cfg)
  universe <- length(states)
  if (!is.finite(meta) || !universe) return(data.frame())
  effective <- as.integer(sum(effective_mask, na.rm = TRUE))
  out <- data.frame(
    Actor = .MONITOREO_PHONE_META_UNICA_ACTOR,
    Variable = .MONITOREO_PHONE_META_UNICA,
    Valor = .MONITOREO_PHONE_META_UNICA_VALOR,
    Universo = as.integer(universe),
    Meta = meta,
    Efectivas = effective,
    Parciales = as.integer(sum(states == "Parcial", na.rm = TRUE)),
    `Rechazos telefónicos` = as.integer(sum(states == "Rechazo", na.rm = TRUE)),
    `No barridos` = as.integer(sum(no_barrido_mask, na.rm = TRUE)),
    Origen = origen,
    `Avance meta` = round(100 * effective / meta, 1),
    Brecha = as.integer(max(0L, meta - effective)),
    `Estado cuota` = if (effective >= meta) "Cumple" else "Brecha",
    check.names = FALSE,
    stringsAsFactors = FALSE
  )
  # El objetivo total es una meta declarada: se marca con el mismo contrato que
  # las demás cuotas (ADR 0126) mediante la meta equivalente a esta fila.
  declarada <- list(filters = stats::setNames(list(.MONITOREO_PHONE_META_UNICA_VALOR), .MONITOREO_PHONE_META_UNICA), meta = meta)
  .monitoreo_cuotas_marcar_telefonico(out, list(declarada))
}

#' Columnas de valores con las que se arma la serie diaria por variable.
#'
#' Con meta única añade la columna sintética (todo el listado vale "Total") a
#' una COPIA de las columnas de cuota: la lista original sigue sin ella, y es
#' la que alimenta el detalle por caso y las colas de Control.
#'
#' @param columnas lista con nombre, un vector de valores por variable de cuota.
#' @param quotas el bloque `cuotas_variable` ya calculado.
#' @param n filas del listado telefónico.
#' @keywords internal
.monitoreo_phone_meta_unica_columnas_dia <- function(columnas, quotas, n) {
  variables <- if (is.data.frame(quotas) && "Variable" %in% names(quotas)) as.character(quotas$Variable) else character(0)
  if (!.MONITOREO_PHONE_META_UNICA %in% variables) return(columnas)
  columnas[[.MONITOREO_PHONE_META_UNICA]] <- rep(.MONITOREO_PHONE_META_UNICA_VALOR, n)
  columnas
}

# ---- PDF de avance -----------------------------------------------------------

#' Indica si una dimensión de cuota del modelo del PDF es la meta única.
#' @keywords internal
.monitoreo_phone_meta_unica_dimension <- function(dimension) {
  identical(as.character(dimension %||% ""), .MONITOREO_PHONE_META_UNICA)
}

#' Rótulos de las dimensiones de cuota con la meta única ya nombrada.
#'
#' La constante interna no puede llegar al documento del cliente.
#' @keywords internal
.monitoreo_phone_meta_unica_rotulos <- function(labels) {
  if (.MONITOREO_PHONE_META_UNICA %in% names(labels)) {
    labels[[.MONITOREO_PHONE_META_UNICA]] <- .MONITOREO_PHONE_META_UNICA_ROTULO
  }
  labels
}

#' Título del avance por cuota: "Avance" con meta única, "Avance por <eje>" con ejes.
#'
#' @param dimension dimensión principal del modelo.
#' @param labels rótulos legibles por dimensión (`model$quota_labels`).
#' @keywords internal
.monitoreo_phone_meta_unica_titulo <- function(dimension, labels = NULL) {
  dimension <- as.character(dimension %||% "")
  if (.monitoreo_phone_meta_unica_dimension(dimension) || !nzchar(dimension)) return("Avance")
  labels <- unlist(labels %||% list())
  rotulo <- if (!is.null(labels) && dimension %in% names(labels)) labels[[dimension]] else dimension
  paste("Avance por", .mtav_en_frase(rotulo))
}

# La hoja interna de Sheets publica las cuotas y su serie diaria tal como salen del motor: con meta única, la
# celda de la variable diría ".meta_unica". Se rotula como en el PDF.
.monitoreo_phone_meta_unica_rotular_df <- function(df) {
  if (!is.data.frame(df) || !nrow(df)) return(df)
  for (col in names(df)) {
    if (!is.character(df[[col]])) next
    hit <- !is.na(df[[col]]) & df[[col]] == .MONITOREO_PHONE_META_UNICA
    if (any(hit)) df[[col]][hit] <- .MONITOREO_PHONE_META_UNICA_ROTULO
  }
  df
}
