# Publicados del tablero que siguen junto al proyecto (ADR 0151 §10, ADR 0133 §4).
#
# Al publicar, el zip o el HTML único se registra en la sesión y se copia a
# `<carpeta del .pulso>/Entregables/Dashboard/` (`.entregable_copiar`). El registro de la
# sesión no viaja en el `.pulso` (ADR 0005): al cerrar y volver a abrir el proyecto, la lista
# de Publicación > Publicados quedaba vacía aunque los archivos siguieran en esa carpeta.
#
# Al pedir la lista (`GET /api/dashboard/tablero/publicados`) se vuelve a leer esa carpeta:
# cada archivo del tablero que la sesión todavía no conoce se registra en el file store con
# su ruta en la carpeta (no se copia ni se mueve, y no entra al `.pulso`: el guardado solo
# lleva los archivos que el estado cita), con `origen = "carpeta"`, la fecha de modificación
# del archivo y `guardado_en` en esa misma ruta. Así se descarga por /api/files/<id>/download
# como cualquier publicado. El registro es un derivado de la carpeta y no marca el proyecto
# como modificado (`session_set_cache`).
#
# Qué archivo es del tablero: el nombre del §3 de ADR 0133 con el rótulo del catálogo
# (`<Estudio>_Paquete_del_tablero_..._dd_mm_yy[_n].zip` y `<Estudio>_Tablero_HTML_..._dd_mm_yy[_n].html`,
# sin distinguir mayúsculas). Un archivo con ese nombre cuyo índice no se puede leer se lista igual,
# no disponible y con su aviso (`.tablero_publicados`); los demás archivos de la carpeta no son
# del tablero y no se tocan.
#
# Sin proyecto guardado o en modo público no hay carpeta: la lista es la de la sesión
# (`alcance: "sesion"`). Con carpeta, `alcance: "proyecto"`.

.TABLERO_PUBLICADOS_FORMATOS <- c(zip = "zip", html = "html")

# Kind del entregable por formato (catálogo de entregables_catalogo.R).
# Los de un recorrido publicado aparte (dashboard_tablero_paquete_entrega.R) se listan junto a los del dashboard.
.tablero_publicados_kinds <- function() {
  c(zip = TABLERO_PUBLICAR_ENTREGABLE, html = TABLERO_HTML_ENTREGABLE,
    zip = TABLERO_RECORRIDO_ENTREGABLE, html = TABLERO_RECORRIDO_HTML_ENTREGABLE)
}

#' Patrón del nombre de un publicado del tablero, por su kind
#' @keywords internal
.tablero_publicados_patron <- function(kind, ext) {
  rotulo <- .entregable_slug(.entregable_fila(kind)$rotulo)           # entregables_catalogo.R
  paste0("_", rotulo, "(_.+)?_[0-9]{2}_[0-9]{2}_[0-9]{2}(_[0-9]+)?\\.", ext, "$")
}

#' Archivos del tablero en una carpeta, con su kind
#'
#' @return data.frame `{path, kind}` (vacío si la carpeta no existe), ordenado por nombre.
#' @keywords internal
.tablero_publicados_archivos <- function(carpeta) {
  vacio <- data.frame(path = character(0), kind = character(0), stringsAsFactors = FALSE)
  if (is.null(carpeta) || !dir.exists(carpeta)) return(vacio)
  nombres <- sort(list.files(carpeta, all.files = FALSE, no.. = TRUE))
  nombres <- nombres[!dir.exists(file.path(carpeta, nombres))]
  kinds <- .tablero_publicados_kinds()
  filas <- lapply(seq_along(kinds), function(i) {
    ok <- grepl(.tablero_publicados_patron(kinds[[i]], .TABLERO_PUBLICADOS_FORMATOS[[names(kinds)[[i]]]]), nombres, ignore.case = TRUE)
    if (!any(ok)) return(NULL)
    data.frame(path = file.path(carpeta, nombres[ok]), kind = kinds[[i]], stringsAsFactors = FALSE)
  })
  out <- do.call(rbind, Filter(Negate(is.null), filas))
  if (is.null(out)) vacio else out[order(basename(out$path)), , drop = FALSE]
}

# Ruta comparable: absoluta y sin distinguir mayúsculas (como Windows).
.tablero_publicados_ruta <- function(x) {
  x <- as.character(x %||% character(0))
  x <- x[!is.na(x) & nzchar(x)]
  tolower(normalizePath(x, winslash = "/", mustWork = FALSE))
}

#' Registra en la sesión los publicados de la carpeta del proyecto que todavía no conoce
#'
#' @return Lista `{carpeta, registrados}`: la carpeta leída (NULL si no hay) y cuántos archivos
#'   nuevos se registraron.
#' @keywords internal
.tablero_publicados_desde_carpeta <- function(sid) {
  s <- session_get(sid)
  carpeta <- .entregable_carpeta(s, .entregable_fila(TABLERO_PUBLICAR_ENTREGABLE)$modulo)   # entregables_registro.R
  if (is.null(carpeta) || is_public_mode()) return(list(carpeta = NULL, registrados = 0L))
  archivos <- .tablero_publicados_archivos(carpeta)
  conocidos <- .tablero_publicados_ruta(unlist(lapply(s$files %||% list(), function(m) {
    if (is.list(m)) c(m$path, m$guardado_en) else NULL
  })))
  nuevos <- archivos[!.tablero_publicados_ruta(archivos$path) %in% conocidos, , drop = FALSE]
  for (i in seq_len(nrow(nuevos))) {
    path <- nuevos$path[[i]]
    meta <- entregable_registrar(sid, path, nuevos$kind[[i]], original_name = basename(path),
                                 copiar = FALSE, marca_dirty = FALSE)
    files <- session_get(sid)$files
    files[[meta$file_id]]$uploaded_at <- format(file.mtime(path), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    files[[meta$file_id]]["guardado_en"] <- list(path)
    files[[meta$file_id]]$origen <- "carpeta"
    session_set_cache(sid, "files", files)
  }
  list(carpeta = carpeta, registrados = nrow(nuevos))
}

#' Publicados del tablero: los de la sesión y los que siguen junto al proyecto
#'
#' Lee la carpeta del proyecto (`.tablero_publicados_desde_carpeta`) y devuelve la lista de
#' `.tablero_publicados` con `alcance: "proyecto"` si hay carpeta, o `"sesion"` si no.
#' @return `list(alcance, publicados, avisos)`.
#' @keywords internal
.tablero_publicados_proyecto <- function(sid) {
  leida <- .tablero_publicados_desde_carpeta(sid)
  out <- .tablero_publicados(session_get(sid))                 # dashboard_tablero_publicar.R
  out$alcance <- if (is.null(leida$carpeta)) "sesion" else "proyecto"
  out
}
