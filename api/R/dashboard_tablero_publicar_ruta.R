# Largo de la ruta de la copia del tablero publicado junto al proyecto.
#
# Al terminar, el zip o el HTML único se copia a `<carpeta del .pulso>/Entregables/<Módulo>/`
# (`.entregable_copiar`, entregables_registro.R). En Windows una ruta de más de 240
# caracteres (`.ENTREGABLE_MAX_RUTA`) no se escribe. Antes, el armado corría entero y la
# copia fallaba al final; ahora se mide antes de lanzar el trabajo y, si la ruta no cabe, el
# pedido falla con E_TABLERO_RUTA_LARGA (409) y dice qué hacer.
#
# Se mide la ruta que escribiría la copia: la carpeta de Entregables del módulo y el nombre
# limpio del archivo, con el sufijo "_2" si ya existe uno igual. Sin proyecto guardado, en
# modo público o con un entregable que el catálogo no copia, no hay copia y no se mide.

#' Falla con E_TABLERO_RUTA_LARGA si la copia junto al proyecto no cabe en 240 caracteres
#'
#' @param s Sesión.
#' @param kind Kind del entregable (`TABLERO_PUBLICAR_ENTREGABLE` o `TABLERO_HTML_ENTREGABLE`).
#' @param filename Nombre con que se registrará el archivo (`.export_filename`).
#' @return Invisible: el largo medido, o NA si no hay copia.
#' @keywords internal
.tablero_publicar_exigir_ruta_corta <- function(s, kind, filename) {
  fila <- .entregable_fila(kind)                                   # entregables_catalogo.R
  carpeta <- .entregable_carpeta(s, fila$modulo)                   # entregables_registro.R
  if (is.null(carpeta) || !isTRUE(fila$guardar) || is_public_mode()) return(invisible(NA_integer_))
  archivo <- .entregable_archivo_limpio(filename, tools::file_ext(filename))
  if (!nzchar(archivo)) return(invisible(NA_integer_))
  if (dir.exists(carpeta)) archivo <- .entregable_nombre_libre(carpeta, archivo)
  largo <- nchar(file.path(carpeta, archivo))
  if (largo > .ENTREGABLE_MAX_RUTA) {
    stop_api(409, "E_TABLERO_RUTA_LARGA",
             sprintf(paste0("La copia junto al proyecto tendría una ruta de %d caracteres y Windows admite hasta %d. ",
                            "Acorta el título del tablero o el nombre del proyecto, o guarda el proyecto en una carpeta ",
                            "más cercana a la raíz del disco."), largo, .ENTREGABLE_MAX_RUTA),
             details = list(largo = as.integer(largo), maximo = .ENTREGABLE_MAX_RUTA,
                            carpeta = carpeta, archivo = archivo))
  }
  invisible(as.integer(largo))
}
