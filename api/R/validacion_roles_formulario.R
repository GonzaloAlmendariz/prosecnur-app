# Lo que el formulario y Monitoreo dicen de las candidatas de "Identificación del caso".
#
# El contenido de una columna no distingue una respuesta de quien recolectó: "Qué se debería mejorar" trae textos que
# se repiten entre casos, igual que los nombres de un equipo. Aquí se descartan esas columnas con lo que se sabe de
# ellas:
#
#   agente  una pregunta del formulario solo pasa si su nombre o su enunciado dicen que es el equipo de campo; una
#           columna que no está en el formulario, solo si su nombre lo dice o si sus valores tienen forma de nombre.
#   llave   primero la que se rotula como código o número de la encuesta; las columnas que la plataforma agrega a cada
#           fila (`_index`, `_id`, `_uuid`) quedan para cuando no hay otra.
#
# Lo declarado en Monitoreo va primero, y solo si esa columna está en la base.

# Enunciado que nombra al equipo de campo ("Nombre del encuestador", "Código de operadora").
.ROLES_ROTULO_DE_EQUIPO <- paste0(
  "\\b(encuestador|entrevistador|enumerador|operador|supervisor|aplicador|recopilador|recolector)(a|es|as)?\\b")

.ROLES_LLAVE_TECNICA <- "^(_index|_id|_uuid|_submission__(id|uuid)|meta/instanceid|instanceid|_parent_index)$"

.roles_etiquetas <- function(survey) {
  if (!is.data.frame(survey) || !nrow(survey) || !"name" %in% names(survey)) return(NULL)
  .survey_label_map(survey)
}

.roles_enunciado <- function(etiquetas, variable) {
  if (is.null(etiquetas) || !variable %in% names(etiquetas)) return("")
  et <- trimws(as.character(etiquetas[[variable]] %||% "")[1])
  if (is.na(et) || identical(et, variable)) "" else et
}

.roles_agente_admitido <- function(p, etiquetas) {
  if (p$nombre_de_equipo) return(TRUE)
  if (is.null(etiquetas)) return(TRUE)
  if (p$nombre %in% names(etiquetas)) {
    return(grepl(.ROLES_ROTULO_DE_EQUIPO, .roles_enunciado(etiquetas, p$nombre), ignore.case = TRUE, perl = TRUE))
  }
  p$nominal >= 0.5
}

# Orden de las llaves según lo que se sabe de cada una; las técnicas se van si hay otra.
.roles_ordenar_llaves <- function(llaves, etiquetas) {
  tecnica <- vapply(llaves, function(p) grepl(.ROLES_LLAVE_TECNICA, tolower(p$nombre)), logical(1))
  if (length(llaves) && !all(tecnica)) llaves <- llaves[!tecnica]
  rotulada <- vapply(llaves, function(p) {
    grepl(.VCC_ROTULO_DE_CODIGO, .roles_enunciado(etiquetas, p$nombre), ignore.case = TRUE, perl = TRUE)
  }, logical(1))
  c(llaves[rotulada], llaves[!rotulada])
}

#' Columnas que Monitoreo ya declaró como operador y como llave del caso
#' @keywords internal
.roles_declarados_en_monitoreo <- function(config) {
  uno <- function(x) { v <- trimws(as.character(x %||% "")[1]); if (is.na(v)) "" else v }
  config <- if (is.list(config)) config else list()
  casos <- if (is.list(config$cases)) config$cases else list()
  list(agente = uno(config$enumerator_var), llave = uno(casos$case_id_var))
}

# La declarada pasa al frente con su motivo. Una columna vacía o con un solo valor no dice quién recolectó.
.roles_anteponer_declarada <- function(candidatas, variable, perfiles, n, max_por_rol, unica = FALSE) {
  p <- Filter(function(x) identical(x$nombre, variable), perfiles)
  if (!nzchar(variable) || !length(p) || p[[1]]$distintos < 2L) return(candidatas)
  p <- p[[1]]
  if (unica && (p$ratio < .ROLES_LLAVE_RATIO || grepl(.ROLES_LLAVE_TECNICA, tolower(variable)))) return(candidatas)
  otras <- Filter(function(x) !identical(x$variable, variable), candidatas)
  primera <- list(variable = variable, distintos = as.integer(p$distintos), cobertura = round(p$cobertura, 3),
                  porque = sprintf("Declarado en Monitoreo: %d valores distintos en %d casos.", p$distintos, n))
  utils::head(c(list(primera), otras), max_por_rol)
}
