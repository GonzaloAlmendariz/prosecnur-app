# =============================================================================
# lamina_pie_resumen.R — el pie de las láminas de resumen lleva sólo la base, como el resto del informe
# =============================================================================
#
# Gonzalo, 2026-11-09: «en las notas no sé por qué no pueden ir las notas de base simples que ya usamos en el resto del
# informe». El pie de la escala, el contraste, las aperturas, el panorama, las fortalezas y la cobertura por categorías
# decía la base, el denominador, cómo se eligieron las preguntas, cuántas no cabían y quién menos quién. El informe de
# Arte (Informe PPT Arte 2026_FINAL_v4) sólo dice «Base: 115 docentes y 279 estudiantes»; tampoco imprime «Grupo chico»
# en ninguna lámina, así que esa nota también va al analista.
#
# Regla: al pie va la base de la lámina (y la base por grupo cuando difieren, como hasta ahora); lo demás —la frase de la
# regla y del tope, el denominador, «Diferencia: …», «Grupo chico: …», «Cada marca es una pregunta…»— va como aviso al
# analista. El analista puede escribir su nota en el campo «pie» de la lámina.

#' Pie de una lámina de resumen: la base (y las bases por grupo) al pie; las demás notas, como aviso al analista
#' @param base Base de la lámina. @param ... Notas que van al analista. @param en_pie Partes que sí van al pie (la base
#'   por grupo de la espec).
#' @return El texto del pie (o `""`).
#' @keywords internal
.lam_pie_resumen <- function(base, ..., en_pie = NULL, valores = NULL) {
  .lam_pie_resumen_avisar(unlist(list(...)))
  .lam_unir_base(en_pie, base, valores)
}

# Indicador de un gráfico que muestra varias respuestas de una pregunta múltiple, cada una con su cifra.
.INDICADOR_CADA_RESPUESTA <- "cada respuesta"

#' Qué son las cifras de la lámina, tras la base
#'
#' Gonzalo, 2026-11-10: «la base debe especificar qué significan los valores porque en ningún lado se explica». La base
#' dice a quién se le preguntó; esta frase, qué es cada cifra: «Las cifras son el porcentaje que eligió las dos
#' respuestas más favorables de la escala (Top Two Box)». Quién menos quién no va: «no hace falta especificar la
#' diferencia, solo qué significa el porcentaje en sí» (el mismo día). Un indicador propio del analista se nombra tal cual.
#' @param indicador Nombre del indicador (`corte_etiqueta`); vacío o «Top Two Box» da la frase del Top Two Box.
#' @param tipo `puntos` (una cifra por punto o barra) o `panorama` (cada punto es una pregunta).
#' @keywords internal
.lam_pie_valores <- function(indicador = NULL, tipo = c("puntos", "panorama")) {
  tipo <- match.arg(tipo)
  ind <- trimws(as.character(indicador %||% "")[1])
  if (is.na(ind) || !nzchar(ind)) ind <- "Top Two Box"
  que <- if (grepl("^top two box$", ind, ignore.case = TRUE)) {
    "el porcentaje que eligió las dos respuestas más favorables de la escala (Top Two Box)"
  } else if (identical(ind, .INDICADOR_CADA_RESPUESTA)) "el porcentaje que marcó cada respuesta" else paste0("el porcentaje de \"", ind, "\"")
  # Panorama, con las palabras de Gonzalo (2026-11-10), sin un segundo «:» tras el de la base: «Cada punto es una pregunta
  # y marca el porcentaje del público que eligió las dos respuestas más favorables (Top Two Box)». Así se entiende que la
  # fila tiene un punto por pregunta, no por persona.
  if (identical(tipo, "panorama")) {
    return(if (grepl("^top two box$", ind, ignore.case = TRUE)) {
      "Cada punto es una pregunta y marca el porcentaje del público que eligió las dos respuestas más favorables (Top Two Box)"
    } else paste0("Cada punto es una pregunta y marca el porcentaje del público en \"", ind, "\""))
  }
  paste0("Las cifras son ", que)
}

#' El nombre del indicador de un corte: el que escribió el analista, "Top Two Box" o las respuestas que suma
#'
#' Sin nombre, un corte iba siempre como "Top Two Box", "las dos respuestas más favorables", también en una pregunta de
#' frecuencia ("Diariamente", "Varias veces por semana"; DCI, 2026-12-28). Solo lo es el de las dos respuestas del extremo
#' favorable de una escala: la que tiene un extremo negativo o, sin él, una de tema conocido (acuerdo, satisfacción).
#' Otro corte se llama por sus respuestas.
#' @param el Elemento con `corte`, `corte_etiqueta` y `vars`.
#' @param inst_sources Instrumentos por base.
#' @keywords internal
.corte_indicador <- function(el, inst_sources) {
  dicho <- trimws(as.character(el$corte_etiqueta %||% "")[1])
  if (!is.na(dicho) && nzchar(dicho)) return(dicho)
  tryCatch({
    corte <- .radar_mb_codigos(el$corte)
    listas <- unique(lapply(as.character(unlist(el$vars)), function(v) {
      r <- .graficos_ref_parts(v); .explorar_map_choices(r$name, inst_sources[[if (nzchar(r$source)) r$source else 1L]])
    }))
    op <- listas[[1]]
    # Con preguntas que llaman distinto a las mismas respuestas no hay un nombre que valga para todas.
    if (!length(corte) || !length(op) || !all(corte %in% names(op)) ||
        !all(vapply(listas, function(o) identical(unname(o[corte]), unname(op[corte])), TRUE))) return("Top Two Box")
    escala <- op[!.divergentes_especiales(unname(op), names(op))]; sentido <- .escala_arm_sentido(unname(escala))
    dos <- list(positivo_negativo = utils::head(names(escala), 2L), negativo_positivo = utils::tail(names(escala), 2L))
    if (!is.na(sentido)) dos <- dos[sentido] else if (is.na(.escala_arm_tema(unname(escala)))) dos <- list()
    if (any(vapply(dos, setequal, TRUE, as.character(corte)))) return("Top Two Box")
    rot <- unname(op[names(op) %in% corte]); rot[-1] <- vapply(rot[-1], .base_rotulo_minuscula, "")
    n <- length(rot); if (n < 2L) rot else paste(paste(rot[-n], collapse = ", "), if (grepl("^h?[oó]", rot[n], ignore.case = TRUE)) "u" else "o", rot[n])
  }, error = function(e) "Top Two Box")
}

#' El contraste sin nombre de indicador lleva en su pie el de `.corte_indicador()`
#' @keywords internal
.corte_indicador_en_espec <- function(p, el, inst_sources) {
  espec <- attr(p, "pulso_espec")
  if (is.list(espec) && identical(espec$tipo, "contraste") && !nzchar(trimws(as.character(espec$indicador %||% "")[1]))) {
    espec$indicador <- .corte_indicador(el, inst_sources); attr(p, "pulso_espec") <- espec
  }
  p
}

#' Las notas que no van al pie, como aviso al analista (una vez cada una)
#' @keywords internal
.lam_pie_resumen_avisar <- function(notas) {
  notas <- as.character(unlist(notas)); notas <- trimws(notas[!is.na(notas)])
  notas <- unique(notas[nzchar(sub("[.[:space:]]+$", "", notas))])
  for (nt in notas) .pulso_aviso(.aviso_en_lamina(paste0("Nota del gráfico (no va al pie): ", .lam_con_punto(nt))))
  invisible(notas)
}

#' ¿Una parte de la nota es una base («Base: …»)? Ésas sí van al pie
#' @keywords internal
.lam_pie_es_base <- function(p) grepl("^\\s*Base:", p)
