# Nombres de las secciones del instrumento en el tablero (prueba con un estudio
# real, 2026-11-26, D6 y D5).
#
# Un XLSForm escribe la etiqueta de un grupo con la marca de Markdown que
# formatea el formulario en campo ("### MÓDULO A. INFORMACIÓN GENERAL",
# "**Bloque laboral**"). El tablero la mostraba tal cual en la biblioteca, en
# Datos y en los separadores de la plantilla. Aquí se quita la marca y se le da
# nombre a un grupo sin etiqueta: el que tiene en el instrumento, en llano
# ("consentimiento_informado" pasa a "Consentimiento informado"). Un grupo sin
# etiqueta ni nombre legible queda sin nombre, y quien lo muestra dice
# "Preguntas sin sección".
#
# El título de partida de una batería (varias preguntas seguidas con la misma
# lista) sale de aquí también: el nombre de su sección o, si la sección tiene
# más de una batería, la nota que la abre; sin ninguno, el enunciado común de sus
# preguntas.

#' Texto sin la marca de Markdown ni HTML que usa un formulario
#'
#' Quita encabezados (`#`), negrita y cursiva (`**`, `__`, `*`, `_` que envuelven
#' palabras) y etiquetas HTML; junta los espacios de una línea y conserva los
#' saltos de línea (una nota los usa para separar párrafos). NA queda NA.
#' @keywords internal
.tablero_sin_markdown <- function(x) {
  x <- as.character(x)
  ok <- !is.na(x)
  if (!any(ok)) return(x)
  y <- x[ok]
  y <- gsub("<[^>]+>", "", y, perl = TRUE)
  y <- gsub("(?m)^[ \\t]{0,3}#{1,6}[ \\t]*", "", y, perl = TRUE)
  y <- gsub("[ \\t]+#+[ \\t]*$", "", y, perl = TRUE)
  y <- gsub("(\\*\\*|__)(.+?)\\1", "\\2", y, perl = TRUE)
  y <- gsub("(*UCP)(?<![\\w*])\\*(?=\\S)([^*\\n]+?)(?<=\\S)\\*(?![\\w*])", "\\1", y, perl = TRUE)
  y <- gsub("(*UCP)(?<![\\w_])_(?=\\S)([^_\\n]+?)(?<=\\S)_(?![\\w_])", "\\1", y, perl = TRUE)
  y <- trimws(gsub("[ \\t]+", " ", y, perl = TRUE))
  x[ok] <- y
  x
}

#' Nombre de un grupo del instrumento para el tablero
#'
#' Su etiqueta sin Markdown; sin etiqueta, su nombre en el instrumento en llano
#' (guiones bajos y puntos como espacios, con mayúscula inicial). NA si no tiene
#' ninguno legible (menos de tres letras seguidas).
#' @keywords internal
.tablero_nombre_de_grupo <- function(etiqueta, nombre) {
  e <- .tablero_sin_markdown(etiqueta %||% NA_character_)
  if (length(e) == 1L && !is.na(e) && nzchar(e)) return(e)
  n <- as.character(nombre %||% NA_character_)
  if (length(n) != 1L || is.na(n)) return(NA_character_)
  n <- trimws(gsub("\\s+", " ", gsub("[_.-]+", " ", n)))
  if (!grepl("[[:alpha:]]{3}", n)) return(NA_character_)
  paste0(toupper(substr(n, 1L, 1L)), tolower(substring(n, 2L)))
}

# Palabras con que un enunciado común no termina: lo que sigue se cortó.
.TABLERO_COLGANTES_DEL_COMUN <- c("a", "al", "con", "de", "del", "el", "en", "la", "las", "lo", "los", "o",
                                  "para", "por", "que", "se", "su", "sus", "tu", "tus", "un", "una", "y")

#' Enunciado común de varias preguntas
#'
#' Las palabras con que empiezan todas, sin la última si deja la frase colgando
#' (preposición, artículo, conjunción), sin signos al final. NA si comparten
#' menos de tres palabras.
#' @keywords internal
.tablero_enunciado_comun <- function(etiquetas) {
  etiquetas <- .tablero_sin_markdown(etiquetas)
  etiquetas <- etiquetas[!is.na(etiquetas) & nzchar(etiquetas)]
  if (length(etiquetas) < 2L) return(NA_character_)
  palabras <- strsplit(etiquetas, " ", fixed = TRUE)
  menor <- min(lengths(palabras))
  k <- 0L
  while (k < menor && length(unique(tolower(vapply(palabras, `[[`, "", k + 1L)))) == 1L) k <- k + 1L
  comun <- palabras[[1]][seq_len(k)]
  while (length(comun) && tolower(gsub("[[:punct:]]+$", "", comun[[length(comun)]])) %in% .TABLERO_COLGANTES_DEL_COMUN) {
    comun <- comun[-length(comun)]
  }
  if (length(comun) < 3L) return(NA_character_)
  gsub("[[:space:][:punct:]]+$", "", paste(comun, collapse = " "))
}

#' Título de partida de un bloque de una batería
#'
#' `tramo`: las variables del resumen de la fuente que forman la batería.
#' `baterias_en_la_seccion`: cuántas baterías de dos o más preguntas tiene su
#' sección. Con una sola, el nombre de la sección; con varias, la nota que abre
#' la batería (o el nombre de la sección si no tiene); sin ninguno, el enunciado
#' común. NA si no hay nada que lo nombre: el bloque se llama por su tipo.
#' @keywords internal
.tablero_titulo_de_bateria <- function(tramo, baterias_en_la_seccion = 1L) {
  seccion <- .tablero_sin_markdown(tramo[[1]]$seccion$etiqueta %||% NA_character_)
  nota <- .tablero_sin_markdown(tramo[[1]]$contexto %||% NA_character_)
  hay <- function(x) length(x) == 1L && !is.na(x) && nzchar(x)
  if (baterias_en_la_seccion > 1L && hay(nota)) return(nota)
  if (hay(seccion)) return(seccion)
  if (hay(nota)) return(nota)
  .tablero_enunciado_comun(vapply(tramo, function(v) as.character(v$etiqueta %||% NA_character_), ""))
}
