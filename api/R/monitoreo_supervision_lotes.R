# Lotes de supervisión del telefónico: lo que Monitoreo le pasa a Material
# (ADR 0125, anexo A3: «Monitoreo → Material → Monitoreo»).
#
# Decisión de Gonzalo (2026-11-02): «monitoreo sabe el avance entonces al querer
# armar la base de supervisión calcula a quiénes se les supervisa y cuándo de su
# producción por lote de avance y eso lo manda a Material». Monitoreo decide a
# quién y cuándo; Material arma la base y no recalcula.
#
# Un lote es una ronda GUARDADA (`monitoreo_supervision_rondas.R`): sus casos ya
# están escritos y no cambian. La ronda virtual de un proyecto sin rondas no es
# un lote: nadie la decidió todavía.
#
# Forma congelada (A3):
#   list(list(lote_id, creado_en, campana_origen = "telefonica.principal",
#             criterio, casos = list(list(llave, responsable, fecha_llamada))))
# Desde la etapa 6 (ADR 0155 §2) cada caso publica además `motivo` (sorteo,
# sospecha o marcado) y `detalle` (por qué es sospechoso; vacío en el sorteo), y
# el lote de una ronda pedida por corte lleva `corte_id`, `desde`, `hasta` y la
# campaña telefónica del corte en `campana_origen`. Una ronda sin corte publica
# `corte_id` en NA y la campaña de siempre; su `desde` y `hasta` son la primera
# y la última fecha de sus casos (NA si ninguna se lee).
# `llave` es la del barrido: el código Pulso del caso (`CodPulso`), que es la
# columna «Código» que Material pone como llave de la campaña telefónica.

.MONITOREO_SUPERVISION_CAMPANA_ORIGEN <- "telefonica.principal"

# Motivo que publica el lote por cada motivo de selección de la ronda
# (.MONITOREO_SUPERVISION_MOTIVOS), y su detalle. Las dos cubren todos los
# motivos: un motivo nuevo sin entrada aquí hace fallar el lote, no lo esconde.
.MONITOREO_SUPERVISION_MOTIVO_LOTE <- c(corta = "sospecha", efectiva_sin_envio = "sospecha", marcado = "marcado",
                                        sospecha = "sospecha", aleatorio = "sorteo")
.MONITOREO_SUPERVISION_MOTIVO_DETALLE <- c(corta = "entrevista corta", efectiva_sin_envio = "efectiva sin envío en la plataforma",
                                           marcado = "marcado en Monitoreo", sospecha = "sospecha sin motivo registrado",
                                           aleatorio = "")

#' Motivo y detalle de cada caso de una ronda. El detalle junta todos los
#' motivos de sospecha del caso ("entrevista corta, marcado en Monitoreo").
#' @keywords internal
.monitoreo_supervision_lote_motivos <- function(casos) {
  motivo <- .monitoreo_supervision_motivo_de_caso(casos)
  fuera <- setdiff(unique(motivo), names(.MONITOREO_SUPERVISION_MOTIVO_LOTE))
  if (length(fuera)) stop(sprintf("Motivo de selección sin motivo de lote: %s.", paste(fuera, collapse = ", ")), call. = FALSE)
  todos <- .monitoreo_supervision_texto(casos$motivos)
  detalle <- vapply(seq_along(motivo), function(i) {
    lista <- strsplit(todos[[i]], "|", fixed = TRUE)[[1]]
    lista <- lista[lista %in% names(.MONITOREO_SUPERVISION_MOTIVO_DETALLE)]
    if (!length(lista)) lista <- motivo[[i]]
    paste(Filter(nzchar, unname(.MONITOREO_SUPERVISION_MOTIVO_DETALLE[unique(lista)])), collapse = ", ")
  }, character(1))
  list(motivo = unname(.MONITOREO_SUPERVISION_MOTIVO_LOTE[motivo]), detalle = detalle)
}

#' Cómo se eligió un lote, en una línea que Material muestra tal cual. Una
#' ronda dirigida dice cuántos casos entraron por sospecha y cuántos al azar
#' (`.monitoreo_supervision_linea_motivos`); una anterior, cuántos agregó el
#' analista.
#' @keywords internal
.monitoreo_supervision_lote_criterio <- function(r) {
  casos <- r$casos
  conteo <- .monitoreo_supervision_conteo_motivos(casos)
  manuales <- conteo[["marcado"]]
  sorteados <- (if (is.data.frame(casos)) nrow(casos) else 0L) - manuales
  base <- if (is.finite(r$porcentaje %||% NA_real_)) {
    sprintf("%s %% de %d efectivas nuevas, por enumerador con mínimo 1",
            format(r$porcentaje, trim = TRUE, decimal.mark = "."), as.integer(r$universo %||% 0L))
  } else {
    sprintf("%d casos seleccionados sobre %d efectivas, por enumerador con mínimo 1",
            as.integer(sorteados), as.integer(r$universo %||% 0L))
  }
  if (identical(r$seleccion, "dirigida")) return(sprintf("%s: %s", base, .monitoreo_supervision_linea_motivos(conteo)))
  if (manuales > 0L) base <- sprintf("%s, más %d %s por el analista", base, as.integer(manuales),
                                    if (manuales == 1L) "agregado" else "agregados")
  base
}

#' Los lotes de supervisión, uno por ronda guardada, en la forma del anexo A3.
#'
#' @param rondas rondas normalizadas (`.monitoreo_supervision_rondas_normalizar`).
#' @return lista de lotes; vacía sin rondas guardadas.
#' @keywords internal
monitoreo_supervision_lotes <- function(rondas = list()) {
  rondas <- Filter(function(r) isTRUE(r$guardada), rondas %||% list())
  lapply(rondas, function(r) {
    casos <- r$casos
    filas <- if (is.data.frame(casos) && nrow(casos)) {
      m <- .monitoreo_supervision_lote_motivos(casos)
      lapply(seq_len(nrow(casos)), function(i) list(
        llave = .monitoreo_scalar(casos$CodPulso[[i]], ""),
        responsable = .monitoreo_scalar(casos$Enumerador[[i]], ""),
        fecha_llamada = .monitoreo_scalar(casos$`Fecha Kobo`[[i]], ""),
        motivo = m$motivo[[i]], detalle = m$detalle[[i]]
      ))
    } else list()
    corte_id <- .monitoreo_scalar(r$corte_id, "")
    campana <- .monitoreo_scalar(r$corte_campana, "")
    # Una ronda sin corte publica las fechas de las encuestas que cubre (09-12, acuerdo con Material: el lote sin
    # corte entra como corte propio con esas fechas). Sin fechas legibles quedan en NA.
    desde <- .monitoreo_scalar(r$corte_desde, "")
    hasta <- .monitoreo_scalar(r$corte_hasta, "")
    if (!nzchar(desde) && !nzchar(hasta) && is.data.frame(casos) && nrow(casos)) {
      fechas <- .monitoreo_supervision_fechas(casos[["Fecha Kobo"]])
      if (!all(is.na(fechas))) {
        desde <- format(min(fechas, na.rm = TRUE), "%Y-%m-%d")
        hasta <- format(max(fechas, na.rm = TRUE), "%Y-%m-%d")
      }
    }
    list(
      lote_id = paste0("ronda-", r$numero),
      creado_en = .monitoreo_scalar(r$generada_el, ""),
      campana_origen = if (nzchar(campana)) campana else .MONITOREO_SUPERVISION_CAMPANA_ORIGEN,
      criterio = .monitoreo_supervision_lote_criterio(r),
      corte_id = if (nzchar(corte_id)) corte_id else NA_character_,
      desde = if (nzchar(desde)) desde else NA_character_,
      hasta = if (nzchar(hasta)) hasta else NA_character_,
      casos = Filter(function(f) nzchar(f$llave), filas)
    )
  })
}

mount_monitoreo_supervision_lotes <- function(pr) {
  pr |>
    plumber::pr_get("/api/monitoreo/telefonico/supervision/lotes", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      rondas <- .monitoreo_supervision_rondas_normalizar(session_get(sid)[["monitoreo_supervision_rondas"]])
      list(ok = TRUE, lotes = monitoreo_supervision_lotes(rondas))
    }))
}
