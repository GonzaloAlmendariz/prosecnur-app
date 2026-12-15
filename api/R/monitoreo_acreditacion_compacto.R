# El estado de Monitoreo de acreditación, sin copias, para guardarlo o pasarlo
# a otro proceso.
#
# Medido con DCI (2026-12-15, 58.120 filas, 54.702 contactos): la sesión recién
# abierta ocupaba 2.5 GB. Dos causas, ninguna con información propia:
#
#   1. El mismo tablero en dos sitios. El router deja el tablero de cada scope
#      en `monitoreo_dashboard_cache_<scope>` y también en el corte guardado
#      (`monitoreo_snapshot$acreditacion_report_cache`, o
#      `monitoreo_snapshot$dashboard` para `full`). En memoria es un solo
#      objeto, pero `saveRDS` lo escribe dos veces y al abrir quedan dos copias
#      (398 MB el `full` de DCI).
#   2. `case_rollup` repite `cases`. Son los mismos casos deduplicados (204 MB
#      cada uno con DCI): en memoria comparten sus elementos, pero serializados
#      se escriben dos veces y al abrir son dos copias.
#
# Al guardar (`.pulso_strip_caches`) y al pasar la sesión al worker del warm
# start, lo primero va como referencia al corte guardado y `case_rollup` va como posiciones dentro de
# `cases` (`indices_v1`, base 0). Al abrir (`load_pulso`) y al leer la sesión
# en el worker se vuelve a armar con `cases[posiciones]`, que comparte los
# casos. Un `.pulso` guardado antes trae `case_rollup` en registros y se lee
# tal cual; si un `case_rollup` no calza idéntico con `cases`, se guarda en
# registros como siempre.

.MONITOREO_ROLLUP_COMPACTO <- "rollup_indices_v1"

.monitoreo_acr_rollup_compactar_iq <- function(iq) {
  if (!is.list(iq) || !is.list(iq$cases) || !length(iq$cases)) return(iq)
  rollup <- iq$case_rollup
  if (!is.list(rollup) || !length(rollup) || !is.null(names(rollup))) return(iq)
  transporte <- .monitoreo_transporte_indices(rollup, iq$cases)
  if (!identical(transporte$formato, "indices_v1")) return(iq)
  iq$case_rollup <- list(formato = .MONITOREO_ROLLUP_COMPACTO, posiciones = as.integer(unclass(transporte$indices)))
  iq
}

.monitoreo_acr_rollup_expandir_iq <- function(iq) {
  if (!is.list(iq)) return(iq)
  rollup <- iq$case_rollup
  if (!is.list(rollup) || !identical(rollup$formato, .MONITOREO_ROLLUP_COMPACTO)) return(iq)
  posiciones <- as.integer(rollup$posiciones) + 1L
  casos <- iq$cases %||% list()
  # Posiciones fuera de `cases` sólo salen de un archivo dañado: sin rollup, la
  # bandeja se rearma desde los datos (`.monitoreo_acreditacion_queries_hidratadas`).
  iq$case_rollup <- if (anyNA(posiciones) || any(posiciones < 1L | posiciones > length(casos))) list() else casos[posiciones]
  iq
}

# Aplica `f` a las consultas internas de un tablero.
.monitoreo_acr_tablero_iq <- function(dashboard, f) {
  if (!is.list(dashboard) || !is.list(dashboard$acreditacion_reports) ||
      !is.list(dashboard$acreditacion_reports$internal_queries)) {
    return(dashboard)
  }
  dashboard$acreditacion_reports$internal_queries <- f(dashboard$acreditacion_reports$internal_queries)
  dashboard
}

# Aplica `f` a cada tablero de acreditación que guarda la sesión.
.monitoreo_acr_tableros_sesion <- function(s, f) {
  if (!is.list(s)) return(s)
  snap <- s$monitoreo_snapshot
  if (is.list(snap)) {
    if (is.list(snap$dashboard)) snap$dashboard <- .monitoreo_acr_tablero_iq(snap$dashboard, f)
    cache <- snap$acreditacion_report_cache
    if (is.list(cache)) {
      for (grupo in c("entries", "previas")) {
        entries <- if (identical(grupo, "entries")) cache$entries else (cache$previas %||% list())$entries
        if (!is.list(entries) || !length(entries)) next
        for (clave in names(entries)) {
          if (is.list(entries[[clave]])) entries[[clave]]$dashboard <- .monitoreo_acr_tablero_iq(entries[[clave]]$dashboard, f)
        }
        if (identical(grupo, "entries")) cache$entries <- entries else cache$previas$entries <- entries
      }
      snap$acreditacion_report_cache <- cache
    }
    s$monitoreo_snapshot <- snap
  }
  for (campo in grep("^monitoreo_dashboard_cache_(?!token_)", names(s), value = TRUE, perl = TRUE)) {
    if (is.list(s[[campo]])) s[campo] <- list(.monitoreo_acr_tablero_iq(s[[campo]], f))
  }
  s
}

# Tableros guardados a los que puede apuntar un campo de sesión, por referencia.
.monitoreo_acr_tableros_guardados <- function(s) {
  snap <- s$monitoreo_snapshot %||% list()
  out <- list()
  for (entry in snap$acreditacion_report_cache$entries %||% list()) {
    if (is.list(entry) && is.list(entry$dashboard) && nzchar(.monitoreo_scalar(entry$key, ""))) {
      out[[paste0("acr:", entry$key)]] <- entry$dashboard
    }
  }
  if (is.list(snap$dashboard)) out[["snapshot_dashboard"]] <- snap$dashboard
  out
}

.monitoreo_acr_campos_tablero <- function(s) {
  grep("^monitoreo_dashboard_cache_(?!token_)", names(s), value = TRUE, perl = TRUE)
}

.monitoreo_acr_es_referencia <- function(x) {
  is.list(x) && length(x) == 1L && identical(names(x), ".tablero_guardado")
}

#' Los tableros por scope que ya están en el corte guardado van como referencia.
#'
#' El router deja el mismo tablero en `monitoreo_dashboard_cache_<scope>` y en
#' el corte guardado. Al guardar, el campo de sesión pasa a ser
#' `list(.tablero_guardado = "acr:<clave>")` (o `"snapshot_dashboard"`) con su
#' token intacto, y al abrir se vuelve a enlazar al MISMO objeto del corte
#' (`.monitoreo_acr_enlazar_tableros`). Así el `.pulso` no lo guarda dos veces
#' y los lectores que van directo a la sesión (Mailchimp, cuotas, segmentos,
#' carga por lote, la tarjeta "por revisar") lo encuentran al abrir sin que
#' nadie pida antes Consultas. `identical()` compara primero la dirección, así
#' que el caso normal (el mismo objeto) no recorre el reporte.
#' @keywords internal
.monitoreo_acr_tableros_como_referencia <- function(s) {
  guardados <- .monitoreo_acr_tableros_guardados(s)
  if (!length(guardados)) return(s)
  for (campo in .monitoreo_acr_campos_tablero(s)) {
    dashboard <- s[[campo]]
    if (!is.list(dashboard) || .monitoreo_acr_es_referencia(dashboard)) next
    hit <- which(vapply(guardados, function(g) identical(g, dashboard), logical(1)))
    if (length(hit)) s[campo] <- list(list(.tablero_guardado = names(guardados)[[hit[[1]]]]))
  }
  s
}

#' Vuelve a enlazar los campos de sesión al tablero del corte guardado.
#'
#' Una referencia sin su tablero (un corte que ya no está) se borra con su
#' token: un token sin su tablero validaría otro. Un `.pulso` guardado antes
#' trae copias idénticas, que se cambian por el objeto del corte.
#' @keywords internal
.monitoreo_acr_enlazar_tableros <- function(s) {
  guardados <- .monitoreo_acr_tableros_guardados(s)
  quitar <- character(0)
  for (campo in .monitoreo_acr_campos_tablero(s)) {
    valor <- s[[campo]]
    if (.monitoreo_acr_es_referencia(valor)) {
      destino <- guardados[[.monitoreo_scalar(valor$.tablero_guardado, "")]]
      if (is.list(destino)) {
        s[campo] <- list(destino)
      } else {
        quitar <- c(quitar, campo, sub("^monitoreo_dashboard_cache_", "monitoreo_dashboard_cache_token_", campo))
      }
      next
    }
    if (!is.list(valor) || !length(guardados)) next
    hit <- which(vapply(guardados, function(g) identical(g, valor), logical(1)))
    if (length(hit)) s[campo] <- list(guardados[[hit[[1]]]])
  }
  # `.session_state_clear` y no `s[[x]] <- NULL`, por el partial matching de `$`.
  if (length(quitar)) s <- .session_state_clear(s, quitar)
  s
}

#' Deja listo el transporte de los tableros enlazados que lo traen guardado.
#'
#' El router sirve el campo de sesión (`dashboard_source = "cache"`) y pasa
#' por el memo de `.monitoreo_acreditacion_dashboard_para_cliente`, que se
#' indexa por la dirección del tablero: se siembra con la del objeto enlazado.
#' @keywords internal
.monitoreo_acr_sembrar_enlazados <- function(s) {
  entries <- ((s$monitoreo_snapshot %||% list())$acreditacion_report_cache %||% list())$entries %||% list()
  for (entry in entries) {
    if (!is.list(entry) || !is.list(entry$dashboard) || !is.list(entry$cliente)) next
    familia <- .monitoreo_scalar(entry$cliente$family, "")
    cliente <- .monitoreo_acr_cliente_de_entrada(entry, familia)
    if (!is.null(cliente)) .monitoreo_acr_cliente_sembrar(entry$dashboard, familia, .monitoreo_acr_cliente_salida(entry$dashboard, cliente))
  }
  invisible(NULL)
}

#' La sesión sin copias, para `state.rds` o para el worker.
#' @keywords internal
.monitoreo_acr_compactar_sesion <- function(s) {
  s <- .monitoreo_acr_tableros_como_referencia(s)
  .monitoreo_acr_tableros_sesion(s, .monitoreo_acr_rollup_compactar_iq)
}

#' Pasa al esquema actual un corte guardado con v4.
#'
#' v4 -> v5 no cambió ningún número, sólo cómo se guarda
#' (monitoreo_acreditacion_cache.R). Una entrada v4 es una entrada v5 válida
#' con otra clave: se recalcula la clave con sus mismos `report_scope`,
#' `snapshot_hash` y `config_hash`, y el lookup la revalida como a cualquier
#' otra. Sin esto, el primer `.pulso` abierto tras actualizar servía cada scope
#' como "corte de versión anterior", sin transporte guardado, hasta el próximo
#' sync.
#' @keywords internal
.monitoreo_acr_cache_migrar_v4 <- function(s) {
  cache <- (s$monitoreo_snapshot %||% list())$acreditacion_report_cache
  if (!is.list(cache) || !identical(.monitoreo_scalar(cache$schema, ""), "monitoreo_acreditacion_report_cache_v4")) return(s)
  entries <- list()
  for (entry in cache$entries %||% list()) {
    if (!is.list(entry) || !is.list(entry$dashboard)) next
    clave <- .monitoreo_cache_digest(list(
      schema = .MONITOREO_ACR_CACHE_SCHEMA,
      report_scope = entry$report_scope,
      snapshot_hash = entry$snapshot_hash,
      config_hash = entry$config_hash
    ))
    entry$key <- clave
    entries[[clave]] <- entry
  }
  migrado <- list(schema = .MONITOREO_ACR_CACHE_SCHEMA, entries = entries)
  # Lo que el v4 ya traía de versiones anteriores sigue como estaba.
  if (is.list(cache$previas)) migrado$previas <- cache$previas
  s$monitoreo_snapshot$acreditacion_report_cache <- migrado
  s
}

#' La sesión leída de `state.rds` o del worker, con `case_rollup` en registros.
#'
#' Quita también los tableros duplicados de un `.pulso` guardado antes y pasa
#' su corte v4 al esquema actual.
#' @keywords internal
.monitoreo_acr_expandir_sesion <- function(s) {
  s <- .monitoreo_acr_cache_migrar_v4(s)
  s <- .monitoreo_acr_tableros_sesion(s, .monitoreo_acr_rollup_expandir_iq)
  s <- .monitoreo_acr_enlazar_tableros(s)
  .monitoreo_acr_sembrar_enlazados(s)
  s
}

#' `.monitoreo_acr_expandir_sesion` para abrir un proyecto: un caché que no se
#' puede leer no impide abrirlo. Se descarta el corte de acreditación y los
#' tableros por scope, y se rearman al pedirlos.
#' @keywords internal
.monitoreo_acr_expandir_sesion_segura <- function(s) {
  tryCatch(.monitoreo_acr_expandir_sesion(s), error = function(e) {
    message(sprintf("[monitoreo] corte de acreditación descartado al abrir: %s", conditionMessage(e)))
    if (is.list(s$monitoreo_snapshot)) s$monitoreo_snapshot$acreditacion_report_cache <- NULL
    campos <- .monitoreo_acr_campos_tablero(s)
    .session_state_clear(s, c(campos, sub("^monitoreo_dashboard_cache_", "monitoreo_dashboard_cache_token_", campos)))
  })
}
