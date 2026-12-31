# =============================================================================
# monitoreo_reporte_territorial.R: el avance de los PDF territoriales
# =============================================================================
#
# Los PDF de avance y de producción armaban su propio tablero sin el contexto
# de Hojas de ruta: sin cuotas, sin UMP y sin responsables, y con cifras que no
# eran las de la pantalla. Aquí se les entrega el tablero de la sesión, el mismo
# que leen la pantalla y la hoja de cálculo.
# =============================================================================

#' El corte con el tablero de la sesión, para armar un PDF territorial.
#'
#' En las otras familias devuelve el corte sin cambios: sus reportes no dependen
#' de Hojas de ruta. Si el estudio tiene un diseño con cuotas y el tablero salió
#' sin meta, el PDF no se genera y el error dice la causa.
#'
#' @param sid la sesión.
#' @param snapshot el corte (`monitoreo_snapshot`).
#' @param cfg la configuración de Monitoreo.
#' @param audience "client" (avance) o "internal" (producción).
#' @return el corte, con `dashboard` si la familia es territorial.
#' @keywords internal
monitoreo_corte_para_pdf <- function(sid, snapshot, cfg, audience = "client") {
  if (is.null(snapshot) || !is.data.frame(snapshot$data) || !nrow(snapshot$data)) return(snapshot)
  cfg <- monitoreo_normalize_config(cfg, snapshot$data)
  familia <- detect_monitoreo_family(config = cfg, data = snapshot$data)
  if (!identical(.monitoreo_publication_engine_family(familia), "territorial")) return(snapshot)
  tablero <- .monitoreo_dashboard_for_session(
    sid, snapshot$data, cfg,
    include_reports = TRUE,
    report_scope = .monitoreo_publication_report_scope(familia, audience)
  )
  meta <- suppressWarnings(as.numeric(tablero$territorial_reports$kpis$meta %||% NA_real_))[1]
  if ((!is.finite(meta) || meta <= 0) && .mrt_estudio_con_diseno(session_get(sid), cfg)) {
    stop_api(409, "E_MONITOREO_PDF_SIN_CUOTAS", paste(
      "No se pudieron leer las cuotas de Hojas de ruta de la fase activa, y sin ellas el PDF saldría",
      "con un avance distinto al de la app. Revisa la muestra de esa fase en Hojas de ruta y vuelve a generarlo."
    ))
  }
  snapshot$dashboard <- tablero
  snapshot
}

# ¿La fase activa tiene una muestra o unas cuotas contra las que medir?
.mrt_estudio_con_diseno <- function(s, cfg) {
  fase <- .monitoreo_territorial_phase(cfg$territorial$active_route_phase, "pilot")
  corrida <- (s$hojas_ruta_runs %||% list())[[fase]]
  salidas <- corrida$workspace_outputs %||% corrida$outputs %||% list()
  cuota <- salidas$quota %||% salidas$quota_preview %||% list()
  muestra <- salidas$sample %||% salidas$sample_preview %||% list()
  envio <- tryCatch(.mcamp_territorial_envio(s, fase), error = function(e) NULL)
  isTRUE(suppressWarnings(as.numeric(cuota$n_objetivo %||% 0))[1] > 0) || length(muestra$blocks) > 0L || !is.null(envio)
}

#' Un porcentaje con un decimal, redondeado como en la pantalla.
#'
#' `sprintf("%.1f")` lleva 62.25 a 62.2 y la interfaz lo muestra como 62.3: el
#' mismo avance salía con dos cifras según dónde se leyera.
#' @param x el porcentaje, de 0 a 100.
#' @keywords internal
monitoreo_pct_un_decimal <- function(x) {
  x <- suppressWarnings(as.numeric(x))
  sprintf("%.1f%%", floor(abs(x) * 10 + 0.5 + 1e-9) / 10 * ifelse(x < 0, -1, 1))
}

# Las filas de cada página, para que ninguna quede fuera del documento.
.mrt_paginas <- function(n, por_pagina = 6L) {
  if (n < 1L) return(list(integer(0)))
  unname(split(seq_len(n), ceiling(seq_len(n) / por_pagina)))
}

# "Distritos 7 a 8 de 8" cuando el listado ocupa más de una página.
.mrt_tramo <- function(filas, n) {
  if (length(filas) == n) return("")
  if (length(filas) == 1L) return(sprintf(" Distrito %d de %d.", filas, n))
  sprintf(" Distritos %d a %d de %d.", min(filas), max(filas), n)
}
