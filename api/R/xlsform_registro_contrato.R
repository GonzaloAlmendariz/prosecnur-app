# xlsform_registro_contrato.R — el uso "registro" de un formulario y los campos que exige.
#
# Decisión de Gonzalo (9 dic 2026, propuesta "Formularios como herramienta de registro de datos"): además de la
# encuesta y del control de campo, un formulario puede ser un registro del equipo (bitácora, incidencias, un informe
# que se llena cada cierto tiempo). Un registro sólo se puede ordenar y cruzar si cada fila dice sobre qué unidad es,
# cuándo se registró y quién lo registró: esos tres campos son obligatorios. El lugar y las observaciones son
# opcionales. Mismo contrato y misma revisión que el formulario de control (xlsform_control_contrato.R): se empareja
# por el `name` de la fila, con alias, y se comprueba el tipo base.

#' El contrato de un formulario de registro.
#' @keywords internal
xlsform_contrato_registro <- function() {
  list(
    familia = "registro",
    titulo = "Registro del equipo",
    descripcion = "Lo llena el equipo cada vez que hay algo que registrar: una visita, una incidencia, un informe.",
    obligatorios = list(
      .xcc_campo("codigo_unidad", "Código de la unidad registrada", c("text", "select_one", "integer"),
                 "Saber sobre qué unidad es cada registro y juntar los registros de una misma unidad",
                 c("codigo", "llave", "id_unidad", "unidad", "codigo_registro")),
      .xcc_campo("fecha_registro", "Fecha del registro", c("date", "datetime", "today", "start"),
                 "Ordenar los registros y contarlos por periodo", c("fecha", "today", "start", "fecha_visita")),
      .xcc_campo("registrador", "Quién registra", c("text", "select_one", "username"),
                 "Saber quién hizo cada registro", c("responsable", "encuestador", "supervisor", "username", "usuario"))
    ),
    opcionales = list(
      .xcc_campo("lugar", "Lugar", c("geopoint", "start-geopoint"), "Ubicar el registro en un mapa",
                 c("gps", "ubicacion", "start_geopoint", "punto")),
      .xcc_campo("observaciones", "Observaciones", c("text"), "Leer las notas de quien registra",
                 c("observacion", "comentarios"))
    )
  )
}

#' El contrato del uso de un formulario: control (por tipo de estudio), registro o ninguno (encuesta).
#' @keywords internal
xlsform_contrato_del_uso <- function(uso, familia = "", s = NULL) {
  switch(as.character(uso %||% "")[1],
         control = xlsform_contrato_control(familia, s),
         registro = xlsform_contrato_registro(),
         NULL)
}

#' Revisa un formulario contra el contrato de su uso. NULL si el uso no exige campos (encuesta).
#' @return La misma forma que `xlsform_control_revisar()`.
#' @keywords internal
xlsform_uso_revisar <- function(workbook, uso, familia = "", s = NULL) {
  if (identical(uso, "control")) return(xlsform_control_revisar(workbook, familia, s))
  contrato <- xlsform_contrato_del_uso(uso, familia, s)
  if (is.null(contrato)) return(NULL)
  preguntas <- .xcc_preguntas(workbook)
  obligatorios <- lapply(contrato$obligatorios, .xcc_revisar_campo, preguntas = preguntas)
  opcionales <- lapply(contrato$opcionales, .xcc_revisar_campo, preguntas = preguntas)
  pendientes <- Filter(function(x) !identical(x$estado, "ok"), obligatorios)
  list(
    familia = contrato$familia,
    titulo = contrato$titulo,
    descripcion = contrato$descripcion,
    cumple = !length(pendientes),
    obligatorios = obligatorios,
    opcionales = opcionales,
    faltan = vapply(pendientes, function(x) x$rotulo, "")
  )
}
