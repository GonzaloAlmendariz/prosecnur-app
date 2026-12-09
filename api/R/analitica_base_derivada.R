# Base panel como base derivada de Analítica (D6 del ADR 0142; enmienda del ADR 0144).
#
# Con dos o más mediciones y la llave de persona resuelta, el analista puede analizar la base panel (una fila por
# persona, una columna por pregunta y medición) en lugar de las mediciones. Elegida, Frecuencias, Cruces y lo demás de
# Analítica la leen como cualquier base: `.load_rp_data()` y `.load_rp_sources()` devuelven la base panel con su
# instrumento (`.panel_report_context`). Ya no hacen falta las frecuencias, los cruces ni el libro propios del panel.
#
# La elección vive en la sesión (`analitica_base_derivada`), no en la config de Analítica: la config la reescribe el
# autoguardado del editor, y esta elección no es un ajuste de tablas sino de qué base se analiza. Se guarda en el
# .pulso con el resto del estado.
#
# Armar la base panel cuesta (unos 15 s con cuatro mediciones de 400 casos): se memoiza en la sesión por la firma de
# la configuración del panel y de los datos de cada medición.

ANALITICA_BASE_PANEL <- "panel"

#' La base derivada elegida: "panel" o "" (las mediciones).
.analitica_base_derivada <- function(sid) {
  s <- session_get(sid, required = FALSE)
  v <- tolower(as.character((s %||% list())$analitica_base_derivada %||% "")[1])
  if (identical(v, ANALITICA_BASE_PANEL)) ANALITICA_BASE_PANEL else ""
}

#' Elige la base derivada. `base` = "panel" o vacío para volver a las mediciones. Con "panel" exige que la base panel
#' se pueda armar (dos mediciones o más y una llave presente en todas): falla con su motivo si no.
.analitica_base_derivada_set <- function(sid, base = "") {
  base <- tolower(trimws(as.character(base %||% "")[1]))
  if (is.na(base)) base <- ""
  if (nzchar(base) && !identical(base, ANALITICA_BASE_PANEL)) {
    stop_api(400, "E_BASE_DERIVADA_DESCONOCIDA", sprintf("No existe la base derivada '%s'.", base))
  }
  if (identical(base, ANALITICA_BASE_PANEL)) {
    info <- .analitica_panel_info(sid)
    if (!isTRUE(info$available)) {
      stop_api(409, "E_PANEL_NO_DISPONIBLE",
               as.character(info$reason %||% "La base panel necesita dos mediciones o más con una llave común."))
    }
  }
  if (!identical(.analitica_base_derivada(sid), base)) {
    session_set(sid, "analitica_base_derivada", if (nzchar(base)) base else NULL)
  }
  invisible(list(base = base))
}

.analitica_panel_firma <- function(panel_cfg, data_sources) {
  forma <- lapply(data_sources, function(d) {
    list(n = nrow(d), cols = names(d), muestra = digest::digest(utils::head(d, 50L), algo = "xxhash64"),
         total = digest::digest(d, algo = "xxhash64"))
  })
  digest::digest(list(panel_cfg, forma), algo = "xxhash64")
}

#' Mapea las secciones del analista (nombres de las mediciones) a la base panel: cada pregunta trae sus columnas de
#' todas las mediciones, una al lado de la otra. Lo que no casa con ninguna columna se cae; sin nada, NULL.
.analitica_panel_mapear_secciones <- function(secs, suffixes, columnas) {
  if (is.null(secs) || !length(secs) || !length(suffixes)) return(NULL)
  out <- lapply(secs, function(vars) {
    vars <- as.character(vars)
    hit <- unlist(lapply(vars, function(v) {
      cand <- c(v, paste0(v, "_", suffixes))
      cand[cand %in% columnas]
    }), use.names = FALSE)
    unique(hit)
  })
  out <- out[vapply(out, length, integer(1)) > 0L]
  if (length(out)) out else NULL
}

#' La base panel lista para Analítica: `list(data, inst, secciones, sufijos)`. NULL si no se eligió.
.analitica_panel_derivada <- function(sid) {
  if (!identical(.analitica_base_derivada(sid), ANALITICA_BASE_PANEL)) return(NULL)
  cfg_all <- .analitica_get_config(sid)
  panel_cfg <- cfg_all$panel %||% list()
  src <- .analitica_panel_load_sources(sid, cfg_all)
  s <- session_get(sid, required = FALSE)
  # El contrato de cada medición (códigos excluidos, reglas de denominador) se aplica antes de ensanchar, mientras
  # las variables conservan su nombre original y sus dependencias de elegibilidad.
  contratadas <- instrument_analysis_apply_sources(s %||% list(), src$data_sources, src$inst_sources)
  src$data_sources <- contratadas$data_sources
  src$inst_sources <- contratadas$inst_sources
  firma <- .analitica_panel_firma(panel_cfg, src$data_sources)
  memo <- (s %||% list())$analitica_panel_derivada_memo
  if (is.list(memo) && identical(memo$firma, firma)) return(memo$valor)

  built <- .panel_wide_build(src$data_sources, src$inst_sources, panel_cfg)
  ctx <- .panel_report_context(built)
  key <- .panel_scalar(built$config$key, "")
  secciones <- .panel_report_sections_from_wide(built, ctx$data, ctx$inst)
  data <- ctx$data
  attr(data, "base_panel") <- list(
    key = key,
    sufijos = .panel_measurement_suffixes(built),
    mediciones = unname(.panel_measurement_labels(built)),
    secciones = secciones
  )
  attr(data, "instrumento_reporte") <- ctx$inst
  valor <- list(data = data, inst = ctx$inst, secciones = secciones, sufijos = .panel_measurement_suffixes(built))
  session_set_cache(sid, "analitica_panel_derivada_memo", list(firma = firma, valor = valor))
  valor
}

#' Las secciones con que Frecuencias escribe la base panel: las del analista mapeadas a las columnas del panel, o una
#' por medición si no casan.
.analitica_panel_secciones_de <- function(meta, columnas, secs_cfg) {
  if (!is.list(meta)) return(NULL)
  mapeadas <- .analitica_panel_mapear_secciones(secs_cfg, meta$sufijos %||% character(0), columnas)
  mapeadas %||% meta$secciones
}

#' Lo que `.load_rp_data()` devuelve con la base panel elegida, o NULL.
.analitica_contexto_derivado <- function(sid) {
  d <- .analitica_panel_derivada(sid)
  if (is.null(d)) return(NULL)
  list(rp_inst = d$inst, rp_data = d$data)
}

#' Lo que `.load_rp_sources()` devuelve con la base panel elegida, o NULL.
.analitica_fuentes_derivadas <- function(sid) {
  d <- .analitica_panel_derivada(sid)
  if (is.null(d)) return(NULL)
  list(
    data_sources = stats::setNames(list(d$data), ANALITICA_BASE_PANEL),
    inst_sources = stats::setNames(list(d$inst), ANALITICA_BASE_PANEL),
    instrument_analysis_audits = list()
  )
}
