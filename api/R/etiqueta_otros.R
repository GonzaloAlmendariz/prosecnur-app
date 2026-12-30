# etiqueta_otros.R — qué etiqueta de opción es «otro» y se imprime como «Otros».
#
# Una sola regla para Frecuencias (`.freq_clean_other_label_es`) y el mazo (`.reporte_plan_clean_other_label_es`).
# Antes cada sitio marcaba como «otro» toda etiqueta que EMPEZARA por otro/otra, y CCSS 2026 imprimió «Otra persona
# responsable o tutor/a» como «Otros» (y la sumó con el «Otro (especifique)»). Ahora es «otro» sólo la etiqueta que,
# quitado el «especifique» / «¿cuál?» y la puntuación final, queda en other/otro/otra/otros/otras.

# «Especificar» solo se quita cuando es la instrucción de escribir: entre paréntesis, tras un signo («Otro, especifique:»)
# o al final. «Instagram sin especificar cuenta» o «No especifica» lo llevan como parte del rótulo y se conservan.

#' Etiquetas sin la instrucción de escribir («(especifique)», «, por favor especificar», «: ¿cuál?» tras ella)
#' @noRd
.etiqueta_sin_instruccion <- function(y) {
  pide <- "(?:please\\s+specify|specify|(?:por\\s+favor,?\\s+)?especif(?:icar|ique|ica)(?:\\s+por\\s+favor)?)"
  cual <- "(?:\\s*,?\\s*¿?\\s*cu[aá]l(?:es)?\\s*\\??)?"
  fin <- "[\\s:.…]*"
  sub_i <- function(patron, x) gsub(paste0("(*UCP)", patron), "", x, ignore.case = TRUE, perl = TRUE)
  y <- enc2utf8(as.character(y))
  y <- sub_i("\\s*\\((?![^)]*\\b(?:sin|no|not)\\s)[^)]*(?:especifi|specif|please)[^)]*\\)", y)
  y <- sub_i(paste0("(?<=\\S)\\s*[,;:.\\-–—]\\s*", pide, "\\b[^,;]*$"), y)
  # Al final y sin signo: «Otra red social especificar». Tras una negación o una preposición es parte de la frase.
  sub_i(paste0("(?<!\\bsin)(?<!\\bno)(?<!\\bnot)(?<!\\bpara)(?<!\\bpor)(?<!\\bde)(?<!\\ba)(?<!\\bal)(?<!\\bque)(?<!\\bse)(?<=\\S)\\s+", pide, "\\b", cual, fin, "$"), y)
}

#' ¿Cada etiqueta es la opción «otro»?
#' @param x Etiquetas de opción.
#' @return `logical` del largo de `x`.
#' @noRd
.etiqueta_es_otros <- function(x) {
  y <- as.character(x)
  y[is.na(y)] <- ""
  y <- .etiqueta_sin_instruccion(y)
  # stringi y no iconv: el iconv de macOS translitera «cuál» como «cu'al».
  norm <- stringi::stri_trans_general(trimws(y), "Latin-ASCII")
  norm <- tolower(trimws(gsub("\\s+", " ", norm, perl = TRUE)))
  s <- gsub("\\s*\\([^)]*cual[^)]*\\)", "", norm, perl = TRUE)
  s <- gsub("\\s*,?\\s*\\??\\s*(cual|cuales)\\s*\\??", "", s, perl = TRUE)
  s <- trimws(gsub("[[:space:][:punct:]]+$", "", s, perl = TRUE))
  s %in% c("other", "otro", "otra", "otros", "otras")
}

#' Etiquetas de opción como se imprimen: «Otros» para la opción que es «otro», y sin la instrucción de escribir ni los dos
#' puntos finales («Otra institución:» → «Otra institución»). No se renombra por ser la disparadora del `_otro`: la opción
#' 3 de A9 («Otra persona responsable…») también lo es, y su rótulo es el del instrumento.
#' @noRd
.etiqueta_opcion_imprimible <- function(y) {
  y[.etiqueta_es_otros(y)] <- "Otros"
  sub("\\s*:\\s*$", "", .etiqueta_sin_instruccion(y), perl = TRUE)
}
