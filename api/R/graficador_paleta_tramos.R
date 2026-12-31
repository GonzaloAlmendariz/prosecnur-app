# Tramos de una cantidad ("18 a 29 años", "Hasta 5 minutos"): van de menos a más y ningún extremo es mejor que el otro.
# La Likert los pintaba de naranja a verde, como si los de más edad fueran la respuesta favorable. Sin paleta propia
# toman un solo tono, de claro a oscuro. El Dashboard y las combinaciones de Gráficos usan la misma regla
# (`frontend/src/features/dashboard/tablero/modelo/listaDeTramos.ts`), y las dos pruebas comparten los casos.

.TRAMO_NUMERO <- "[0-9]+([.,][0-9]+)*"
.TRAMO_UNIDAD <- "(minutos?|horas?|dias?|semanas?|mes(es)?|anos?)"
.TRAMO_PATRON <- paste(
  paste0("(^|[^0-9.,])", .TRAMO_NUMERO, "( ?%| ?", .TRAMO_UNIDAD, ")? ?(a|al|-|y|hasta) (menos de )?(s/ ?)?", .TRAMO_NUMERO),
  paste0("\\b(hasta|menos de|mas de|desde|mayor(es)? (de|a|que)|menor(es)? (de|a|que)|entre) (los |las )?(s/ ?)?", .TRAMO_NUMERO),
  paste0(.TRAMO_NUMERO, "( ?%| ?[a-z]+)? (o|a|y) (mas|menos)\\b"),
  paste0("\\b(hasta|menos de|mas de) (un|una|medio|media) ", .TRAMO_UNIDAD, "\\b"),
  sep = "|"
)

#' ¿Las opciones son tramos de una cantidad?
#'
#' Al menos tres opciones sustantivas y, de ellas, dos como mínimo y la mitad o más nombran un tramo.
#' @param rotulos Etiquetas de las opciones; las de "No sabe" o "Sin información" no cuentan.
#' @keywords internal
.es_lista_de_tramos <- function(rotulos) {
  rotulos <- enc2utf8(as.character(rotulos))
  rotulos <- rotulos[!is.na(rotulos) & nzchar(trimws(rotulos))]
  pasos <- rotulos[!grepl(.DIVERGENTES_ESPECIAL, rotulos, ignore.case = TRUE)]
  if (length(pasos) < 3L) return(FALSE)
  n <- chartr("áéíóúüñ\u2013", "aeiouun-", tolower(trimws(pasos)))
  n <- gsub("([0-9])\\s*-\\s*([0-9])", "\\1 - \\2", n)
  con <- sum(grepl(.TRAMO_PATRON, n, perl = TRUE))
  con >= 2L && con * 2L >= length(pasos)
}

#' Paleta de partida de unos tramos, o `NULL` si las opciones no lo son
#'
#' Un solo tono de claro a oscuro (las clases del mapa del estándar) y lo especial en gris.
#' @keywords internal
.paleta_de_tramos <- function(rotulos) {
  rotulos <- as.character(rotulos)
  if (!.es_lista_de_tramos(rotulos)) return(NULL)
  especial <- grepl(.DIVERGENTES_ESPECIAL, rotulos, ignore.case = TRUE)
  vals <- rep(unname(.std_paleta("likert"))[5], length(rotulos))
  vals[!especial] <- grDevices::colorRampPalette(.std_paleta("mapa"))(sum(!especial))
  stats::setNames(vals, rotulos)
}
