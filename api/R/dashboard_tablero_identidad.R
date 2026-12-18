# "Por encargo de" del tablero publicado (pedido de Gonzalo del 2026-12-18: la cabecera dice el título, quién lo
# elaboró, por encargo de quién y el logo, como la portada de los informes).
#
# El documento guarda `identidad$encargo` solo si alguien lo escribió; sin la clave vale el cliente de la Ficha del
# estudio. El tablero publicado no lee la Ficha, así que el paquete lo escribe al armarse. Un "" guardado se respeta:
# la persona lo quitó a propósito.

#' La identidad del documento con `encargo` resuelto para publicar
#' @noRd
.tablero_identidad_con_encargo <- function(identidad, s) {
  if (!is.null(identidad$encargo)) return(identidad)
  # Una sesión sin Ficha del estudio (o con una que no se lee) publica sin encargo, igual que sin cliente.
  cliente <- tryCatch(.planner_leer(s)$secciones$estudio$valor$cliente %||% "", error = function(e) "")   # planner_modelo.R
  cliente <- .tablero_texto(cliente, 200L)
  if (nzchar(cliente)) identidad$encargo <- cliente
  identidad
}
