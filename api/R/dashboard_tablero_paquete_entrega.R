# Dos entregables: el dashboard y cada recorrido (decisión de Gonzalo, 2026-12-18: "Separarlos en dos
# entregables"; enmienda del ADR 0151).
#
# El dashboard publicado ya no lleva recorridos: ni su entrada bajo la cabecera, ni "Foco" y "Presentar desde aquí"
# en los bloques, ni sus archivos de datos. Cada recorrido se publica aparte, con el mismo armado y los mismos
# formatos (carpeta comprimida o archivo HTML único): el documento lleva solo ese recorrido y las páginas de donde
# salen sus escenas, y `indice.json` dice `entrega = {tipo: "recorrido", recorrido}` para que el visor abra el
# recorrido sin el tablero alrededor.
#
# `recorrido = NULL` es el dashboard. La marca `publicar` de cada recorrido ya no decide nada del paquete: se lee y se
# guarda igual para no tocar los documentos guardados.

# Kinds de los entregables de un recorrido (catálogo de entregables_catalogo.R, ADR 0133).
TABLERO_RECORRIDO_ENTREGABLE <- "dashboard_recorrido_paquete"
TABLERO_RECORRIDO_HTML_ENTREGABLE <- "dashboard_recorrido_html"

#' Recorrido pedido en una publicación: NULL (el dashboard) o el id de un recorrido
#' @keywords internal
.tablero_entrega_recorrido <- function(recorrido) {
  if (is.null(recorrido)) return(NULL)
  if (!(is.character(recorrido) && length(recorrido) == 1L && !is.na(recorrido) && nzchar(recorrido))) {
    stop_api(400, "E_BAD_REQUEST", "'recorrido' debe ser el id de un recorrido del tablero.",
             details = list(campo = "recorrido"))
  }
  recorrido
}

#' Documento que se publica: el dashboard sin recorridos, o un recorrido solo
#'
#' Con `recorrido`, el documento lleva solo ese recorrido. Las páginas siguen todas: las escenas encuadran sus
#' bloques y leen sus archivos de datos.
#' @keywords internal
.tablero_documento_a_publicar <- function(documento, recorrido = NULL) {
  recorrido <- .tablero_entrega_recorrido(recorrido)
  if (is.null(recorrido)) {
    documento$recorridos <- list()
    return(documento)
  }
  elegido <- Filter(function(r) identical(r$id, recorrido), documento$recorridos %||% list())
  if (!length(elegido)) {
    stop_api(404, "E_TABLERO_RECORRIDO_NO_ESTA", "El recorrido no está en el tablero.",
             details = list(recorrido = recorrido))
  }
  if (!length(elegido[[1]]$pasos)) {
    stop_api(409, "E_TABLERO_RECORRIDO_VACIO", "El recorrido no tiene escenas: no hay nada que publicar.",
             details = list(recorrido = recorrido))
  }
  documento$recorridos <- elegido[1]
  documento
}

#' Lo que `indice.json` dice de la entrega: nada para el dashboard
#' @keywords internal
.tablero_entrega_indice <- function(recorrido) {
  if (is.null(recorrido)) return(NULL)
  list(tipo = "recorrido", recorrido = recorrido)
}

#' Kind del entregable por formato y entrega
#' @keywords internal
.tablero_entrega_kind <- function(formato, recorrido = NULL) {
  html <- identical(formato, "html")
  if (is.null(recorrido)) {
    if (html) TABLERO_HTML_ENTREGABLE else TABLERO_PUBLICAR_ENTREGABLE
  } else {
    if (html) TABLERO_RECORRIDO_HTML_ENTREGABLE else TABLERO_RECORRIDO_ENTREGABLE
  }
}

#' Detalle del nombre del archivo: el título del tablero o el nombre del recorrido
#' @keywords internal
.tablero_entrega_detalle <- function(documento, recorrido = NULL) {
  if (is.null(recorrido)) return(documento$identidad$titulo)
  r <- Filter(function(x) identical(x$id, recorrido), documento$recorridos %||% list())
  nombre <- if (length(r)) trimws(r[[1]]$nombre %||% "") else ""
  if (nzchar(nombre)) nombre else "Recorrido sin nombre"
}
