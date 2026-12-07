# ¿Una opción es el "Otro" de su pregunta? Regla única por el rótulo (A4 de la segunda pasada de Procesamiento).
#
# Antes la regla vivía repetida: el motor marcaba como sugeridos los rótulos con "otro" y los códigos 70, 95, 98 y 99
# (`es_otros_sugerido` de `.opciones_sm`), y el front volvía a leer el rótulo con su propia expresión (`rotuloEsOtro`,
# modeloUnidades.ts). Los códigos 98 y 99 suelen ser "No sabe" y "No responde", así que esa sugerencia sirve para
# preseleccionar la dummy en el selector, no para decir que la pregunta tiene un "Otro". Aquí va la lectura por el
# rótulo, la que usa el filtro "Cerradas con Otro", y el motor la publica en cada opción (`es_otros_por_rotulo`).
#
# Cuenta como "Otro" un rótulo que es solo "Otro" ("Otros", "Otra:", "Other", "Otro(a)", "Otros/as") o que nombra
# un otro y pide especificar ("Otro, especifique", "Otros (detallar)", "Otra: ¿cuál?", "Especifique otro",
# "Otro (indique)", "Other, please describe"). "Otro pariente" o "Encuestado u otro miembro del hogar" tienen
# contenido propio y no cuentan; "¿Cuál?" solo o "Sí, especificar" (piden detalle sin nombrar un otro), tampoco.

.CODIF_ROTULO_SOLO_OTRO <- "^(otro|otra|otros|otras|other|others)(\\s*[(/]\\s*(a|as|o|os)\\s*\\)?)?[[:space:],.:;()-]*$"
.CODIF_ROTULO_ESPECIFICAR <- "especifi|specify|detall|\\bcual\\b|\\bindi(que|quen|car|ca)\\b|\\bmencion(e|en|ar)\\b|\\bprecis(e|en|ar)\\b|describ"
.CODIF_ROTULO_NOMBRA_OTRO <- "\\b(other|others|otro|otra|otros|otras)\\b"

#' ¿El rótulo de una opción es el de un "Otro"?
#' @keywords internal
.codif_rotulo_es_otro <- function(label) {
  x <- as.character(label %||% "")
  x[is.na(x)] <- ""
  x <- gsub("<[^>]+>", "", x)                       # rótulos con marcado (negritas de Kobo)
  x <- tolower(trimws(iconv(x, from = "UTF-8", to = "ASCII//TRANSLIT", sub = "")))
  x <- gsub("[\"'`^~]", "", x)                      # restos de la transliteración de tildes
  grepl(.CODIF_ROTULO_SOLO_OTRO, x, perl = TRUE) |
    (grepl(.CODIF_ROTULO_ESPECIFICAR, x, perl = TRUE) & grepl(.CODIF_ROTULO_NOMBRA_OTRO, x, perl = TRUE))
}

#' Opciones de una pregunta de opción única, con la marca de "Otro" por su rótulo
#'
#' Una de opción única no tiene dummies: basta el código, el rótulo y la marca, para que "Cerradas con Otro" la cuente
#' aunque el motor no le proponga un texto por su nombre (DWE06_land en RMS).
#' @keywords internal
.codif_opciones_so <- function(list_name, inst) {
  list_name <- as.character(list_name %||% "")[1]
  if (is.na(list_name) || !nzchar(list_name)) return(list())
  ch <- .codif_choice_rows(inst, list_name)
  if (!nrow(ch)) return(list())
  lbls <- .codif_choice_labels(ch)
  marca <- .codif_rotulo_es_otro(lbls)
  lapply(seq_len(nrow(ch)), function(i) {
    list(codigo = as.character(ch$name[i]), label = lbls[i], es_otros_por_rotulo = isTRUE(marca[i]))
  })
}
