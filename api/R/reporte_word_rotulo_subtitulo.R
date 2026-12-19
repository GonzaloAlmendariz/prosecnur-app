# reporte_word_rotulo_subtitulo.R — el rótulo Word de una figura lleva la pregunta o el tema (W1, Gonzalo 2026-12-19)
#
# Antes (2026-11-02, Perfil CCSS 2026) el subtítulo de `p_slide_1_grafico` entraba al rótulo como "título — subtítulo", y
# los cortes de una multiapilada anteponían el título de la lámina ("hallazgo — pregunta"). W1 lo cambia: en el Word el
# rótulo de la figura dice la pregunta o el tema; el hallazgo es del PPT y en el informe lo redacta el texto. Por defecto
# la figura no lleva subtítulo; si el informe lo pide (`opciones_documento$subtitulos = TRUE`), el subtítulo de la lámina
# va en una línea gris y centrada entre el rótulo y el gráfico (`.word_subtitulo_figura`). El PPT no cambia.
# `reporte_plan_ppt.R` está congelado a crecimiento: sigue llamando a `.word_titulo_con_subtitulo()`, que ahora deja el
# subtítulo colgado del título en vez de pegarlo.

#' Título del rótulo Word con el subtítulo de la lámina colgado aparte (W1)
#' @param titulo Título ya resuelto de la figura (puede ser vacío o el espacio duro de «sin título»).
#' @param subtitulo Subtítulo de la lámina o NULL.
#' @return El mismo título, con el atributo `word_subtitulo` cuando la lámina trae uno distinto del título; sin título,
#'   el subtítulo hace de título.
#' @keywords internal
.word_titulo_con_subtitulo <- function(titulo, subtitulo) {
  sub <- .word_rotulo_titulo(subtitulo)
  if (!nzchar(sub)) return(titulo)
  tit <- .word_rotulo_titulo(titulo)
  if (nzchar(tit) && grepl(tolower(sub), tolower(tit), fixed = TRUE)) return(titulo)
  if (!nzchar(tit)) return(sub)   # una figura sin título toma el subtítulo de la lámina como rótulo
  attr(titulo, "word_subtitulo") <- sub
  titulo
}

#' Subtítulo de la figura colgado de su título (`.word_titulo_con_subtitulo`): texto o ""
#' @keywords internal
.word_subtitulo_de <- function(titulo) .word_rotulo_titulo(attr(titulo, "word_subtitulo", exact = TRUE))

#' Rótulo de una figura que sale de un tema o una pregunta dentro de una lámina (W1): la pregunta o el tema
#'
#' Reemplaza, en los cortes del Word, a `.word_titulo_bloque_multi()` ("lámina — tema"), que pegaba el título de la
#' lámina (muchas veces un hallazgo) con una raya. Sin tema, queda el título de la lámina.
#' @param titulo_lamina Título de la lámina (se usa sólo si no hay tema).
#' @param tema Enunciado de la pregunta o título del tema.
#' @keywords internal
.word_titulo_tema <- function(titulo_lamina, tema) {
  t <- .word_rotulo_titulo(tema)
  if (nzchar(t)) return(t)
  .word_rotulo_titulo(titulo_lamina)
}

#' Rótulo "Tema, público" de una figura de una sola barra (modo "por barra"), sin raya (guía de redacción)
#' @keywords internal
.word_titulo_tema_actor <- function(tema, actor) {
  t <- .word_rotulo_titulo(tema); a <- .word_rotulo_titulo(actor)
  if (!nzchar(t)) return(a)
  if (!nzchar(a) || identical(tolower(t), tolower(a))) return(t)
  paste0(t, ", ", a)
}

#' Subtítulo gris y centrado entre el rótulo y el gráfico (W1, opción del informe)
#' @keywords internal
.word_subtitulo_figura <- function(doc, texto) {
  if (!.word_tiene(texto)) return(doc)
  officer::body_add_fpar(doc, officer::fpar(officer::ftext(trimws(texto))), style = "Subtítulo de gráfico")
}
