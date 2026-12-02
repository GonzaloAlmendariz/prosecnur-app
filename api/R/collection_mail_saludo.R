# collection_mail_saludo.R — el respaldo del saludo para quien no tiene nombre.
#
# El saludo (`greeting`) puede llevar `fallback`: la línea completa que recibe
# la persona sin nombre en la lista. Es opcional. Sin él, o si viene vacío o solo
# con espacios (también los invisibles), el respaldo es el mismo saludo sin el
# campo, con el espacio y la puntuación que sobran ya limpios:
#
#   "Estimado(a) {{nombre}}:"        -> "Estimado(a):"
#   "Hola, {{nombre}}:"              -> "Hola:"
#   "¡Hola, {{nombre}}!"             -> "¡Hola!"
#   "{{nombre}}, buenos días:"       -> "Buenos días:"
#
# Una sola función (`.cmail_greeting_fallback`) decide el respaldo para la vista
# previa, la exportación (`*|IF:FNAME|*…*|ELSE:|*respaldo*|END:IF|*` en
# Mailchimp), la revisión "sin dato" y el HTML importado. SurveyMonkey no tiene
# condicionales: ahí el saludo sale con [FirstName] y la revisión lo avisa.

.CMAIL_NOMBRE_RE <- "\\{\\{\\s*nombre\\s*\\}\\}"

#' El saludo sin `{{nombre}}`; NULL si el texto no lo usa o no queda nada que decir.
#' @keywords internal
.cmail_greeting_sin_nombre <- function(text) {
  text <- .cmail_one(text)
  if (is.null(text) || !("nombre" %in% .cmail_tokens(text))) return(NULL)
  # El campo se va con las marcas de énfasis que solo lo envolvían a él.
  x <- gsub(paste0("(\\*{1,3})\\s*", .CMAIL_NOMBRE_RE, "\\s*\\1"), "", text, perl = TRUE)
  x <- gsub(.CMAIL_NOMBRE_RE, "", x, perl = TRUE)
  x <- gsub("\\s+", " ", x, perl = TRUE)
  x <- gsub(" ([,.:;!?])", "\\1", x, perl = TRUE)
  # La coma que precedía al nombre cede ante el signo que lo seguía: "Hola,:" -> "Hola:".
  x <- gsub("[,;]+([,.:;!?])", "\\1", x, perl = TRUE)
  x <- gsub("([¡¿(]) ", "\\1", x, perl = TRUE)
  sin_inicio <- sub("^[\\s,.:;]+", "", x, perl = TRUE)
  recortado <- !identical(sin_inicio, x)
  x <- .cmail_trim_blancos(sin_inicio)
  if (!grepl("[[:alnum:]]", x)) return(NULL)
  # Si el nombre abría la frase, lo que queda empieza en mayúscula.
  if (recortado) x <- paste0(stringi::stri_trans_toupper(substr(x, 1L, 1L), locale = "es"), substr(x, 2L, nchar(x)))
  x
}

#' El respaldo que escribió la persona; NULL si falta o solo trae blancos.
#' @keywords internal
.cmail_greeting_fallback_escrito <- function(b) {
  fb <- .cmail_one(b$fallback)
  if (is.null(fb) || !nzchar(.cmail_trim_blancos(fb))) return(NULL)
  fb
}

#' El respaldo del saludo: el escrito o, sin él, el saludo sin el nombre.
#' NULL si no hay ninguno de los dos (el saludo no usa `{{nombre}}` o es solo el nombre).
#' @keywords internal
.cmail_greeting_fallback <- function(b) {
  .cmail_greeting_fallback_escrito(b) %||% .cmail_greeting_sin_nombre(b$text)
}
