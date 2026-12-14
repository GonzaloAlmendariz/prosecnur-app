# La facultad que DECLARA el estudiante como celda de la cuota, y qué hace con
# quien no declaró sexo.
#
# El avance por facultad se cuenta, desde el ADR 0079, con la facultad del AULA
# del plan: una respuesta hereda la de la fila a la que se atribuyó. Es lo
# correcto cuando la cuota se diseñó sobre el marco de aulas (HSVG2026) y es lo
# que `monitoreo_aulas_cruce_facultad_declarada.R` compara, sin cambiar el
# avance, contra lo que el alumno dice ser.
#
# UNSA 2026 mide al revés. Su cuota es "proporcional a los estudiantes de cada
# facultad" y el libro de seguimiento que ve la UNSA cuenta cada encuesta por la
# carrera que el estudiante declara (pregunta 4), con la facultad del aula sólo
# como respaldo si falta. Medido el 2026-12-14 sobre 2,546 efectivas, la
# facultad cambia en 68, y Psicología y Comunicación tenía 86 de 89 hombres por
# aula y 97 por carrera: el PDF decía que faltaban 3 y el libro que no faltaba
# ninguno. Gonzalo decidió que manda lo que dice el alumno.
#
# Dos opciones del estudio, ambas apagadas por defecto para que ningún estudio
# vigente se mueva (la prueba es de identidad):
#
# - `facultad_atribucion = "declarada"`: la celda de la respuesta es la facultad
#   que traduce `source_mapping$faculty_var` con `faculty_labels`; sin valor
#   reconocible cae a la del aula.
# - `sin_sexo_cubre = FALSE`: quien no declaró sexo ("Prefiero no responder") no
#   cubre ninguna celda de sexo. La brecha de la facultad es la suma de lo que
#   falta en cada celda. El ADR 0079 decía lo contrario ("pueden cubrir
#   cualquier celda"); el libro no los cuenta en ninguna.

# La config puede llegar completa o ya desempacada: se acepta cualquiera.
.mafd_bloque <- function(cfg) {
  if (!is.list(cfg)) return(list())
  if (is.list(cfg[["aulas_universitarias"]])) cfg[["aulas_universitarias"]] else cfg
}

#' Si el estudio mide la cuota por la facultad que declara el estudiante.
#'
#' @param cfg config de aulas universitarias, completa o ya desempacada.
#' @return `TRUE` sólo si lo declara y además hay variable de facultad.
#' @keywords internal
monitoreo_aulas_facultad_declarada_activa <- function(cfg = list()) {
  aulas <- .mafd_bloque(cfg)
  modo <- tolower(.monitoreo_scalar(aulas[["facultad_atribucion"]] %||% "", ""))
  if (!identical(modo, "declarada")) return(FALSE)
  # Sin variable declarada no hay de dónde leerla: se queda con el aula, que es
  # lo que el estudio tenía, y no inventa una celda.
  mapping <- aulas[["source_mapping"]] %||% list()
  nzchar(.monitoreo_scalar(mapping[["faculty_var"]] %||% "", ""))
}

#' Si una persona sin sexo declarado puede cubrir una celda de sexo.
#'
#' @param cfg config de aulas universitarias.
#' @return `TRUE` por defecto (ADR 0079); `FALSE` si el estudio lo declara.
#' @keywords internal
monitoreo_aulas_sin_sexo_cubre <- function(cfg = list()) {
  aulas <- .mafd_bloque(cfg)
  v <- aulas[["sin_sexo_cubre"]]
  if (is.null(v)) return(TRUE)
  isTRUE(.monitoreo_bool(v, TRUE))
}

#' La facultad que declara cada respuesta, ya traducida a nombre.
#'
#' Sólo la que se RECONOCE: un código sin etiqueta no se devuelve crudo, porque
#' compararía un número contra un nombre. Quien no declara, o declara algo que
#' el catálogo no traduce, queda en `""` y el llamador decide el respaldo.
#'
#' @param responses `data.frame` de respuestas.
#' @param cfg config de aulas universitarias.
#' @return vector de caracteres, uno por fila de `responses`.
#' @keywords internal
monitoreo_aulas_facultad_declarada_por_respuesta <- function(responses, cfg = list()) {
  n <- if (is.data.frame(responses)) nrow(responses) else 0L
  if (!n) return(character(0))
  vacio <- rep("", n)
  mapping <- .mafd_bloque(cfg)[["source_mapping"]] %||% list()
  var <- monitoreo_aulas_columna_declarada(
    responses, .monitoreo_scalar(mapping[["faculty_var"]] %||% "", ""))
  if (!nzchar(var)) return(vacio)
  etiquetas <- .mcfd_etiquetas(mapping)
  if (!length(etiquetas)) return(vacio)
  crudo <- trimws(as.character(responses[[var]]))
  vapply(crudo, function(v) {
    if (is.na(v) || !nzchar(v)) return("")
    e <- etiquetas[[v]]
    if (is.null(e)) "" else as.character(e)
  }, character(1), USE.NAMES = FALSE)
}

# El plan como data.frame para `.maac_atribucion()`, desde las unidades crudas
# del libro: es lo que `.calad_avance_diario()` ya hace por la misma razón (el
# normalizador descarta las filas sin `classroom_id`).
.mafd_plan_df <- function(unidades) {
  campo <- function(k) vapply(unidades %||% list(), function(u) .cai_txt(u[[k]]), character(1))
  data.frame(
    classroom_id = campo("classroom_id"),
    collection_unit_id = campo("collection_unit_id"),
    operational_code = campo("operational_code"),
    faculty = campo("faculty"),
    replacement_reason = campo("replacement_reason"),
    stringsAsFactors = FALSE
  )
}

#' Qué cuenta cada respuesta, y a qué facultad y sexo.
#'
#' Una sola lectura para el libro, el PDF y la serie diaria: la clave de la
#' facultad (declarada, con el aula de respaldo), si cuenta (válida, con aula del
#' plan y dentro del universo) y su sexo. Quien necesita una cifra por facultad
#' la agrega de aquí; no vuelve a cruzar.
#'
#' @param unidades filas del plan, como lista.
#' @param responses `data.frame` de respuestas.
#' @param validas vector lógico por fila, o `NULL` para el criterio del estudio.
#' @param cfg config de aulas universitarias.
#' @return `data.frame` con `clave`, `cuenta` y `sexo` (`"F"`, `"M"` o `""`), o
#'   `NULL` si no hay con qué cruzar.
#' @keywords internal
monitoreo_aulas_facultad_por_respuesta <- function(unidades, responses, validas = NULL,
                                                   cfg = list()) {
  if (!length(unidades) || !is.data.frame(responses) || !nrow(responses)) return(NULL)
  plan_df <- .mafd_plan_df(unidades)
  if (!nrow(plan_df)) return(NULL)
  n <- nrow(responses)
  aula <- .monitoreo_aulas_response_classroom(responses, cfg)
  valida <- if (!is.null(validas) && length(validas) == n) {
    validas %in% TRUE
  } else {
    .monitoreo_aulas_valid_response(responses, cfg)
  }
  atr <- .maac_atribucion(plan_df, valida, aula)
  facultad <- .monitoreo_aulas_response_faculty_values(responses, plan_df, aula, cfg)
  if (length(facultad) != n) facultad <- rep("", n)
  sex_col <- monitoreo_aulas_columna_sexo(responses, cfg)
  sexo <- if (nzchar(sex_col)) {
    monitoreo_aulas_sexo_key(.monitoreo_aulas_values(responses, sex_col, ""), cfg)
  } else {
    rep("", n)
  }
  if (length(sexo) != n) sexo <- rep("", n)
  data.frame(
    clave = ifelse(nzchar(facultad), .cm_criterios_fac_key(facultad), ""),
    cuenta = atr$valid & atr$matched & !atr$fuera & nzchar(facultad),
    sexo = ifelse(sexo %in% c("F", "M"), sexo, ""),
    stringsAsFactors = FALSE
  )
}
