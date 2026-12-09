# =============================================================================
# monitoreo_lecturas.R — historial de lecturas del campo, los cuatro modos
# =============================================================================
#
# Cada "Actualizar" que termina deja una lectura: cuándo se leyó, el corte que
# trajo y la cifra de Avance que muestra la barra después de leer (cuentan para
# la meta y la meta). Con eso la barra dice cuánto movió cada lectura y el
# proyecto, al abrirse, puede contar lo que pasó en la última.
#
# Clave de sesión persistible `monitoreo_lecturas` (viaja en el .pulso): lista de
# list(id, leida_en, modo, corte, cuentan, meta, por_revisar), la más reciente
# primero, con un tope de 200. La cifra la manda la app porque cada modo arma su
# píldora de Avance con su propia regla (territorial cuenta UMP, Multiactor
# efectivas por público); el motor no la recalcula. Una lectura igual a la
# anterior (mismo corte y mismas cifras) no se anota dos veces. Un .pulso
# anterior no trae la clave y se lee como vacía.
#
# Territorial conserva además su `monitoreo_territorial_update_history` (qué
# formulario y versión se leyó); esta lista es la de la cifra, común a todos.
# =============================================================================

.MONITOREO_LECTURAS_CLAVE <- "monitoreo_lecturas"
.MONITOREO_LECTURAS_TOPE <- 200L

.monitoreo_lecturas_entero <- function(x) {
  x <- suppressWarnings(as.numeric(.monitoreo_scalar(x, NA_character_)))
  if (length(x) != 1L || is.na(x) || !is.finite(x)) return(NA_integer_)
  as.integer(round(x))
}

#' Lista de lecturas normalizada. Una entrada sin fecha de lectura o sin cifra
#' de Avance no se conserva (solo puede venir de un estado dañado).
#' @noRd
.monitoreo_lecturas_normalizar <- function(x) {
  lista <- if (is.list(x) && !is.data.frame(x) && !is.null(x$lecturas)) x$lecturas else x
  if (is.data.frame(lista)) lista <- lapply(seq_len(nrow(lista)), function(i) as.list(lista[i, , drop = FALSE]))
  if (!is.list(lista) || !length(lista)) return(list())
  out <- lapply(lista, function(l) {
    if (!is.list(l)) return(NULL)
    leida_en <- trimws(.monitoreo_scalar(l$leida_en, ""))
    cuentan <- .monitoreo_lecturas_entero(l$cuentan)
    if (!nzchar(leida_en) || is.na(cuentan)) return(NULL)
    meta <- .monitoreo_lecturas_entero(l$meta)
    por_revisar <- .monitoreo_lecturas_entero(l$por_revisar)
    list(
      id = .monitoreo_scalar(l$id, paste0("lectura-", leida_en)),
      leida_en = leida_en,
      modo = trimws(.monitoreo_scalar(l$modo, "")),
      corte = trimws(.monitoreo_scalar(l$corte, "")),
      cuentan = cuentan,
      meta = if (is.na(meta)) NULL else meta,
      por_revisar = if (is.na(por_revisar)) NULL else por_revisar
    )
  })
  Filter(Negate(is.null), out)
}

.monitoreo_lecturas_de_sesion <- function(s) {
  .monitoreo_lecturas_normalizar((s %||% list())[[.MONITOREO_LECTURAS_CLAVE]])
}

#' Anota una lectura al principio de la lista. Si la última anotada tiene el
#' mismo modo, corte y cifras, no se repite. Devuelve list(lecturas, anotada).
#' @noRd
monitoreo_lecturas_anotar <- function(lecturas, entrada, ahora = .monitoreo_now_iso()) {
  lecturas <- .monitoreo_lecturas_normalizar(lecturas)
  if (!is.list(entrada)) entrada <- list()
  cuentan <- .monitoreo_lecturas_entero(entrada$cuentan)
  if (is.na(cuentan) || cuentan < 0L) {
    stop_api(400, "E_MONITOREO_LECTURA_CIFRA", "La lectura no trae la cifra de Avance que muestra la barra.")
  }
  nueva <- .monitoreo_lecturas_normalizar(list(list(
    id = paste0("lectura-", gsub("[^0-9]", "", ahora), "-", sample.int(9999L, 1L)),
    leida_en = ahora,
    modo = entrada$modo,
    corte = entrada$corte,
    cuentan = cuentan,
    meta = entrada$meta,
    por_revisar = entrada$por_revisar
  )))[[1]]
  if (length(lecturas)) {
    ultima <- lecturas[[1]]
    misma <- identical(ultima$modo, nueva$modo) && identical(ultima$corte, nueva$corte) &&
      identical(ultima$cuentan, nueva$cuentan) && identical(ultima$meta, nueva$meta) &&
      identical(ultima$por_revisar, nueva$por_revisar)
    if (misma) return(list(lecturas = lecturas, anotada = FALSE))
  }
  lecturas <- c(list(nueva), lecturas)
  if (length(lecturas) > .MONITOREO_LECTURAS_TOPE) lecturas <- lecturas[seq_len(.MONITOREO_LECTURAS_TOPE)]
  list(lecturas = lecturas, anotada = TRUE)
}

mount_monitoreo_lecturas <- function(pr) {
  ruta <- "/api/monitoreo/lecturas"
  pr |>
    plumber::pr_get(ruta, wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      list(ok = TRUE, lecturas = .monitoreo_lecturas_de_sesion(session_get(sid)))
    })) |>
    plumber::pr_post(ruta, wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      hecho <- monitoreo_lecturas_anotar(.monitoreo_lecturas_de_sesion(session_get(sid)), parsed)
      if (isTRUE(hecho$anotada)) {
        session_set(sid, "monitoreo_lecturas", hecho$lecturas)
        .monitoreo_mark_project_dirty_if_open(sid)
      }
      list(ok = TRUE, anotada = hecho$anotada, lecturas = hecho$lecturas)
    }))
}
