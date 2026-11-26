# La pregunta de orden con tabla de lugares, leída en Carga.
#
# Un XLSForm expandido (Kobo o export del editor, xlsform_orden_tabla.R) trae,
# por cada pregunta `pX`, filas que en la base son auxiliares y puestos que en el
# formulario son `calculate`. Para Carga, Codificación y Analítica:
#
#   - `pX_1ra`, `pX_2da`… pasan a `select_one <lista de pX>`, con el rótulo
#     "<rótulo de pX> (1.er lugar)", "(2.º lugar)"…: son las variables del orden;
#   - `pX_cab`, `pX_l*` y `pX_m*` pasan a `note`, como ya lo son `pX_nota`,
#     `pX_v*` y `pX_pie`. Una `note` no es pregunta esperada en la base
#     (`.dn_expected_data_names`), es estructura en Analítica
#     (`.analitica_filter_data_to_inst` descarta su columna) y, como su nombre
#     sigue en el survey, la reconciliación no la cuenta como columna fuera del
#     formulario.
#
# Se aplica a la hoja survey recién leída, antes de que el lector derive nada
# (`leer_instrumento_xlsform` y `reporte_instrumento` la llaman una vez). Los
# demás XLSForm pasan sin cambios.

.CARGA_OT_ORDINALES <- c("1.er", "2.º", "3.er", "4.º", "5.º",
                         "6.º", "7.º", "8.º", "9.º", "10.º")

# Rótulo de un puesto: "<rótulo de pX> (1.er lugar)".
.carga_ot_rotulo_puesto <- function(rotulo, k) {
  sprintf("%s (%s lugar)", trimws(rotulo), .CARGA_OT_ORDINALES[[k]])
}

.carga_ot_poner <- function(df, col, filas, valores) {
  v <- as.character(df[[col]])
  v[filas] <- valores
  df[[col]] <- v
  df
}

#' Hoja survey con la tabla de lugares lista para Carga
#'
#' @param survey_raw hoja survey tal como la lee `readxl` (tibble o data.frame).
#' @return la misma hoja, con los puestos como selección única y las filas
#'   auxiliares como notas. Sin bloques reconocidos, la hoja sin cambios.
#' @keywords internal
carga_orden_tabla_survey <- function(survey_raw) {
  if (!is.data.frame(survey_raw) || !nrow(survey_raw) || !all(c("type", "name") %in% names(survey_raw))) {
    return(survey_raw)
  }
  nombres <- as.character(survey_raw$name)
  nombres[is.na(nombres)] <- ""
  if (!any(grepl("_orden$", nombres))) return(survey_raw)
  bloques <- xlsform_orden_tabla_reconocer(survey_raw)
  if (!length(bloques)) return(survey_raw)
  label_cols <- .ot_cols_idioma(names(survey_raw), "label")
  tipos <- as.character(survey_raw$type)
  tipos[is.na(tipos)] <- ""
  for (b in bloques) {
    fila_x <- b$filas[[1]]
    puestos <- match(b$puestos, nombres)
    lugar <- match(sub("^.*_", "", b$puestos), .OT_PUESTOS)
    survey_raw <- .carga_ot_poner(survey_raw, "type", puestos, paste("select_one", b$lista))
    for (col in label_cols) {
      rotulo <- as.character(survey_raw[[col]][fila_x])
      if (is.na(rotulo) || !nzchar(trimws(rotulo))) rotulo <- b$nombre
      survey_raw <- .carga_ot_poner(survey_raw, col, puestos,
                                    vapply(lugar, function(k) .carga_ot_rotulo_puesto(rotulo, k), character(1)))
    }
    auxiliares <- match(b$auxiliares, nombres)
    a_nota <- auxiliares[!grepl("^(note|begin_group|end_group|begin group|end group)$", trimws(tipos[auxiliares]))]
    survey_raw <- .carga_ot_poner(survey_raw, "type", a_nota, "note")
  }
  survey_raw
}
