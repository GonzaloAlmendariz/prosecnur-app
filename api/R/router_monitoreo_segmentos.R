# =============================================================================
# router_monitoreo_segmentos.R — Monitoreo › Avance › Por segmento
#
#   GET  /api/monitoreo/segmentos        públicos, columnas de corte y tablas
#   POST /api/monitoreo/segmentos        guarda los cortes elegidos
#   POST /api/monitoreo/segmentos/xlsx   Excel del informe (una hoja por corte
#                                        y "Todos los cortes")
#
# Los cortes viven en `s$monitoreo_segmentos` y viajan en el `.pulso` (solo
# público y nombre de columna). El estado por persona sale del corte ya armado
# (`client_report$estado_marco`): aquí no se rehace el cruce. El cálculo está en
# `monitoreo_acreditacion_segmentos.R` y las salidas en
# `monitoreo_acreditacion_segmentos_salidas.R`.
# =============================================================================

.MPSEG_SCHEMA <- "monitoreo_segmentos_v1"

.mpseg_config <- function(sid) {
  cfg <- session_get(sid)$monitoreo_segmentos
  if (!is.list(cfg) || !identical(cfg$schema, .MPSEG_SCHEMA)) list(schema = .MPSEG_SCHEMA, cortes = list()) else cfg
}

# Cortes del corte vigente con su estado por persona, en el orden en que se
# buscan: el avance de la apertura, el tablero completo y los de cada alcance.
.mpseg_reportes_candidatos <- function(s) {
  claves <- c("monitoreo_dashboard_cache_advance_summary", "monitoreo_dashboard_cache_full",
              "monitoreo_dashboard_cache", "monitoreo_dashboard_cache_queries_summary",
              "monitoreo_dashboard_cache_phone_summary")
  out <- lapply(claves, function(k) s[[k]]$acreditacion_reports$client_report)
  entradas <- s$monitoreo_snapshot$acreditacion_report_cache$entries %||% list()
  c(out, lapply(entradas, function(e) e$dashboard$acreditacion_reports$client_report))
}

# Marco con estado, memoizado por huella del snapshot y del reporte: unir 45 mil
# filas en cada GET sería pagar lo mismo una y otra vez.
.mpseg_marco_cache <- new.env(parent = emptyenv())

.mpseg_marco_sesion <- function(sid) {
  s <- session_get(sid)
  data <- s$monitoreo_snapshot$data
  if (!is.data.frame(data) || !nrow(data)) return(list(estado = "sin_corte", marco = NULL))
  synced <- .mcm_chr(s$monitoreo_snapshot$synced_at)
  for (cliente in .mpseg_reportes_candidatos(s)) {
    em <- cliente$estado_marco
    if (!is.data.frame(em) || !nrow(em)) next
    huella <- paste(sid, synced, nrow(data), ncol(data), nrow(em), .mcm_chr(cliente$generated_at), sep = "\r")
    hit <- .mpseg_marco_cache[[sid]]
    if (is.list(hit) && identical(hit$huella, huella)) return(list(estado = "listo", marco = hit$marco))
    marco <- monitoreo_segmentos_marco(data, em)
    if (is.null(marco)) next
    assign(sid, list(huella = huella, marco = marco), envir = .mpseg_marco_cache)
    return(list(estado = "listo", marco = marco))
  }
  # Sin estado guardado: si la sesión ya tiene el cruce de Consultas, se arma de
  # ahí (segundos) y se memoiza; si no, el cruce todavía se está preparando.
  rollup <- .mcm_case_rollup(sid)
  if (is.list(rollup) && length(rollup)) {
    huella <- paste(sid, synced, nrow(data), ncol(data), "rollup", length(rollup), sep = "\r")
    hit <- .mpseg_marco_cache[[sid]]
    if (is.list(hit) && identical(hit$huella, huella)) return(list(estado = "listo", marco = hit$marco))
    cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
    datos <- .monitoreo_filter_disabled_collectors(data, cfg)
    em <- .monitoreo_marco_estado_df(datos, cfg$monitoreo_profile %||% list(), rollup)
    marco <- monitoreo_segmentos_marco(data, em)
    if (!is.null(marco)) {
      assign(sid, list(huella = huella, marco = marco), envir = .mpseg_marco_cache)
      return(list(estado = "listo", marco = marco))
    }
  }
  list(estado = "preparando", marco = NULL)
}

.mpseg_aviso_preparando <- "Monitoreo está armando el cruce del corte; el avance por segmento aparece al terminar."

.mpseg_registros <- function(df) {
  if (!is.data.frame(df) || !nrow(df)) return(list())
  lapply(seq_len(nrow(df)), function(i) as.list(df[i, , drop = FALSE]))
}

.mpseg_corte_respuesta <- function(corte) {
  if (!is.null(corte$filas)) corte$filas <- .mpseg_registros(corte$filas)
  corte
}

monitoreo_segmentos_estado <- function(sid) {
  s <- session_get(sid)
  cfg <- .mpseg_config(sid)
  base <- list(ok = TRUE, corte = .mcm_chr(s$monitoreo_snapshot$synced_at), min_celda = .mpseg_min_celda(cfg))
  st <- .mpseg_marco_sesion(sid)
  if (!identical(st$estado, "listo")) {
    return(c(base, list(
      preparando = identical(st$estado, "preparando"),
      publicos = list(),
      cortes = lapply(cfg$cortes %||% list(), function(q) list(id = .mcm_chr(q$id), actor = .mcm_chr(q$actor), variable = .mcm_chr(q$variable), rotulo = .mcm_chr(q$rotulo %||% q$variable))),
      avisos = if (identical(st$estado, "preparando")) list(.mpseg_aviso_preparando) else list()
    )))
  }
  c(base, list(
    preparando = FALSE,
    publicos = monitoreo_segmentos_publicos(st$marco),
    # Un corte que coincide con una cuota con metas se lee contra la meta, como en el PDF.
    cortes = lapply(monitoreo_segmentos_con_metas(monitoreo_segmentos_cortes(st$marco, cfg$cortes %||% list(), min_celda = .mpseg_min_celda(cfg)),
                                                  .mcu_config(sid)$cuotas), .mpseg_corte_respuesta),
    avisos = list()
  ))
}

# Limpia lo que llega del front: público y columna de texto, un id estable por
# corte y sin dos cortes iguales.
.mpseg_cortes_entrada <- function(cortes) {
  out <- list()
  vistos <- character(0)
  for (q in cortes %||% list()) {
    actor <- .mcm_chr(q$actor)
    variable <- .mcm_chr(q$variable)
    if (!nzchar(actor) || !nzchar(variable)) {
      stop_api(400, "E_MONITOREO_SEGMENTO", "Cada corte necesita un público y una columna del marco.")
    }
    clave <- paste(.monitoreo_text_key(actor), .monitoreo_text_key(variable), sep = "::")
    if (clave %in% vistos) next
    vistos <- c(vistos, clave)
    id <- .mcm_chr(q$id)
    if (!nzchar(id)) id <- paste0("seg-", substr(digest::digest(clave), 1, 8))
    rotulo <- substr(trimws(.mcm_chr(q$rotulo)), 1L, 80L)
    corte <- list(id = id, actor = actor, variable = variable)
    # Sólo se guarda un nombre distinto del de la columna.
    if (nzchar(rotulo) && !identical(rotulo, variable)) corte$rotulo <- rotulo
    out[[length(out) + 1L]] <- corte
  }
  out
}

# Personas mínimas para publicar una categoría sola; 0 publica todas. Lo
# decide el estudio y viaja con los cortes.
.mpseg_min_celda <- function(cfg) {
  n <- suppressWarnings(as.integer(cfg$min_celda %||% .MPSEG_MIN_CELDA)[1])
  if (is.na(n) || n < 0L) .MPSEG_MIN_CELDA else n
}

monitoreo_segmentos_guardar <- function(sid, cortes, min_celda = NULL) {
  previo <- .mpseg_config(sid)
  session_set(sid, "monitoreo_segmentos", list(
    schema = .MPSEG_SCHEMA,
    cortes = .mpseg_cortes_entrada(cortes),
    min_celda = .mpseg_min_celda(list(min_celda = min_celda %||% previo$min_celda))
  ))
  monitoreo_segmentos_estado(sid)
}

#' Cortes del informe, con sus tablas, para el PDF y el Excel.
#'
#' `publicos` elige de qué públicos van los cortes; NULL o vacío, ninguno en el
#' PDF (es una sección opcional) y todos en el Excel (`todos_si_vacio`).
#' @keywords internal
monitoreo_segmentos_para_informe <- function(sid, publicos = NULL, todos_si_vacio = FALSE) {
  publicos <- unique(trimws(as.character(unlist(publicos %||% list(), use.names = FALSE))))
  publicos <- publicos[nzchar(publicos) & !is.na(publicos)]
  if (!length(publicos) && !isTRUE(todos_si_vacio)) return(NULL)
  st <- .mpseg_marco_sesion(sid)
  if (!identical(st$estado, "listo")) {
    stop_api(409, "E_MONITOREO_SEGMENTO_PREPARANDO", .mpseg_aviso_preparando)
  }
  cfg <- .mpseg_config(sid)
  cortes <- cfg$cortes %||% list()
  if (length(publicos)) cortes <- Filter(function(q) .mcm_chr(q$actor) %in% publicos, cortes)
  tablas <- Filter(function(q) is.null(q$aviso), monitoreo_segmentos_cortes(st$marco, cortes, min_celda = .mpseg_min_celda(cfg)))
  # Un corte que coincide con una cuota con metas se lee contra la meta.
  tablas <- monitoreo_segmentos_con_metas(tablas, .mcu_config(sid)$cuotas)
  list(cortes = tablas, publicos = monitoreo_segmentos_publicos(st$marco), min_celda = .mpseg_min_celda(cfg))
}

monitoreo_segmentos_xlsx_sesion <- function(sid, publicos = NULL) {
  s <- session_get(sid)
  informe <- monitoreo_segmentos_para_informe(sid, publicos, todos_si_vacio = TRUE)
  if (!length(informe$cortes)) {
    stop_api(409, "E_MONITOREO_SEGMENTO_SIN_CORTES", "Agrega al menos un corte en Avance › Por segmento antes de exportar.")
  }
  dir <- file.path(s$dir, "downloads")
  dir.create(dir, recursive = TRUE, showWarnings = FALSE)
  path <- file.path(dir, paste0("avance_por_segmento_", format(Sys.time(), "%Y%m%d%H%M%S"), ".xlsx"))
  monitoreo_segmentos_xlsx(informe, path, corte = .mcm_chr(s$monitoreo_snapshot$synced_at),
                           metas = .mpsegm_tablas_metas_sesion(sid))
  meta <- entregable_registrar(sid, path, "monitoreo_avance_segmentos")
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                            cortes = length(informe$cortes)), meta)
}

mount_monitoreo_segmentos <- function(pr) {
  pr |>
    plumber::pr_get("/api/monitoreo/segmentos", wrap_endpoint(function(req, res, ...) {
      monitoreo_segmentos_estado(.monitoreo_session(req, res))
    })) |>
    plumber::pr_post("/api/monitoreo/segmentos", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      monitoreo_segmentos_guardar(sid, parsed$cortes %||% list(), parsed$min_celda)
    })) |>
    plumber::pr_post("/api/monitoreo/segmentos/xlsx", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      monitoreo_segmentos_xlsx_sesion(sid, parsed$publicos)
    }))
}
