# carga_monitoreo_diferencias.R — Carga › Bases: la base recibida frente al corte vigente de Monitoreo.
#
# Después de traer o cargar una base, Monitoreo sigue: entran respuestas y otras dejan de contar. Aquí se dice cuántas
# respuestas tiene cada una y, con un identificador común, cuáles son nuevas, cuáles dejaron de contar y cuáles ya no
# están en el corte. Lectura pura: actualizar la base lo decide una persona, con el mismo traslado de siempre.
#
# - Del corte cuentan las respuestas que entrarían al traslado: la misma regla (carga_monitoreo_handoff_criterio.R,
#   carga_monitoreo_handoff_publicos.R y, en territorial, la auditoría de casos).
# - De la base se lee el archivo RECIBIDO, no el limpio: un caso excluido en Validación no es una diferencia.
# - Sin identificador común se comparan los totales y se dice.
#
# "Mantener esta base" guarda el corte revisado en `carga_corte_mantenido` ({base: synced_at}). Con otro corte, la
# diferencia vuelve a mostrarse.

.CMD_TOPE_CASOS <- 500L

# Las respuestas del corte: filas del snapshot, grupo (público o fuente) y motivo ("" si cuenta). NULL sin respuestas.
.cmd_corte <- function(sid, s) {
  snapshot <- s$monitoreo_snapshot
  data <- snapshot$data
  if (!is.data.frame(data) || !nrow(data)) return(NULL)
  if (.carga_handoff_is_territorial(s, snapshot)) return(.cmd_corte_territorial(sid, s, data))
  if (identical(.carga_chr1(s$monitoreo_config$monitoreo_profile$family, ""), "acreditacion")) {
    x <- .carga_handoff_filas_de_publicos(s, data)
    if (is.null(x)) return(NULL)
    return(list(data = x$sub, grupo = x$clave, motivo = x$motivo))
  }
  cfg <- s$monitoreo_config %||% list()
  partes <- lapply(.carga_handoff_promovible_sources(s, data), function(src) {
    mask <- .carga_handoff_source_row_mask(data, src)
    if (!any(mask)) return(NULL)
    motivo <- .carga_handoff_motivos(s, data, mask)
    if (is.null(motivo)) {
      v <- .carga_handoff_resolve_validity(data[mask, , drop = FALSE], .carga_chr1(cfg$status_var, ""), .carga_handoff_valid_statuses(cfg))
      motivo <- if (nzchar(v$column)) {
        ifelse(as.character(data[[v$column]][mask]) %in% .carga_handoff_valid_statuses(cfg), "", "Con otro estado de respuesta")
      } else rep("", sum(mask))
    }
    data.frame(fila = which(mask), grupo = src$id, motivo = motivo, stringsAsFactors = FALSE)
  })
  filas <- do.call(rbind, Filter(Negate(is.null), partes))
  if (is.null(filas)) return(NULL)
  list(data = data[filas$fila, , drop = FALSE], grupo = filas$grupo, motivo = filas$motivo)
}

.cmd_corte_territorial <- function(sid, s, data) {
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  reports <- .monitoreo_dashboard_for_session(sid, data, cfg, include_reports = TRUE, report_scope = "validation_summary")$territorial_reports
  audit <- .monitoreo_territorial_rows_df(reports$response_audit %||% list())
  if (!nrow(audit)) return(NULL)
  cuentan <- tolower(trimws(as.character(audit$validation_status))) %in% .monitoreo_processing_handoff_statuses("processable")
  ids <- unique(as.vector(.monitoreo_territorial_response_candidate_keys(audit[cuentan, , drop = FALSE])))
  ids <- ids[nzchar(ids)]
  claves <- .monitoreo_territorial_response_candidate_keys(data)
  if (!length(claves)) return(NULL)
  cuenta <- apply(claves, 1, function(r) any(r %in% ids))
  list(data = data, grupo = rep("territorial", nrow(data)), motivo = ifelse(cuenta, "", "No cuentan en el avance de Monitoreo"))
}

# El archivo recibido de una base; NULL si no se puede leer.
.cmd_base_recibida <- function(s, base) {
  id <- .carga_chr1(base$original_data_file_id, .carga_chr1(base$data_file_id, ""))
  meta <- (s$files %||% list())[[id]]
  if (is.null(meta) || !file.exists(.carga_chr1(meta$path, ""))) return(NULL)
  tryCatch(as.data.frame(.read_data_any_path(meta$path, .carga_chr1(meta$ext, .carga_chr1(base$original_data_ext, base$data_ext)))),
           error = function(e) NULL)
}

# La columna que identifica a los casos en las dos partes y tiene casos en común. NULL si no hay.
.cmd_identificador <- function(recibida, corte) {
  repeat {
    col <- carga_actualizar_identificador(recibida, corte)$columnas
    if (is.null(col)) return(NULL)
    if (any(.carga_actualizar_ids(corte, col) %in% .carga_actualizar_ids(recibida, col))) return(col)
    recibida <- recibida[setdiff(names(recibida), col)]
  }
}

# El grupo del corte que corresponde a la base: el que declara su traslado, todos si es la única, o el que comparte casos.
.cmd_filas_de_base <- function(base, recibida, corte, unica) {
  if (unica || identical(.carga_chr1(base$source_kind, ""), "monitoreo_territorial")) return(rep(TRUE, length(corte$grupo)))
  fuente <- .carga_chr1(base$monitoreo_source_id, "")
  if (nzchar(fuente) && fuente %in% corte$grupo) return(corte$grupo == fuente)
  col <- if (is.data.frame(recibida)) .cmd_identificador(recibida, corte$data)
  if (is.null(col)) return(NULL)
  comunes <- table(corte$grupo[.carga_actualizar_ids(corte$data, col) %in% .carga_actualizar_ids(recibida, col)])
  corte$grupo == names(comunes)[which.max(comunes)]
}

#' Las diferencias por caso entre la base recibida y las respuestas del corte. Puro.
#' @return NULL sin identificador común; si no, list(identificador, casos = data.frame(caso, cambio, motivo)).
#'   `cambio`: "nueva" (cuenta en el corte y no está en la base), "no_cuenta" (está en la base y el corte dejó de
#'   contarla) o "retirada" (está en la base y ya no en el corte).
#' @keywords internal
carga_monitoreo_diferencias_de <- function(recibida, corte_data, motivo) {
  col <- .cmd_identificador(recibida, corte_data)
  if (is.null(col)) return(NULL)
  en_base <- .carga_actualizar_ids(recibida, col)
  en_corte <- .carga_actualizar_ids(corte_data, col)
  cuentan <- unique(en_corte[!nzchar(motivo) & !is.na(en_corte)])
  nuevas <- setdiff(cuentan, en_base)
  retiradas <- setdiff(en_base, en_corte)
  no_cuenta <- setdiff(intersect(en_base, en_corte), cuentan)
  casos <- data.frame(
    caso = c(nuevas, no_cuenta, retiradas),
    cambio = rep(c("nueva", "no_cuenta", "retirada"), c(length(nuevas), length(no_cuenta), length(retiradas))),
    motivo = c(rep("", length(nuevas)), motivo[match(no_cuenta, en_corte)], rep("", length(retiradas))),
    stringsAsFactors = FALSE)
  list(identificador = col, casos = casos)
}

.cmd_base <- function(s, base, corte, unica) {
  recibida <- .cmd_base_recibida(s, base)
  filas <- .cmd_filas_de_base(base, recibida, corte, unica)
  if (is.null(filas) || !is.data.frame(recibida)) return(NULL)
  motivo <- corte$motivo[filas]
  d <- carga_monitoreo_diferencias_de(recibida, corte$data[filas, , drop = FALSE], motivo)
  n <- function(k) if (is.null(d)) NA_integer_ else as.integer(sum(d$casos$cambio == k))
  en_corte <- as.integer(sum(!nzchar(motivo)))
  kind <- .carga_chr1(base$source_kind, "")
  list(
    base = .carga_chr1(base$nombre, ""), respuestas = nrow(recibida), corte_respuestas = en_corte,
    coincide = if (is.null(d)) nrow(recibida) == en_corte else !nrow(d$casos),
    identificador = if (is.null(d)) "" else paste(d$identificador, collapse = " + "),
    nuevas = n("nueva"), no_cuentan = n("no_cuenta"), retiradas = n("retirada"),
    casos = if (is.null(d)) list() else unname(lapply(split(utils::head(d$casos, .CMD_TOPE_CASOS), seq_len(min(nrow(d$casos), .CMD_TOPE_CASOS))), as.list)),
    # Se actualiza desde aquí la base que Monitoreo ya creó con una fuente. Las de un archivo se cambian en su fuente.
    de_monitoreo = kind %in% c("monitoreo_territorial", "monitoreo_kobo"),
    source_id = .carga_chr1(base$monitoreo_source_id, "")
  )
}

# La comparación depende del corte, de lo que Monitoreo guarda (criterio, fuentes, decisiones) y de los archivos.
.cmd_memo <- new.env(parent = emptyenv())
.cmd_clave <- function(s, bases) {
  propias <- names(s)[startsWith(names(s), "monitoreo_") & !grepl("cache|snapshot|schema", names(s))]
  rlang::hash(list(s$monitoreo_snapshot$synced_at, dim(s$monitoreo_snapshot$data), s[sort(propias)],
                   lapply(bases, function(b) b[c("nombre", "source_kind", "monitoreo_source_id", "original_data_file_id", "data_file_id")])))
}

# Leer qué cuenta repite la conciliación de casos si Monitoreo no se abrió en esta sesión, y en territorial la auditoría:
# toma varios segundos. Eso solo se hace cuando la persona lo pide.
.cmd_es_costosa <- function(s) {
  if (.carga_handoff_is_territorial(s, s$monitoreo_snapshot)) return(TRUE)
  .carga_chr1(s$monitoreo_config$monitoreo_profile$family, "") %in% c("acreditacion", "telefonico") &&
    !is.list(s$monitoreo_dashboard_cache_queries_summary)
}

#' GET: la comparación de cada base con el corte vigente. `bases` va vacía si no hay corte o no hay bases que comparar.
#' `pendiente = TRUE` si comparar tarda y no se pidió con `calcular`.
#' @keywords internal
carga_monitoreo_diferencias <- function(sid, calcular = FALSE) {
  s <- session_get(sid)
  data <- s$monitoreo_snapshot$data
  sello <- .carga_chr1(s$monitoreo_snapshot$synced_at, "")
  bases <- Filter(function(b) !nzchar(.carga_chr1(b$parent_base, "")) && !identical(.carga_chr1(b$source_kind, ""), "kobo_repeat") &&
                    nzchar(.carga_chr1(b$data_file_id, "")), s$estudio$bases %||% list())
  sale <- function(x = list(), pendiente = FALSE) list(ok = TRUE, corte = sello, pendiente = pendiente, bases = lapply(x, function(b) {
    b$mantenida <- identical(.carga_chr1((s$carga_corte_mantenido %||% list())[[b$base]], ""), sello)
    b
  }))
  if (!length(bases) || !is.data.frame(data) || !nrow(data)) return(sale())
  clave <- .cmd_clave(s, bases)
  guardada <- .cmd_memo[[sid]]
  if (identical(guardada$clave, clave)) return(sale(guardada$bases))
  if (!isTRUE(calcular) && .cmd_es_costosa(s)) return(sale(pendiente = TRUE))
  corte <- .cmd_corte(sid, s)
  comparadas <- if (is.null(corte)) list() else {
    unname(Filter(Negate(is.null), lapply(bases, function(b) .cmd_base(s, b, corte, length(bases) == 1L))))
  }
  if (length(ls(.cmd_memo)) > 20L) rm(list = ls(.cmd_memo), envir = .cmd_memo)
  assign(sid, list(clave = clave, bases = comparadas), envir = .cmd_memo)
  sale(comparadas)
}

#' POST: la base se mantiene frente al corte vigente.
#' @keywords internal
carga_monitoreo_mantener_base <- function(sid, base) {
  s <- session_get(sid)
  base <- .carga_chr1(base, "")
  if (is.null((s$estudio$bases %||% list())[[base]])) stop_api(404, "E_BASE_NOT_FOUND", "Esa base no está en el estudio.")
  todas <- s$carga_corte_mantenido %||% list()
  todas[[base]] <- .carga_chr1(s$monitoreo_snapshot$synced_at, "")
  session_set(sid, "carga_corte_mantenido", todas)
  list(ok = TRUE, base = base)
}

mount_carga_monitoreo_diferencias <- function(pr) {
  pr |>
    plumber::pr_get("/api/carga/monitoreo-handoff/diferencias", wrap_endpoint(function(req, res, calcular = "", ...) {
      carga_monitoreo_diferencias(session_header(req), calcular = identical(calcular, "1"))
    })) |>
    plumber::pr_post("/api/carga/monitoreo-handoff/mantener", wrap_endpoint(function(req, res) {
      carga_monitoreo_mantener_base(session_header(req), .carga_parse_json_body(req)$base)
    }))
}
