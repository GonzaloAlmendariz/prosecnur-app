# hojas_ruta_codigos_via.R: códigos de vía en los rótulos (checklist de zonas, Z25).
#
# Un código de vía (PE-3S, CU-698, LM-120) es una sigla con número, no un nombre propio: `tools::toTitleCase`
# lo dejaba en "Pe-3s". Se aplica sobre la salida del title case compartido (`.hojas_ruta_title_case`), así que
# lo arreglan a la vez la ficha urbana de Material de campo y los PDF de Hojas de ruta.

# Pone en mayúsculas cada palabra con forma de código de vía: letras, guion y dígitos, con una letra final
# opcional ("PE-3S", "PE-1N", "CU-698"). Las palabras corrientes con guion ("Socio-Cultural") no cambian.
.hojas_ruta_codigos_via <- function(x) {
  x <- as.character(x)
  gsub("\\b([A-Za-z]{1,3}-[0-9]+[A-Za-z]?)\\b", "\\U\\1", x, perl = TRUE)
}

# En el device `pdf()` con la codificación ISO Latin-1, el carácter "-" (U+002D) se dibuja y se extrae como
# signo menos (U+2212). El guion tipográfico de esa codificación es el U+00AD: se ve como guion y la fuente lo
# trae. Sólo para texto que va al PDF; en hojas de cálculo y JSON el guion sigue siendo el "-" de siempre.
.hojas_ruta_pdf_guion <- function(x) {
  gsub("(?<=[[:alnum:]])-(?=[[:alnum:]])", "­", as.character(x), perl = TRUE)
}
