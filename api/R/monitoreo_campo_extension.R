# Extensión del campo por público (Gonzalo, 2026-12-11).
#
# El cierre previsto es el fin de la fase del plan (`monitoreo_cierre_previsto()`).
# Cuando el cliente pide seguir con algunos públicos después de esa fecha, la
# fase guarda la extensión: qué públicos siguen y hasta cuándo. El cierre
# previsto no se mueve (sigue siendo lo que se planeó) y cada público tiene su
# propio cierre: el de la extensión que lo incluye o, si ninguna, el previsto.
#
# Forma en la fase del plan (`strategy_phases[[i]]$extensions`):
#   list(list(actors = c("Docentes Campus", "Administrativos"), end_date = "2026-12-11"))
# Los públicos se nombran como el actor del monitoreo (columna `Actor`).

#' Normaliza las extensiones de una fase del plan.
#'
#' Descarta las que no tienen fecha válida o no nombran públicos; los públicos
#' repetidos se dejan una vez.
#' @param raw lista de extensiones (o data.frame) tal como llega del cliente.
#' @return lista de `list(actors = list(chr), end_date = "AAAA-MM-DD")`.
#' @noRd
.monitoreo_fase_extensiones <- function(raw = NULL) {
  if (is.null(raw)) return(list())
  if (is.data.frame(raw)) raw <- lapply(seq_len(nrow(raw)), function(i) as.list(raw[i, , drop = FALSE]))
  if (!is.list(raw)) return(list())
  out <- list()
  for (item in raw) {
    if (!is.list(item)) next
    fecha <- substr(.monitoreo_scalar(item$end_date %||% item$fecha_fin %||% "", ""), 1L, 10L)
    if (!grepl("^\\d{4}-\\d{2}-\\d{2}$", fecha) || is.na(suppressWarnings(as.Date(fecha)))) next
    actores <- unique(trimws(.monitoreo_chr_vec(item$actors %||% item$publicos %||% list())))
    actores <- actores[nzchar(actores)]
    if (!length(actores)) next
    out[[length(out) + 1L]] <- list(actors = as.list(actores), end_date = fecha)
  }
  out
}

#' Extensiones declaradas en el plan de campo (todas las fases).
#' @param config configuración de monitoreo (lee `strategy_phases`).
#' @noRd
monitoreo_campo_extensiones <- function(config = list()) {
  fases <- config$strategy_phases %||% list()
  if (is.data.frame(fases)) fases <- lapply(seq_len(nrow(fases)), function(i) as.list(fases[i, , drop = FALSE]))
  if (!is.list(fases)) return(list())
  unlist(lapply(fases, function(fase) if (is.list(fase)) .monitoreo_fase_extensiones(fase$extensions) else list()),
         recursive = FALSE) %||% list()
}

#' Cierre de cada público a la fecha del corte.
#'
#' @param publicos nombres de los públicos del reporte.
#' @param cierre cierre previsto (`Date`, puede ser `NA`).
#' @param extensiones de `monitoreo_campo_extensiones()`.
#' @param fecha_corte fecha del corte (`Date`, puede ser `NA`).
#' @return data.frame con `publico`, `cierre` (Date), `extendido` (lgl) y
#'   `estado`: "abierto", "cierra_hoy", "cerrado" o "sin_fecha". Atributo
#'   `no_encontrados`: públicos de una extensión que el reporte no tiene.
#' @noRd
.monitoreo_campo_cierres <- function(publicos, cierre, extensiones = list(), fecha_corte = as.Date(NA)) {
  publicos <- as.character(publicos)
  cierre <- suppressWarnings(as.Date(cierre))
  if (!length(cierre)) cierre <- as.Date(NA)
  cierres <- rep(cierre, length(publicos))
  nombrados <- character(0)
  for (ext in extensiones) {
    fecha <- as.Date(ext$end_date)
    actores <- unlist(ext$actors, use.names = FALSE)
    nombrados <- c(nombrados, actores)
    idx <- which(publicos %in% actores)
    # Una extensión alarga el campo: nunca lo acorta respecto del previsto.
    cierres[idx] <- as.Date(pmax(cierres[idx], fecha, na.rm = TRUE), origin = "1970-01-01")
  }
  extendido <- !is.na(cierres) & (is.na(cierre) | cierres > cierre)
  fecha_corte <- suppressWarnings(as.Date(fecha_corte))[1]
  estado <- rep("abierto", length(publicos))
  if (!is.na(fecha_corte)) {
    estado[!is.na(cierres) & fecha_corte > cierres] <- "cerrado"
    estado[!is.na(cierres) & fecha_corte == cierres] <- "cierra_hoy"
  }
  estado[is.na(cierres)] <- "sin_fecha"
  out <- data.frame(publico = publicos, cierre = cierres, extendido = extendido, estado = estado,
                    stringsAsFactors = FALSE)
  # Emparejar por nombre: un público de la extensión que no está en el reporte
  # (renombrado o retirado) no se descarta en silencio.
  attr(out, "no_encontrados") <- setdiff(unique(nombrados), publicos)
  out
}

#' Lo que el informe dice del calendario: cierre previsto, cierre vigente y los
#' públicos que siguen después del previsto, agrupados por su nueva fecha.
#' @return `list(previsto, vigente, hay_extension, grupos = list(list(fecha, publicos)), demas)`.
#' @noRd
.monitoreo_campo_calendario <- function(cierres, cierre) {
  cierre <- suppressWarnings(as.Date(cierre))
  if (!length(cierre)) cierre <- as.Date(NA)
  ext <- cierres[cierres$extendido, , drop = FALSE]
  fechas <- sort(unique(ext$cierre))
  grupos <- lapply(fechas, function(f) list(fecha = f, publicos = ext$publico[ext$cierre == f]))
  vigente <- if (nrow(cierres) && any(!is.na(cierres$cierre))) max(cierres$cierre, na.rm = TRUE) else cierre
  list(previsto = cierre, vigente = vigente, hay_extension = nrow(ext) > 0L, grupos = grupos,
       demas = cierres$publico[!cierres$extendido])
}

# "A, B y C"
.monitoreo_enumerar <- function(x) {
  x <- as.character(x)
  if (length(x) <= 1L) return(paste(x, collapse = ""))
  paste(paste(x[-length(x)], collapse = ", "), "y", x[[length(x)]])
}

#' La frase que declara la extensión, en el tiempo verbal que toca al corte.
#'
#' "El campo sigue hasta el 11/12 para Docentes Campus, Docentes CENTRUM y
#' Administrativos; los demás públicos cerraron el 04/12, en la fecha prevista."
#' @param fecha_fmt función que da formato a una fecha (`Date` → texto).
#' @noRd
.monitoreo_campo_frase_extension <- function(cal, fecha_corte, fecha_fmt = function(d) format(d, "%d/%m")) {
  if (!isTRUE(cal$hay_extension)) return("")
  pasado <- function(f) !is.na(fecha_corte) && fecha_corte > f
  partes <- vapply(seq_along(cal$grupos), function(i) {
    g <- cal$grupos[[i]]
    verbo <- if (pasado(g$fecha)) "siguió" else "sigue"
    if (i == 1L) paste("El campo", verbo, "hasta el", fecha_fmt(g$fecha), "para", .monitoreo_enumerar(g$publicos))
    else paste("hasta el", fecha_fmt(g$fecha), "para", .monitoreo_enumerar(g$publicos))
  }, character(1))
  frase <- paste(partes, collapse = "; ")
  n_demas <- length(cal$demas)
  if (n_demas && !is.na(cal$previsto)) {
    cerrado <- pasado(cal$previsto)
    sujeto <- if (n_demas == 1L) "el otro público" else "los demás públicos"
    verbo <- if (n_demas == 1L) (if (cerrado) "cerró" else "cierra") else (if (cerrado) "cerraron" else "cierran")
    frase <- paste0(frase, "; ", sujeto, " ", verbo, " el ", fecha_fmt(cal$previsto), ", en la fecha prevista")
  } else if (!is.na(cal$previsto)) {
    return(paste0(frase, ". El cierre previsto era el ", fecha_fmt(cal$previsto), "."))
  }
  paste0(frase, ".")
}
