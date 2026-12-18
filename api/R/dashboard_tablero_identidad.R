# "Elaborado por" y "Por encargo de" del tablero publicado (pedido de Gonzalo del 2026-12-18: la cabecera dice el
# título, quién lo elaboró, por encargo de quién y el logo, como la portada de los informes).
#
# El documento guarda cada clave solo si alguien la escribió. Sin `elaborado_por` vale PULSO PUCP; sin
# `por_encargo_de`, el cliente de la Ficha del estudio. El tablero publicado no lee la Ficha, así que el paquete las
# escribe al armarse. Un "" guardado se respeta: la persona lo quitó a propósito.

# "Elaborado por" de partida, como la portada del Word y las de los recorridos (creditosDeRecorrido.ts lo repite).
TABLERO_ELABORADO_POR_DE_PARTIDA <- "PULSO PUCP"

#' La identidad del documento con "Elaborado por" y "Por encargo de" resueltos para publicar
#' @noRd
.tablero_identidad_con_encargo <- function(identidad, s) {
  if (is.null(identidad$elaborado_por)) identidad$elaborado_por <- TABLERO_ELABORADO_POR_DE_PARTIDA
  if (!is.null(identidad$por_encargo_de)) return(identidad)
  # Una sesión sin Ficha del estudio (o con una que no se lee) publica sin "Por encargo de", igual que sin cliente.
  cliente <- tryCatch(.planner_leer(s)$secciones$estudio$valor$cliente %||% "", error = function(e) "")   # planner_modelo.R
  cliente <- .tablero_texto(cliente, 200L)
  if (nzchar(cliente)) identidad$por_encargo_de <- cliente
  identidad
}
