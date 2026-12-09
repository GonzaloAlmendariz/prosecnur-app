# monitoreo_supervision_base_excel.R: las rondas cuya base de supervisión salió en Excel.
#
# Monitoreo lee los resultados del supervisor solo de un Sheets (collection_supervision_documentos()). Si Material
# generó la base de una ronda en Excel y no hay Sheets para ese lote, el supervisor llena un archivo que Monitoreo no
# ve: la ronda queda sin resultados sin que nada lo diga. Aquí se juntan esos lotes para que Supervisión lo avise
# (bloque `supervision_avisos`, monitoreo_supervision_rondas.R).

#' Lotes ("ronda-N") cuya base se generó en Excel y no tienen Sheets que Monitoreo lea, con la fecha de la última
#' generación. Junta las campañas de supervisión de Material (`material_supervision_config`, marca `excel_en`) y los
#' cortes de la telefónica (`generada$tipo == "excel"`).
#' @return list(<lote_id> = list(lote_id, en)), ordenada por lote.
#' @keywords internal
.msbe_bases_excel <- function(s) {
  if (!is.list(s)) return(list())
  out <- list()
  anotar <- function(lote, en) {
    lote <- .mtf_txt(lote); en <- .mtf_txt(en)
    if (!nzchar(lote)) return(invisible(NULL))
    previo <- out[[lote]]
    if (is.null(previo) || en > previo$en) out[[lote]] <<- list(lote_id = lote, en = en)
    invisible(NULL)
  }
  # Campañas de supervisión de Material: la marca la deja collection_supervision_excel().
  cfg <- s$material_supervision_config
  por_campana <- if (is.list(cfg) && is.list(cfg$por_campana)) cfg$por_campana else list()
  hits <- tryCatch(.mcamp_supervision_entries(.mcamp_registry(s)), error = function(e) list())
  for (h in hits) {
    c_ <- por_campana[[h$entry$id]] %||% list()
    if (nzchar(.mtf_txt(c_$excel_en))) anotar(.mcamp_supervision_lote_id(h$entry), c_$excel_en)
  }
  # Cortes y lotes de la telefónica: `generada` guarda solo la última generación.
  tel <- tryCatch(.mts_almacen(s)$por_campana, error = function(e) list())
  for (campana in names(tel %||% list())) {
    x <- tryCatch(.mts_config(s, campana), error = function(e) NULL)
    if (is.null(x)) next
    for (g in c(lapply(x$cortes, `[[`, "generada"), x$generadas_lote)) {
      if (is.list(g) && identical(.mtf_txt(g$tipo), "excel")) anotar(g$lote_id, g$en)
    }
  }
  if (!length(out)) return(list())
  con_sheets <- vapply(tryCatch(collection_supervision_documentos(s), error = function(e) list()),
                       function(d) .mtf_txt(d$lote_id), character(1))
  out <- out[setdiff(names(out), con_sheets)]
  out[order(names(out))]
}

#' El aviso de una ronda guardada cuya base está solo en Excel; NULL si no corresponde.
#' @keywords internal
.msbe_aviso <- function(numero, bases_excel) {
  b <- (bases_excel %||% list())[[paste0("ronda-", numero)]]
  if (!is.list(b)) return(NULL)
  # `en` viaja en UTC: el día que se nombra es el de Lima, como el corte.
  t <- .monitoreo_parse_time_vec(.mtf_txt(b$en))
  dia <- if (length(t) && !is.na(t[[1]])) as.Date(format(t[[1]], "%Y-%m-%d", tz = "America/Lima")) else as.Date(NA)
  # Como formatoFecha del front: "9 dic".
  meses <- c("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic")
  cuando <- if (is.na(dia)) "" else sprintf(" el %d %s", as.integer(format(dia, "%d")), meses[as.integer(format(dia, "%m"))])
  sprintf(paste("La base de supervisión de la Ronda %d se generó en Excel%s: lo que anote el supervisor no vuelve a",
                "Monitoreo. Para leer sus resultados, genera la base de esa ronda en Sheets desde Material de campo."),
          as.integer(numero), cuando)
}
