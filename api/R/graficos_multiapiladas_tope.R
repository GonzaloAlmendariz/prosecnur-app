# Una multiapilada lleva a lo más seis barras (checklist-histograma-serie-antetitulo-2026-10-14.md, M1).
#
# Gonzalo (2026-10-14), ante «seis temas» repartidos en tres láminas de dos: «creo que el máximo pueden ser 6 barras
# para seguir asegurando que se vea bien […] para evitar ello mejor limitamos multiapiladas a 6 barras únicamente».
# Seis barras es lo que cabe en una lámina del estándar sin adelgazar la barra ni apretar las cifras chicas (dos temas
# de tres públicos, o seis preguntas). El editor no deja pasar de ahí; el motor, para un plan anterior a la regla,
# sigue partiendo en «(cont.)» pero lo avisa con la cifra y lo que hay que hacer.

.MULTIAPILADAS_MAX_BARRAS <- 6L

# Gonzalo, 2026-12-20 (prueba Acredita): una sola premisa comparada entre más de seis públicos entra en una lámina hasta
# nueve, con la barra y la letra apretadas a su mínimo legible. Con dos premisas o más el tope sigue en seis.
.MULTIAPILADAS_MAX_PUBLICOS_PREMISA <- 9L

#' Barras que admite una lámina de multiapilada: nueve si es una sola premisa por públicos, seis en lo demás
#' @param n_premisas Premisas con públicos de la lámina (`NA` o 0 si no las hay).
#' @keywords internal
.multiapiladas_tope_de <- function(n_premisas = NA_integer_) {
  n_premisas <- suppressWarnings(as.integer(n_premisas)[1])
  if (!is.na(n_premisas) && n_premisas == 1L) .MULTIAPILADAS_MAX_PUBLICOS_PREMISA else .MULTIAPILADAS_MAX_BARRAS
}

#' Avisa una multiapilada con más barras de las que admite una lámina
#' @param n_barras Barras que dibuja la lámina (filas de la escala, sin la Total).
#' @param n_premisas Premisas con públicos (una sola admite hasta nueve barras).
#' @keywords internal
.multiapiladas_aviso_tope <- function(n_barras, n_premisas = NA_integer_) {
  n_barras <- suppressWarnings(as.integer(n_barras)[1])
  tope <- .multiapiladas_tope_de(n_premisas)
  if (is.na(n_barras) || n_barras <= tope) return(invisible(FALSE))
  .pulso_aviso(.aviso_en_lamina(sprintf(
    "la multiapilada tiene %d barras y el máximo es %d: divídela en láminas de hasta %d barras.",
    n_barras, tope, tope)))
  invisible(TRUE)
}

#' Título de un tema sin título declarado: el enunciado si el tema es una pregunta en varias bases, si no su clave
#'
#' Un tema que se llama como la pregunta que repite en cada público (`p3_4` = `docentes$p3_4`, `estudiantes$p3_4`)
#' rotula con el enunciado, no con el nombre de la columna.
#' @keywords internal
.multiapiladas_tema_por_defecto <- function(tema, refs, titulo_de) {
  refs <- as.character(unlist(refs))
  vars <- unique(sub("^.*\\$", "", refs))
  if (length(refs) && length(vars) == 1L && identical(vars, tema)) {
    t <- tryCatch(as.character(titulo_de(refs[1]))[1], error = function(e) NA_character_)
    if (length(t) && !is.na(t) && nzchar(trimws(t))) return(t)
  }
  tema
}

#' ¿"Una barra por pregunta" es una sola premisa entre públicos? (la misma pregunta, cada ref de otra base)
#'
#' Prueba con Acreditación (2026-12-20): el plan guardado armaba una lámina por premisa con `modo = "var"` y nueve
#' referencias (`Docentes$p3_4`, …, `Egresados_de_posgrado_CENTRUM$p3_4`); salía partida en dos y ordenada por el
#' Top Two Box. Es la misma lámina que `var_cruce` con un tema, que admite hasta nueve barras y conserva el orden.
#' @return El nombre de la pregunta, o `NULL` si no lo es.
#' @keywords internal
.multiapiladas_premisa_entre_publicos <- function(vars) {
  vars <- as.character(vars)
  if (length(vars) < 2L || !all(grepl("^[^$]+\\$[^$]+$", vars))) return(NULL)
  base <- sub("\\$.*$", "", vars); var <- sub("^.*\\$", "", vars)
  if (length(unique(var)) == 1L && !anyDuplicated(base)) var[1] else NULL
}
