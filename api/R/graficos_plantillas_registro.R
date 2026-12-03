# =============================================================================
# graficos_plantillas_registro.R — el registro único de plantillas de PowerPoint del informe (fase 2e del formato)
# =============================================================================
#
# Las plantillas eran una lista cerrada de dos ids repetida en cuatro sitios (`.graficos_delivery_options` y
# `.graficos_resolve_template_pptx` en router_graficos.R, `.LAM_PLANTILLAS_CLIENTE` en lamina_plantilla_cliente.R y la
# validación de `graficos_slide_template_contract.R`), y un id que no fuera uno de los dos caía en silencio a la de
# Pulso. Aquí vive la tabla única: id, archivo en `inst/plantillas/`, si es de cliente (sus piezas vienen del master y
# las láminas de gráfico van por la ruta de la plantilla) y el perfil que la pide por defecto. Agregar una plantilla es
# agregar una fila. Checklist de Gráficos ACNUR, ítem 18 (plan aprobado el 2026-12-03).

#' Plantillas registradas
#' @keywords internal
.PLANTILLAS_INFORME <- list(
  generic_16_9 = list(archivo = "plantilla_16_9.pptx", cliente = FALSE, perfil = NULL),
  acnur_16_9 = list(archivo = "plantilla_acnur_16_9.pptx", cliente = TRUE, perfil = "acnur_kobo_cruncher_plus")
)

#' La plantilla por defecto (la de Pulso)
#' @keywords internal
.PLANTILLA_DEFECTO <- "generic_16_9"

#' Ids registrados
#' @keywords internal
.plantillas_ids <- function() names(.PLANTILLAS_INFORME)

#' Archivo de una plantilla registrada; con un id desconocido, el de la plantilla por defecto
#' @keywords internal
.plantilla_archivo <- function(id) {
  (.PLANTILLAS_INFORME[[.plantilla_id_valido(id, avisar = FALSE)]])$archivo
}

#' Plantillas de cliente: archivo con el id como nombre (c(acnur_16_9 = "plantilla_acnur_16_9.pptx"))
#' @keywords internal
.plantillas_de_cliente <- function() {
  de_cliente <- Filter(function(p) isTRUE(p$cliente), .PLANTILLAS_INFORME)
  vapply(de_cliente, function(p) p$archivo, character(1))
}

#' La plantilla que pide un perfil por defecto, o "" si ningún registro la asocia
#' @keywords internal
.plantilla_por_perfil <- function(perfil) {
  perfil <- trimws(as.character(perfil %||% "")[1])
  if (is.na(perfil) || !nzchar(perfil)) return("")
  hit <- names(Filter(function(p) identical(p$perfil, perfil), .PLANTILLAS_INFORME))
  if (length(hit)) hit[[1]] else ""
}

#' Un id de plantilla válido: el pedido si está registrado; si no, la plantilla por defecto
#'
#' Un id no registrado ya no cae en silencio: con `avisar` se dice cuál se pidió y cuál se usa.
#' @keywords internal
.plantilla_id_valido <- function(id, avisar = TRUE) {
  id <- trimws(as.character(id %||% "")[1])
  if (!is.na(id) && id %in% .plantillas_ids()) return(id)
  if (isTRUE(avisar) && !is.na(id) && nzchar(id)) {
    texto <- sprintf("La plantilla \"%s\" no está registrada: el informe sale con la de Pulso.", id)
    if (exists(".pulso_aviso", mode = "function")) .pulso_aviso(texto) else message(texto)
  }
  .PLANTILLA_DEFECTO
}
