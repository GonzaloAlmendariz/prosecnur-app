# collection_aulas_plantilla_vista.R — vista previa de las plantillas del equipo de aulas.
#
# Entrega › Plantillas del equipo mostraba tres tarjetas con un botón de descarga y nada
# más: para saber qué hojas y columnas trae cada libro había que bajarlo y abrirlo. La
# vista previa escribe la misma plantilla que la descarga (`.mau_plantilla_escribir`), la
# lee y la borra: cada hoja con su nombre, sus primeras filas y columnas y cuántas trae.
#
#   GET /api/recopiladores/campaigns/aulas/plantilla/vista?pieza=libro|disponibilidad|asignacion

.MAPV_FILAS <- 12L
.MAPV_COLUMNAS <- 12L

#' Vista previa de una plantilla del equipo de aulas: hojas, columnas y primeras filas.
#' @keywords internal
collection_aulas_plantilla_vista <- function(sid, pieza = "libro", filas = .MAPV_FILAS) {
  dir <- file.path(tempdir(), "prosecnur-plantilla-vista")
  dir.create(dir, showWarnings = FALSE, recursive = TRUE)
  r <- .mau_plantilla_escribir(sid, pieza, list(), dir)
  on.exit(unlink(r$path), add = TRUE)
  filas <- max(1L, min(50L, as.integer(filas %||% .MAPV_FILAS)))
  hojas <- lapply(openxlsx::getSheetNames(r$path), function(h) .mapv_hoja(r$path, h, filas))
  list(ok = TRUE, pieza = r$pieza, archivo = sub("^[^_]+_", "", basename(r$path)), hojas = hojas)
}

# Una hoja como se ve en la planilla: las primeras filas y columnas, tal cual, y cuántas
# filas y columnas con algo escrito trae en total. Las celdas van como texto.
.mapv_hoja <- function(path, hoja, filas, columnas = .MAPV_COLUMNAS) {
  vacia <- list(nombre = hoja, filas = list(), total_filas = 0L, total_columnas = 0L)
  df <- tryCatch(
    openxlsx::read.xlsx(path, sheet = hoja, colNames = FALSE, skipEmptyRows = FALSE, skipEmptyCols = FALSE,
                        detectDates = TRUE),
    error = function(e) NULL
  )
  if (is.null(df) || !nrow(df)) return(vacia)
  celda <- function(v) {
    out <- if (inherits(v, "Date")) format(v, "%Y-%m-%d") else as.character(v)
    out[is.na(out)] <- ""
    out
  }
  m <- matrix(vapply(df, celda, character(nrow(df))), nrow = nrow(df))
  con_fila <- which(apply(m, 1L, function(f) any(nzchar(f))))
  con_col <- which(apply(m, 2L, function(f) any(nzchar(f))))
  if (!length(con_fila)) return(vacia)
  tf <- max(con_fila)
  tc <- max(con_col)
  muestra <- m[seq_len(min(filas, tf)), seq_len(min(columnas, tc)), drop = FALSE]
  list(
    nombre = hoja,
    filas = lapply(seq_len(nrow(muestra)), function(i) as.list(unname(muestra[i, ]))),
    total_filas = tf,
    total_columnas = tc
  )
}
