# =============================================================================
# Analítica › Entrega: los entregables que ya están junto al proyecto
# =============================================================================
# Decisión de Gonzalo del 2026-12-10: la Entrega decía "sin registro" en la base
# final, el script, el formulario final y el comparativo aunque los archivos
# estuvieran en `<carpeta del .pulso>/Entregables/Procesamiento/`, porque solo
# contaba lo generado en la sesión. Al abrir el proyecto (y en cada lectura del
# estado) se buscan ahí por su nombre del §3 del ADR 0133:
# `<Estudio>_<Rótulo>[_...]_<dd_mm_yy>[_N].<ext>`.

# Rótulos del catálogo (entregables_catalogo.R) de cada entregable de la Entrega.
.ENTREGA_ROTULOS_EN_CARPETA <- list(
  "base-final" = c("Datos", "Datos SPSS con sintaxis", "Datos CSV por base", "Datos Excel por base", "Datos SPSS por base",
                   "Base relacional"),
  script = c("Script de replicación"),
  formulario = c("XLSForm final", "XLSForm final por base"),
  libro = c("Libro de códigos", "Libros de códigos Excel por base", "Libros de códigos PDF por base"),
  ficha = c("Ficha técnica"),
  frecuencias = c("Frecuencias", "Frecuencias por base"),
  cruces = c("Cruces", "Cruces por base"),
  comparativo = c("Comparativo de frecuencias", "Comparativo de cruces")
)

# La base final sale en varios formatos y su panel dice cuáles ya están: cada formato se busca aparte. "Datos" es el
# rótulo de los tres con una base, así que cada rótulo va con la extensión que lo distingue.
.ENTREGA_FORMATOS_EN_CARPETA <- list(
  "base-final.sav" = c("Datos" = "sav", "Datos SPSS con sintaxis" = "zip", "Datos SPSS por base" = "zip"),
  "base-final.csv" = c("Datos" = "csv", "Datos CSV por base" = "zip"),
  "base-final.xlsx" = c("Datos" = "xlsx", "Datos Excel por base" = "zip", "Base relacional" = "xlsx"),
  "base-final.respuestas" = c("Data" = "xlsx", "Data codificada" = "xlsx", "Data por base" = "zip",
                              "Data codificada por base" = "zip")
)

#' Entregables de Analítica que ya están en la carpeta del proyecto
#'
#' Por entregable de la Entrega, el archivo más reciente (por fecha de modificación)
#' cuyo nombre es el del estudio y el rótulo del catálogo. Sin proyecto guardado o
#' sin carpeta, una lista vacía.
#' @return `list(<id> = list(archivo, fecha))`, con `fecha` en ISO 8601 UTC. La base final trae además una entrada por
#'   formato (`base-final.sav`).
#' @keywords internal
.entregables_en_carpeta <- function(s) {
  carpeta <- .entregable_carpeta(s, .ENTREGABLES_MODULOS[["pr"]])
  if (is.null(carpeta) || !dir.exists(carpeta)) return(structure(list(), names = character(0)))
  archivos <- list.files(carpeta, no.. = TRUE)
  if (!length(archivos)) return(structure(list(), names = character(0)))
  estudio <- .entregable_estudio(s)
  info <- file.info(file.path(carpeta, archivos))
  out <- list()
  cualquiera <- "[A-Za-z0-9.]+"
  buscar <- c(
    lapply(.ENTREGA_ROTULOS_EN_CARPETA, function(r) stats::setNames(rep(cualquiera, length(r)), r)),
    .ENTREGA_FORMATOS_EN_CARPETA
  )
  for (id in names(buscar)) {
    slugs <- vapply(names(buscar[[id]]), .entregable_slug, character(1))
    patrones <- paste0("^", estudio, "_", slugs, "(_[A-Za-z0-9_]+)?_[0-9]{2}_[0-9]{2}_[0-9]{2}(_[0-9]+)?\\.", buscar[[id]], "$")
    cuales <- which(Reduce(`|`, lapply(patrones, grepl, x = archivos)) & !info$isdir)
    if (!length(cuales)) next
    i <- cuales[which.max(as.numeric(info$mtime[cuales]))]
    out[[id]] <- list(
      archivo = archivos[[i]],
      fecha = format(info$mtime[[i]], "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    )
  }
  out
}
